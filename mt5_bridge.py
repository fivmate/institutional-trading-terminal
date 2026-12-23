"""
Institutional Trading Terminal // MetaTrader 5 bridge

Opens the terminal on this computer and gives it the prices of your own MetaTrader 5.
  - It only reads prices. There is no order code in this file, so it cannot trade.
  - It listens on this computer only (127.0.0.1) and does not answer other websites.
  - It never sends or shows your account number.
  - Candle times are passed on the way the broker writes them. The page works out the broker's clock by itself.

Needs: MetaTrader 5 open and logged in, and the Python package MetaTrader5.
Start it with start_mt5_bridge.bat.
"""
import json
import os
import re
import threading
import webbrowser
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from urllib.parse import parse_qs, urlparse

HOST, PORT = "127.0.0.1", 8765
APP_DIR = os.path.dirname(os.path.abspath(__file__))
PAGE_FILES = {".html", ".css", ".js", ".svg", ".png", ".ico", ".woff2"}


def stop(text):
    print(f"\n  {text}")
    if not os.environ.get("TERMINAL_BAT"):
        try:
            input("\n  Press Enter to close this window.")
        except EOFError:
            pass
    raise SystemExit(1)


try:
    import MetaTrader5 as mt5
except ImportError:
    stop("The Python package MetaTrader5 is missing. start_mt5_bridge.bat can install it for you.")

TIMEFRAMES = {
    "1m": mt5.TIMEFRAME_M1,
    "5m": mt5.TIMEFRAME_M5,
    "15m": mt5.TIMEFRAME_M15,
    "1h": mt5.TIMEFRAME_H1,
    "4h": mt5.TIMEFRAME_H4,
    "1d": mt5.TIMEFRAME_D1,
}

# The names brokers use for the markets of the terminal, best name first.
NAMES = {
    "QQQ": ["USTEC", "NAS100", "US100", "NDX100", "NDX", "NQ100"],
    "SPY": ["US500", "SPX500", "SP500"],
    "XAU/USD": ["XAUUSD", "GOLD"],
    "XAG/USD": ["XAGUSD", "SILVER"],
    "EUR/USD": ["EURUSD"],
    "GBP/USD": ["GBPUSD"],
    "BTCUSDT": ["BTCUSD", "BTCUSDT"],
    "ETHUSDT": ["ETHUSD", "ETHUSDT"],
}
# Endings that mean "the same market on another account type": EURUSDm, EURUSD.pro, US100Cash.
# Anything else is refused, so that GOLD can never turn into the share GOLDMAN.
ENDING = r"(?:[._\-#+!].{0,6}|m|c|z|i|k|r|s|e|x|pro|raw|ecn|std|cash|mini|micro|spot)?"

LOCK = threading.Lock()  # MetaTrader answers one question at a time
FOUND = {}


def find(market):
    """The broker's name for a market of the terminal, or None."""
    if market in FOUND or market not in NAMES:
        return FOUND.get(market)
    names = [s.name for s in (mt5.symbols_get() or [])]
    exact = {n.upper(): n for n in names}
    real = next((exact[c] for c in NAMES[market] if c in exact), None)
    for c in NAMES[market] if not real else []:
        fits = [n for n in names if re.fullmatch(r"[._#]?" + re.escape(c) + ENDING, n, re.I)]
        if fits:
            real = min(fits, key=len)
            break
    if real:
        mt5.symbol_select(real, True)
        FOUND[market] = real
    return real


