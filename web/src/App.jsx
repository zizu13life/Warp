import React, { useState } from 'react';
import { Link2, BarChart3, Globe, Shield, Sparkles, Copy, Check, ExternalLink, ArrowRight } from 'lucide-react';

export default function App() {
  const [url, setUrl] = useState('');
  const [customSlug, setCustomSlug] = useState('');
  const [showAdvanced, setShowAdvanced] = useState(false);
  const [shortened, setShortened] = useState(null);
  const [copied, setCopied] = useState(false);
  const [activeTab, setActiveTab] = useState('links');

  const handleShorten = (e) => {
    e.preventDefault();
    if (!url) return;
    
    // Demonstration mock response until API is hooked in subsequent stages
    const mockCode = customSlug || Math.random().toString(36).substring(2, 9);
    setShortened({
      shortUrl: `http://localhost:8080/${mockCode}`,
      originalUrl: url,
      code: mockCode,
      createdAt: new Date().toISOString(),
      clicks: 0
    });
  };

  const handleCopy = () => {
    if (!shortened) return;
    navigator.clipboard.writeText(shortened.shortUrl);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="min-h-screen bg-background text-foreground flex flex-col antialiased">
      {/* Top Navbar */}
      <header className="border-b border-border/40 backdrop-blur-md sticky top-0 z-50 bg-background/80">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center space-x-3">
            <div className="w-9 h-9 rounded-lg bg-primary/10 border border-primary/20 flex items-center justify-center text-primary">
              <Link2 className="w-5 h-5" />
            </div>
            <div>
              <span className="font-bold text-lg tracking-tight bg-gradient-to-r from-foreground to-foreground/70 bg-clip-text text-transparent">
                ShortPulse
              </span>
              <span className="ml-2 text-xs font-medium px-2 py-0.5 rounded-full bg-primary/10 text-primary border border-primary/20">
                v1.0
              </span>
            </div>
          </div>

          <nav className="flex items-center space-x-1 sm:space-x-2">
            <button
              onClick={() => setActiveTab('links')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all ${
                activeTab === 'links'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              Links
            </button>
            <button
              onClick={() => setActiveTab('analytics')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center space-x-1.5 ${
                activeTab === 'analytics'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <BarChart3 className="w-4 h-4" />
              <span>Analytics</span>
            </button>
            <button
              onClick={() => setActiveTab('domains')}
              className={`px-3 py-1.5 rounded-md text-sm font-medium transition-all flex items-center space-x-1.5 ${
                activeTab === 'domains'
                  ? 'bg-primary text-primary-foreground shadow-sm'
                  : 'text-muted-foreground hover:text-foreground hover:bg-muted/50'
              }`}
            >
              <Globe className="w-4 h-4" />
              <span>Domains</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 max-w-6xl w-full mx-auto px-4 py-8 space-y-8">
        {/* Hero & Quick Shortener Section */}
        <section className="relative overflow-hidden rounded-2xl border border-border/60 bg-gradient-to-b from-card/80 to-card p-6 sm:p-10 shadow-sm backdrop-blur-sm">
          <div className="max-w-2xl space-y-3 mb-6">
            <div className="inline-flex items-center space-x-2 px-3 py-1 rounded-full text-xs font-medium bg-muted text-muted-foreground border border-border/40">
              <Sparkles className="w-3.5 h-3.5 text-primary" />
              <span>Ultra-fast Distributed Link Infrastructure</span>
            </div>
            <h1 className="text-3xl sm:text-4xl font-extrabold tracking-tight">
              Shorten links at lightspeed.
            </h1>
            <p className="text-muted-foreground text-sm sm:text-base">
              Cache-first low-latency redirects, real-time geolocation analytics, custom domains, and dynamic QR codes.
            </p>
          </div>

          <form onSubmit={handleShorten} className="space-y-4">
            <div className="flex flex-col sm:flex-row gap-3">
              <div className="relative flex-1">
                <input
                  type="url"
                  required
                  placeholder="Paste a long URL to shorten (https://...)"
                  value={url}
                  onChange={(e) => setUrl(e.target.value)}
                  className="w-full h-12 px-4 rounded-xl border border-border/80 bg-background/50 focus:bg-background focus:outline-none focus:ring-2 focus:ring-primary/50 text-sm transition-all"
                />
              </div>
              <button
                type="submit"
                className="h-12 px-6 rounded-xl bg-primary text-primary-foreground font-medium text-sm hover:opacity-90 active:scale-[0.98] transition-all flex items-center justify-center space-x-2 shadow-sm"
              >
                <span>Shorten</span>
                <ArrowRight className="w-4 h-4" />
              </button>
            </div>

            <div className="flex items-center justify-between text-xs text-muted-foreground">
              <button
                type="button"
                onClick={() => setShowAdvanced(!showAdvanced)}
                className="hover:text-foreground font-medium flex items-center space-x-1 transition-colors"
              >
                <span>{showAdvanced ? '− Hide options' : '+ Custom slug & domain options'}</span>
              </button>
              <div className="flex items-center space-x-1">
                <Shield className="w-3.5 h-3.5 text-emerald-500" />
                <span>Malicious URL protection enabled</span>
              </div>
            </div>

            {showAdvanced && (
              <div className="pt-3 border-t border-border/40 grid grid-cols-1 sm:grid-cols-2 gap-3 animate-in fade-in duration-200">
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Custom Slug (Optional)
                  </label>
                  <input
                    type="text"
                    placeholder="e.g. summer-sale-2026"
                    value={customSlug}
                    onChange={(e) => setCustomSlug(e.target.value)}
                    className="w-full h-10 px-3 rounded-lg border border-border/80 bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50"
                  />
                </div>
                <div>
                  <label className="block text-xs font-medium text-muted-foreground mb-1">
                    Domain
                  </label>
                  <select className="w-full h-10 px-3 rounded-lg border border-border/80 bg-background/50 text-sm focus:outline-none focus:ring-2 focus:ring-primary/50">
                    <option value="">Default (localhost:8080)</option>
                  </select>
                </div>
              </div>
            )}
          </form>

          {shortened && (
            <div className="mt-6 p-4 rounded-xl bg-muted/40 border border-primary/20 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 animate-in fade-in slide-in-from-top-2 duration-300">
              <div className="space-y-1">
                <div className="text-xs text-muted-foreground font-medium">Your shortened link:</div>
                <div className="font-mono text-base font-semibold text-primary flex items-center space-x-2">
                  <span>{shortened.shortUrl}</span>
                  <a
                    href={shortened.shortUrl}
                    target="_blank"
                    rel="noreferrer"
                    className="text-muted-foreground hover:text-primary transition-colors"
                  >
                    <ExternalLink className="w-4 h-4" />
                  </a>
                </div>
                <div className="text-xs text-muted-foreground truncate max-w-md">
                  Destination: {shortened.originalUrl}
                </div>
              </div>

              <button
                onClick={handleCopy}
                className="h-10 px-4 rounded-lg bg-background border border-border/80 hover:bg-muted font-medium text-sm flex items-center space-x-2 shadow-sm transition-all"
              >
                {copied ? <Check className="w-4 h-4 text-emerald-500" /> : <Copy className="w-4 h-4" />}
                <span>{copied ? 'Copied!' : 'Copy Link'}</span>
              </button>
            </div>
          )}
        </section>

        {/* Dashboard Status / Quick overview */}
        <section className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div className="p-5 rounded-xl border border-border/60 bg-card shadow-sm space-y-1">
            <div className="text-xs text-muted-foreground font-medium">System Status</div>
            <div className="text-xl font-bold flex items-center space-x-2">
              <span className="w-2.5 h-2.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Operational</span>
            </div>
            <div className="text-xs text-muted-foreground">Redis Cache & DB active</div>
          </div>
          <div className="p-5 rounded-xl border border-border/60 bg-card shadow-sm space-y-1">
            <div className="text-xs text-muted-foreground font-medium">Total Redirects</div>
            <div className="text-xl font-bold">0</div>
            <div className="text-xs text-muted-foreground">Across all short codes</div>
          </div>
          <div className="p-5 rounded-xl border border-border/60 bg-card shadow-sm space-y-1">
            <div className="text-xs text-muted-foreground font-medium">Average Redirect Latency</div>
            <div className="text-xl font-bold text-primary">&lt; 3ms</div>
            <div className="text-xs text-muted-foreground">Redis-backed cache hit</div>
          </div>
        </section>
      </main>

      {/* Footer */}
      <footer className="border-t border-border/40 py-6 text-center text-xs text-muted-foreground">
        Distributed URL Shortener — Go + Redis + PostgreSQL + React
      </footer>
    </div>
  );
}
