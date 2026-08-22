package base62

import (
	"testing"
)

func TestBase62_EncodeDecode(t *testing.T) {
	tests := []uint64{
		0,
		1,
		61,
		62,
		12345,
		184920491823,
		^uint64(0), // Max uint64
	}

	for _, original := range tests {
		encoded := Encode(original)
		decoded, err := Decode(encoded)
		if err != nil {
			t.Fatalf("Failed to decode %s for %d: %v", encoded, original, err)
		}
		if decoded != original {
			t.Errorf("Mismatch: expected %d, got %d (encoded: %s)", original, decoded, encoded)
		}
	}
}

func TestBase62_InvalidDecode(t *testing.T) {
	invalidTokens := []string{
		"abc-123",
		"hello world",
		"slug!",
		"test@short",
	}

	for _, token := range invalidTokens {
		_, err := Decode(token)
		if err == nil {
			t.Errorf("Expected error decoding invalid token %q, but got nil", token)
		}
	}
}

func TestBase62_GenerateRandom(t *testing.T) {
	length := 7
	seen := make(map[string]bool)

	for i := 0; i < 1000; i++ {
		token, err := GenerateRandom(length)
		if err != nil {
			t.Fatalf("Failed to generate random Base62: %v", err)
		}
		if len(token) != length {
			t.Errorf("Expected length %d, got %d (%s)", length, len(token), token)
		}
		if seen[token] {
			t.Errorf("Duplicate random token generated: %s", token)
		}
		seen[token] = true
	}
}