def answer(path, query):
    """One question of the page. Returns the web status and the data."""
    ask = lambda key, default="": (query.get(key) or [default])[0]
    if path == "/mt5/health":
        return 200, {"ok": True, "connected": mt5.account_info() is not None, "matched": {k: find(k) for k in NAMES}}
    if path not in ("/mt5/tick", "/mt5/candles"):
        return 404, {"error": "Unknown address"}
    name = find(ask("symbol"))
    if not name:
        return 404, {"error": "Your broker does not list this market"}

    if path == "/mt5/tick":
        t = mt5.symbol_info_tick(name)
        if not t:
            return 503, {"error": "No price right now"}
        mid = (t.bid + t.ask) / 2 if t.bid and t.ask else (t.last or t.bid or t.ask)
        when = int(getattr(t, "time_msc", 0) or t.time * 1000)
        return 200, {"symbol": name, "bid": t.bid, "ask": t.ask, "mid": mid, "time": when}

    frame = ask("tf", "5m")
    if frame not in TIMEFRAMES:
        return 400, {"error": "Unknown timeframe"}
    try:
        limit = int(ask("limit", "260"))
    except ValueError:
        return 400, {"error": "limit must be a number"}
    rates = mt5.copy_rates_from_pos(name, TIMEFRAMES[frame], 0, min(1000, max(30, limit)))
    if rates is None or len(rates) == 0:
        return 503, {"error": "No candles right now"}
    bars = [{"time": int(r["time"]) * 1000, "open": float(r["open"]), "high": float(r["high"]), "low": float(r["low"]), "close": float(r["close"])} for r in rates]
    return 200, {"symbol": name, "tf": frame, "bars": bars}


class Handler(SimpleHTTPRequestHandler):
    # Windows sometimes calls .js and .css files plain text, and then the browser refuses them
    extensions_map = {**SimpleHTTPRequestHandler.extensions_map, ".js": "text/javascript; charset=utf-8", ".css": "text/css; charset=utf-8", ".html": "text/html; charset=utf-8"}

    def __init__(self, *args, **kwargs):
        super().__init__(*args, directory=APP_DIR, **kwargs)

    def log_message(self, *args):
        pass

    def end_headers(self):
        self.send_header("Cache-Control", "no-store" if self.path.startswith("/mt5/") else "no-cache")
        self.send_header("X-Content-Type-Options", "nosniff")
        super().end_headers()

    def list_directory(self, path):
        self.send_error(404)

    def allowed(self):
        """Only the page on this computer may ask, no other name that points here."""
        port = self.server.server_address[1]
        return self.headers.get("Host", "").lower() in (f"127.0.0.1:{port}", f"localhost:{port}")

    def do_HEAD(self):
        self.do_GET()

    def do_GET(self):
        if not self.allowed():
            return self.send_error(403)
        url = urlparse(self.path)
        if url.path.startswith("/mt5/"):
            try:
                with LOCK:
                    code, data = answer(url.path, parse_qs(url.query))
            except Exception:
                code, data = 500, {"error": "MetaTrader did not answer"}
            body = json.dumps(data).encode("utf-8")
            self.send_response(code)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            if self.command != "HEAD":
                self.wfile.write(body)
            return None
        if url.path != "/" and os.path.splitext(url.path)[1].lower() not in PAGE_FILES:
            return self.send_error(404)
        return super().do_HEAD() if self.command == "HEAD" else super().do_GET()


def main():
    if not os.environ.get("TERMINAL_BAT"):
        print("\n  Institutional Trading Terminal\n  MetaTrader 5 bridge. It reads prices and never places orders.\n")
    if not mt5.initialize():
        stop("MetaTrader 5 did not answer. Open it, log in, and start this file again.")
    try:
        account = mt5.account_info()
        kind = {0: "demo account", 1: "contest account"}.get(getattr(account, "trade_mode", None), "real account")
        print(f"  Connected, {kind}." if account else "  Connected, but nobody is logged in yet.")
        print("\n  Markets found at your broker:")
        for market in NAMES:
            print(f"    {market:8} {find(market) or 'not found, the page uses its own feed'}")
        try:
            server = ThreadingHTTPServer((HOST, PORT), Handler)
        except OSError:
            stop(f"Port {PORT} is already in use. Is the bridge open in another window?")
        print(f"\n  The terminal opens at http://{HOST}:{PORT}/\n  Keep this window open. Close it to stop the bridge.\n")
        webbrowser.open(f"http://{HOST}:{PORT}/index.html")
        server.serve_forever()
    except KeyboardInterrupt:
        print("\n  Bridge stopped.")
    finally:
        mt5.shutdown()


if __name__ == "__main__":
    main()
