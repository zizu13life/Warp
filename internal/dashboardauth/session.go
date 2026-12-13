package dashboardauth

import (
	"context"
	"encoding/json"
	"errors"
	"fmt"
	"time"

	"github.com/redis/go-redis/v9"
	"golang.org/x/oauth2"
)

const (
	idleLifetime     = 30 * time.Minute
	absoluteLifetime = 8 * time.Hour
	refreshLifetime  = 5 * time.Minute
	refreshLead      = 30 * time.Second
	refreshTimeout   = 8 * time.Second
	refreshLease     = 12 * time.Second
)

var errNoSession = errors.New("no FFASTLINK session")

type session struct {
	credentials
	AbsoluteMillis int64 `json:"absolute_ms"`
	RefreshMillis  int64 `json:"refresh_ms"`
}

func newSession(creds credentials, absolute, now time.Time) session {
	nextRefresh := now.Add(refreshLifetime)
	if early := creds.TokenExpires.Add(-refreshLead); early.Before(nextRefresh) {
		nextRefresh = early
	}
	return session{credentials: creds, AbsoluteMillis: absolute.UnixMilli(), RefreshMillis: nextRefresh.UnixMilli()}
}

func sessionKey(id string) string { return "ffastlink:auth:session:" + id }
func lockKey(id string) string    { return "ffastlink:auth:refresh:" + id }

// Touching a session updates only its Redis TTL, so it cannot race with a
// refresh's credential update or recreate a logged-out session.
var loadSession = redis.NewScript(`
local value = redis.call('GET', KEYS[1])
if not value then return nil end
local remaining = cjson.decode(value).absolute_ms - tonumber(ARGV[1])
if remaining <= 0 then redis.call('DEL', KEYS[1]); return nil end
redis.call('PEXPIRE', KEYS[1], math.min(remaining, tonumber(ARGV[2])))
return value
`)

var finishRefresh = redis.NewScript(`
if redis.call('GET', KEYS[2]) ~= ARGV[1] then return 0 end
if redis.call('GET', KEYS[1]) ~= ARGV[2] then return 0 end
if ARGV[3] == '' then
  redis.call('DEL', KEYS[1])
else
  redis.call('SET', KEYS[1], ARGV[3], 'KEEPTTL')
end
return 1
`)

var releaseRefresh = redis.NewScript(`
if redis.call('GET', KEYS[1]) == ARGV[1] then return redis.call('DEL', KEYS[1]) end
return 0
`)

func (a *Auth) load(ctx context.Context, id string) (session, string, error) {
	raw, err := loadSession.Run(ctx, a.redis, []string{sessionKey(id)}, a.now().UnixMilli(), idleLifetime.Milliseconds()).Text()
	if errors.Is(err, redis.Nil) {
		return session{}, "", errNoSession
	}
	if err != nil {
		return session{}, "", err
	}
	var current session
	if err := json.Unmarshal([]byte(raw), &current); err != nil {
		return session{}, "", err
	}
	return current, raw, nil
}

func (a *Auth) authenticate(ctx context.Context, id string) (Identity, error) {
	ctx, cancel := context.WithTimeout(ctx, refreshLease)
	defer cancel()
	for {
		current, _, err := a.load(ctx, id)
		if err != nil {
			return Identity{}, err
		}
		if a.now().UnixMilli() < current.RefreshMillis {
			return current.Identity, nil
		}
		lease, err := randomID()
		if err != nil {
			return Identity{}, err
		}
		locked, err := a.redis.SetNX(ctx, lockKey(id), lease, refreshLease).Result()
		if err != nil {
			return Identity{}, err
		}
		if locked {
			return a.refresh(ctx, id, lease)
		}
		select {
		case <-ctx.Done():
			return Identity{}, ctx.Err()
		case <-time.After(40 * time.Millisecond):
		}
	}
}

func (a *Auth) refresh(ctx context.Context, id, lease string) (Identity, error) {
	defer func() {
		cleanup, cancel := context.WithTimeout(context.WithoutCancel(ctx), time.Second)
		defer cancel()
		_ = releaseRefresh.Run(cleanup, a.redis, []string{lockKey(id)}, lease).Err()
	}()

	current, raw, err := a.load(ctx, id)
	if err != nil {
		return Identity{}, err
	}
	if a.now().UnixMilli() < current.RefreshMillis {
		return current.Identity, nil
	}

	refreshCtx, cancel := context.WithTimeout(ctx, refreshTimeout)
	defer cancel()
	refreshCtx = a.provider.requestContext(refreshCtx)
	conf, verifier, err := a.provider.configForRequest(refreshCtx)
	if err != nil {
		return Identity{}, err
	}
	token, err := conf.TokenSource(refreshCtx, &oauth2.Token{RefreshToken: current.RefreshToken}).Token()
	var creds credentials
	if err == nil {
		creds, err = a.provider.identity(refreshCtx, verifier, token, "")
		if err == nil && (creds.Subject != current.Subject || creds.Issuer != current.Issuer) {
			err = errInvalidIdentity
		}
	}
	if err != nil {
		var rejected *oauth2.RetrieveError
		permanent := errors.Is(err, errInvalidIdentity) || errors.Is(err, errForbidden) ||
			(errors.As(err, &rejected) && rejected.ErrorCode == "invalid_grant")
		if !permanent {
			return Identity{}, fmt.Errorf("refresh dashboard session: %w", err)
		}
		if _, err := finishRefresh.Run(ctx, a.redis, []string{sessionKey(id), lockKey(id)}, lease, raw, "").Int(); err != nil {
			return Identity{}, err
		}
		return Identity{}, errNoSession
	}

	next := newSession(creds, time.UnixMilli(current.AbsoluteMillis), a.now())
	payload, err := json.Marshal(next)
	if err != nil {
		return Identity{}, err
	}
	saved, err := finishRefresh.Run(ctx, a.redis, []string{sessionKey(id), lockKey(id)}, lease, raw, payload).Int()
	if err != nil {
		return Identity{}, err
	}
	if saved != 1 || a.now().UnixMilli() >= current.AbsoluteMillis {
		return Identity{}, errNoSession
	}
	return creds.Identity, nil
}
