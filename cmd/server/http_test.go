package main

import (
	"net/http"
	"net/http/httptest"
	"testing"
)

func TestDashboardAlias(t *testing.T) {
	const primary = "https://workspace.ffast.one"
	const alias = "https://workspace.ffastworks.com"
	redirect, err := dashboardAlias(primary, alias, map[string]string{"go.ffast.one": "https://go.ffast.one"})
	if err != nil {
		t.Fatal(err)
	}
	h := redirect(http.HandlerFunc(func(w http.ResponseWriter, _ *http.Request) { w.WriteHeader(http.StatusNoContent) }))
	for _, tc := range []struct {
		method string
		origin string
		status int
	}{
		{http.MethodGet, alias, http.StatusPermanentRedirect},
		{http.MethodHead, alias, http.StatusPermanentRedirect},
		{http.MethodPost, alias, http.StatusMethodNotAllowed},
		{http.MethodGet, primary, http.StatusNoContent},
	} {
		r := httptest.NewRequest(tc.method, tc.origin+"/a%2Fb?q=x%2Fy", nil)
		w := httptest.NewRecorder()
		h.ServeHTTP(w, r)
		if w.Code != tc.status {
			t.Errorf("%s %s: got %d, want %d", tc.method, tc.origin, w.Code, tc.status)
		}
		if tc.status == http.StatusPermanentRedirect && w.Header().Get("Location") != primary+"/a%2Fb?q=x%2Fy" {
			t.Errorf("redirect did not preserve path and query: %q", w.Header().Get("Location"))
		}
	}
	if _, err := dashboardAlias(primary, "https://go.ffast.one", map[string]string{"go.ffast.one": "https://go.ffast.one"}); err == nil {
		t.Error("visitor hostname accepted as dashboard alias")
	}
}
