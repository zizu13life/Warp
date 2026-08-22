package snowflake

import (
	"sync"
	"testing"
)

func TestSnowflake_UniqueGeneration(t *testing.T) {
	gen, err := NewGenerator(1)
	if err != nil {
		t.Fatalf("Failed to create generator: %v", err)
	}

	count := 10000
	idChan := make(chan uint64, count)
	var wg sync.WaitGroup

	// Concurrently generate 10,000 IDs across 10 goroutines
	numGoroutines := 10
	idsPerRoutine := count / numGoroutines

	for i := 0; i < numGoroutines; i++ {
		wg.Add(1)
		go func() {
			defer wg.Done()
			for j := 0; j < idsPerRoutine; j++ {
				id, err := gen.NextID()
				if err != nil {
					t.Errorf("Error generating ID: %v", err)
					return
				}
				idChan <- id
			}
		}()
	}

	wg.Wait()
	close(idChan)

	seen := make(map[uint64]bool)
	for id := range idChan {
		if seen[id] {
			t.Fatalf("Snowflake collision detected! Duplicate ID: %d", id)
		}
		seen[id] = true
	}

	if len(seen) != count {
		t.Errorf("Expected %d unique IDs, got %d", count, len(seen))
	}
}

func TestSnowflake_InvalidNodeID(t *testing.T) {
	_, err := NewGenerator(1024) // Exceeds 10 bits (0-1023)
	if err != ErrInvalidNodeID {
		t.Errorf("Expected ErrInvalidNodeID for node 1024, got %v", err)
	}
}
