# TradeX — Multi-Broker Trading Journal & Analytics

[![Live on Vercel](https://img.shields.io/badge/Live-Vercel-000000?logo=vercel&logoColor=white)](https://tradex-nine-beige.vercel.app)
[![Build Android APK](https://github.com/SujalBhure/tradex/actions/workflows/build-android.yml/badge.svg)](https://github.com/SujalBhure/tradex/actions/workflows/build-android.yml)
[![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=black)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.8-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Capacitor](https://img.shields.io/badge/Capacitor-8-119EFF?logo=capacitor&logoColor=white)](https://capacitorjs.com/)
[![Supabase](https://img.shields.io/badge/Supabase-Postgres-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)
[![License](https://img.shields.io/badge/License-MIT-10B981.svg)](LICENSE)

**TradeX** is a fast, dark-mode trading journal and position-sizing platform built for both **Delta Exchange India** and **MetaTrader 5 (FundingPips)** traders — available on the web and as an optimized native Android app.

---

## Live Links

| Platform | Link | Notes |
| :--- | :--- | :--- |
| **Web App (Production)** | [tradex-nine-beige.vercel.app](https://tradex-nine-beige.vercel.app) | Auto-deployed from `main` via Vercel |
| **Android App (APK)** | [Download latest `TradeX.apk`](https://github.com/SujalBhure/tradex/releases/latest/download/TradeX.apk) | Auto-built in the cloud via GitHub Actions |

---

## Features

### Dual Broker Engine: Delta Exchange & MT5 (FundingPips)
- **Delta Exchange India:** Original contract multipliers (`BTC`, `ETH`, `SOL`, `XAUTUSD`, `SILVER`), dynamic live product specs, `0.118%` fee rate, and optional encrypted WebSocket/API sync.
- **MT5 (FundingPips 2-Step Pro):** Accurate contract sizing across **Forex** (`100,000` units/lot), **Gold** (`100 oz`/lot), **Silver** (`5,000 oz`/lot), **Indices** (`1`/lot), **Energies** (`1,000 bbl`/lot), and **Crypto** (`1 coin`/lot) — including USD-base pair margin/P&L conversion (`USDJPY`, `USDCAD`, `USDCHF`).
- **Official FundingPips Fee Rules:** `$5/lot` round-trip on FX & Metals (`$10/lot` with the **Swap-Free / Swing** toggle), `$0` on Indices & Energies, and `0.04%` notional on Crypto — plus a **1-click snap** to FundingPips default leverage per asset class.

### Precision Logging, Fees & Risk Tools
- **`1x–200x` Custom Leverage Slider:** Drag smoothly, type an exact leverage value (e.g. `33x`), or tap quick-snap presets (`1x`, `10x`, `20x`, `30x`, `50x`, `100x`, `200x`).
- **Editable `Fees Deducted ($)` Box:** Auto-calculates broker fees live and lets you enter exact commission + swap down to `$0.01` (supports positive swap credits) so your journal balance matches your live broker balance to the cent.
- **Gross vs. Net P&L Accuracy:** `getTradeNetPnL` reconciles fees consistently across Dashboard Capital, Win Rate, Profit Factor, R-Factor, streaks, Setup Expectancy, Capital Growth, Monthly Heatmap, and Asset Performance — with zero double-deduction.
- **Position Calculator:** Instant lot size, quantity, margin, round-trip fee, potential profit/loss, and R:R for both Delta Exchange and MT5 (FundingPips).

### MetaTrader 5 Report Auto-Importer
- Click **Journal → Import** and drop your **MT5 `.html` / `.htm`** (UTF-16LE or UTF-8), **`.xlsx` / `.xls`**, or **`.csv`** report.
- Parses **`Positions`** (and **`Open Positions`**) accurately without counting canceled pending **`Orders`** or double-counting **`Deals`**.
- Cleans broker suffixes (`XAUUSD.raw` → `XAUUSD`, `EURUSDm` → `EURUSD`, `NAS100.cash` → `NAS100`), parses MT5 timestamps & spaced numbers, tags imported trades with **`MT5`**, and stores tickets for automatic duplicate skipping.
- Safe editing preserves exact statement fees, gross P&L, and non-preset symbols (like `CADJPY` / `EURGBP`) whenever you update notes, setups, SL/TP, or screenshots.

### Journal Workspace & Analytics
- **Trade Logs:** Multi-filter status/date search, expandable trade details, partial-exit grouping, Excel (`.xlsx`) export, setup badges, and screenshot attachments.
- **Setup Expectancy Tracker:** Win rate, average win/loss, expectancy, and profit factor per trading setup.
- **Daily Checklist, Trading Notes & Knowledge Hub:** Structured pre-trade checklist, post-trade notes, and playbook storage synced with Supabase.
- **Device-Local E2EE:** Delta Exchange API credentials are encrypted client-side with Web Crypto **AES-GCM-256**.

### Optimized Native Android App (Capacitor 8)
- Dark obsidian (`#0a0e14`) launch/splash screen, status bar, and navigation bar (zero white launch flash).
- TradeX emerald-to-cyan adaptive vector icon + density-matched legacy icons & splash drawables.
- Hardware back button closes open modals, navigates back to Dashboard, and exits cleanly.
- Hardware-accelerated WebView with `adjustResize`, overscroll glow disabled, `domStorageEnabled`, and fixed `textZoom=100`.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite 6, Tailwind CSS, Recharts, Framer Motion, React Hook Form, Headless UI, Lucide Icons
- **Mobile:** Capacitor 8 (Android, `compileSdk` / `targetSdk` 36, Gradle 8.14.3, Temurin JDK 21)
- **Backend & Storage:** Supabase (PostgreSQL + Row Level Security) + local cache fallback
- **Hosting & CI:** Vercel (web production) + GitHub Actions (automated `TradeX.apk` releases)

---

## Local Development

```bash
git clone https://github.com/SujalBhure/tradex.git
cd tradex
npm install
cp .env.example .env
npm run dev
```

### Build Web & Sync Android

```bash
npm run build
npx cap sync android
```

To compile the Android APK locally (requires JDK 21 + Android SDK 36), run:

```bash
cd android
./gradlew assembleDebug
```

Or trigger the **Build & Release Android APK** workflow directly from the **Actions** tab on GitHub to build `TradeX.apk` in the cloud.

---

## License

Released under the [MIT License](LICENSE).
