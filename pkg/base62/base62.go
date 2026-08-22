package base62

import (
	"crypto/rand"
	"errors"
	"math/big"
	"strings"
)

const (
	alphabet = "0123456789abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ"
	base     = uint64(len(alphabet))
)

var (
	ErrInvalidBase62 = errors.New("invalid base62 character")
)

// Encode converts an unsigned 64-bit integer into a Base62 string.
func Encode(num uint64) string {
	if num == 0 {
		return string(alphabet[0])
	}

	var sb strings.Builder
	for num > 0 {
		remainder := num % base
		sb.WriteByte(alphabet[remainder])
		num /= base
	}

	// Reverse the string for standard high-to-low representation
	bytes := []byte(sb.String())
	for i, j := 0, len(bytes)-1; i < j; i, j = i+1, j-1 {
		bytes[i], bytes[j] = bytes[j], bytes[i]
	}

	return string(bytes)
}

// Decode converts a Base62 string back to an unsigned 64-bit integer.
func Decode(token string) (uint64, error) {
	var num uint64
	for i := 0; i < len(token); i++ {
		idx := strings.IndexByte(alphabet, token[i])
		if idx == -1 {
			return 0, ErrInvalidBase62
		}
		num = num*base + uint64(idx)
	}
	return num, nil
}

// GenerateRandom creates a cryptographically secure random Base62 string of the given length.
func GenerateRandom(length int) (string, error) {
	if length <= 0 {
		return "", errors.New("length must be greater than 0")
	}

	bytes := make([]byte, length)
	alphabetLen := big.NewInt(int64(len(alphabet)))

	for i := 0; i < length; i++ {
		idx, err := rand.Int(rand.Reader, alphabetLen)
		if err != nil {
			return "", err
		}
		bytes[i] = alphabet[idx.Int64()]
	}

	return string(bytes), nil
}
