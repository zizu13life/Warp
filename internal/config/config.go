package config

import (
	"bufio"
	"os"
	"strconv"
	"strings"
	"time"
)

type Config struct {
	Server   ServerConfig
	Database DBConfig
	Redis    RedisConfig
	App      AppConfig
	OIDC     OIDCConfig
}

type ServerConfig struct {
	Port              string
	Host              string
	BaseURL           string
	DefaultDomain     string
	Environment       string
	PublicHost        string
	PublicPort        string
	DashboardURL      string
	DashboardAliasURL string
	LinkOrigins       string
	WebRoot           string
	UnlockSecret      string
}

type DBConfig struct {
	Host            string
	Port            string
	User            string
	Password        string
	Name            string
	SSLMode         string
	SSLRootCert     string
	DialAddress     string
	MaxOpenConns    int
	MaxIdleConns    int
	ConnMaxLifetime time.Duration
}

type RedisConfig struct {
	Host        string
	Port        string
	Password    string
	DB          int
	CacheTTL    time.Duration
	NegCacheTTL time.Duration
}

type OIDCConfig struct {
	Issuer       string
	ClientID     string
	ClientSecret string
	Group        string
}

type AppConfig struct {
	APIKeySecret         string
	RateLimitCreateMin   int
	RateLimitRedirectSec int
	EnableGeoIP          bool
	EnableSafeBrowsing   bool
	SafeBrowsingAPIKey   string
}

func Load() *Config {
	loadDotEnv(".env")

	return &Config{
		Server: ServerConfig{
			Port:              getEnv("SERVER_PORT", "8080"),
			Host:              getEnv("SERVER_HOST", "0.0.0.0"),
			BaseURL:           getEnv("BASE_URL", "http://localhost:8080"),
			DefaultDomain:     getEnv("DEFAULT_DOMAIN", "localhost:8080"),
			Environment:       getEnv("ENVIRONMENT", "development"),
			PublicHost:        getEnv("PUBLIC_HOST", "0.0.0.0"),
			PublicPort:        getEnv("PUBLIC_PORT", ""),
			DashboardURL:      getEnv("DASHBOARD_URL", ""),
			DashboardAliasURL: getEnv("DASHBOARD_ALIAS_URL", ""),
			LinkOrigins:       getEnv("LINK_ORIGINS", ""),
			WebRoot:           getEnv("WEB_ROOT", ""),
			UnlockSecret:      getEnv("UNLOCK_SECRET", ""),
		},
		Database: DBConfig{
			Host:            getEnv("DB_HOST", "localhost"),
			Port:            getEnv("DB_PORT", "5432"),
			User:            getEnv("DB_USER", "postgres"),
			Password:        getEnv("DB_PASSWORD", "postgres"),
			Name:            getEnv("DB_NAME", "urlshortener"),
			SSLMode:         getEnv("DB_SSLMODE", "disable"),
			SSLRootCert:     getEnv("DB_SSLROOTCERT", ""),
			DialAddress:     getEnv("DB_DIAL_ADDRESS", ""),
			MaxOpenConns:    getEnvAsInt("DB_MAX_OPEN_CONNS", 25),
			MaxIdleConns:    getEnvAsInt("DB_MAX_IDLE_CONNS", 10),
			ConnMaxLifetime: getEnvAsDuration("DB_CONN_MAX_LIFETIME", 5*time.Minute),
		},
		Redis: RedisConfig{
			Host:        getEnv("REDIS_HOST", "localhost"),
			Port:        getEnv("REDIS_PORT", "6379"),
			Password:    getEnv("REDIS_PASSWORD", ""),
			DB:          getEnvAsInt("REDIS_DB", 0),
			CacheTTL:    getEnvAsDuration("REDIS_CACHE_TTL", 24*time.Hour),
			NegCacheTTL: getEnvAsDuration("REDIS_NEG_CACHE_TTL", 60*time.Second),
		},
		OIDC: OIDCConfig{
			Issuer:       getEnv("OIDC_ISSUER", ""),
			ClientID:     getEnv("OIDC_CLIENT_ID", ""),
			ClientSecret: getEnv("OIDC_CLIENT_SECRET", ""),
			Group:        getEnv("OIDC_GROUP", "/ffastlink-team"),
		},
		App: AppConfig{
			APIKeySecret:         getEnv("API_KEY_SECRET", "dev-secret-key"),
			RateLimitCreateMin:   getEnvAsInt("RATE_LIMIT_CREATE_PER_MIN", 60),
			RateLimitRedirectSec: getEnvAsInt("RATE_LIMIT_REDIRECT_PER_SEC", 1000),
			EnableGeoIP:          getEnvAsBool("ENABLE_GEOIP", true),
			EnableSafeBrowsing:   getEnvAsBool("ENABLE_SAFEBROWSING", false),
			SafeBrowsingAPIKey:   getEnv("SAFEBROWSING_API_KEY", ""),
		},
	}
}

func loadDotEnv(filepath string) {
	file, err := os.Open(filepath)
	if err != nil {
		return // Ignore if .env doesn't exist (e.g. in containerized env with injected env vars)
	}
	defer file.Close()

	scanner := bufio.NewScanner(file)
	for scanner.Scan() {
		line := strings.TrimSpace(scanner.Text())
		if line == "" || strings.HasPrefix(line, "#") {
			continue
		}
		parts := strings.SplitN(line, "=", 2)
		if len(parts) == 2 {
			key := strings.TrimSpace(parts[0])
			value := strings.TrimSpace(parts[1])
			// Only set if not already set by system environment
			if _, exists := os.LookupEnv(key); !exists {
				_ = os.Setenv(key, value)
			}
		}
	}
}

func getEnv(key, fallback string) string {
	if value, exists := os.LookupEnv(key); exists && value != "" {
		return value
	}
	return fallback
}

func getEnvAsInt(key string, fallback int) int {
	strValue := getEnv(key, "")
	if value, err := strconv.Atoi(strValue); err == nil {
		return value
	}
	return fallback
}

func getEnvAsBool(key string, fallback bool) bool {
	strValue := getEnv(key, "")
	if value, err := strconv.ParseBool(strValue); err == nil {
		return value
	}
	return fallback
}

func getEnvAsDuration(key string, fallback time.Duration) time.Duration {
	strValue := getEnv(key, "")
	if value, err := time.ParseDuration(strValue); err == nil {
		return value
	}
	return fallback
}
