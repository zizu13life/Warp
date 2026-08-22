package snowflake

import (
	"errors"
	"sync"
	"time"
)

const (
	epoch          = int64(1704067200000) // Jan 1, 2024 00:00:00 UTC
	nodeIDBits     = uint(10)             // Up to 1024 unique nodes
	sequenceBits   = uint(12)             // Up to 4096 IDs per millisecond per node
	maxNodeID      = int64(-1) ^ (int64(-1) << nodeIDBits)
	maxSequence    = int64(-1) ^ (int64(-1) << sequenceBits)
	timeShift      = nodeIDBits + sequenceBits
	nodeIDShift    = sequenceBits
)

var (
	ErrInvalidNodeID = errors.New("node ID exceeds maximum allowed value (0-1023)")
	ErrClockBackwards = errors.New("system clock moved backwards, refusing to generate ID")
)

// Generator produces unique 64-bit sortable distributed identifiers.
type Generator struct {
	mu           sync.Mutex
	nodeID       int64
	lastTimestamp int64
	sequence     int64
}

// NewGenerator creates a new Snowflake ID generator for a specific node ID (0-1023).
func NewGenerator(nodeID int64) (*Generator, error) {
	if nodeID < 0 || nodeID > maxNodeID {
		return nil, ErrInvalidNodeID
	}
	return &Generator{
		nodeID: nodeID,
	}, nil
}

// NextID generates a unique 64-bit identifier.
func (g *Generator) NextID() (uint64, error) {
	g.mu.Lock()
	defer g.mu.Unlock()

	currentTimestamp := time.Now().UnixMilli()

	if currentTimestamp < g.lastTimestamp {
		return 0, ErrClockBackwards
	}

	if currentTimestamp == g.lastTimestamp {
		g.sequence = (g.sequence + 1) & maxSequence
		if g.sequence == 0 {
			// Sequence exhausted in this millisecond; spin wait for next millisecond
			for currentTimestamp <= g.lastTimestamp {
				currentTimestamp = time.Now().UnixMilli()
			}
		}
	} else {
		g.sequence = 0
	}

	g.lastTimestamp = currentTimestamp

	id := ((currentTimestamp - epoch) << timeShift) |
		(g.nodeID << nodeIDShift) |
		g.sequence

	return uint64(id), nil
}
