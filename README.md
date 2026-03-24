# Hadron CRM — Outlook Add-in

Log emails and manage Monday.com CRM records directly from Outlook (Web + Desktop).

## Features
- 🤖 AI-powered email analysis (extracts company/contact names, suggests relevant CRM boards)
- 🔍 Search across all 6 Monday.com CRM boards
- 📧 Log emails as Updates on Monday.com items
- ➕ Create new records with email auto-logged
- 💾 Settings persisted per-user via Office RoamingSettings

## Setup

### 1. Install dependencies
```bash
npm install
```

### 2. Generate dev certs (required for Office Add-in HTTPS)
```bash
npm run certs
```

### 3. ⚠️ Configure Monday.com Board IDs
Open `src/types/index.ts` and replace all `TODO_*_BOARD_ID` values with your actual Monday.com board IDs.

**How to find a board ID:**
- Open the board in Monday.com
- Look at the URL: `monday.com/boards/{BOARD_ID}`

Update the `BOARD_CONFIGS` array:
```typescript
{ id: "1234567890", name: "Programs",  type: "programs",  emoji: "📋" },
{ id: "1234567891", name: "Contacts",  type: "contacts",  emoji: "👤" },
// ... etc
```

### 4. Start the dev server
```bash
npm run dev
```
Server runs at https://localhost:3000

### 5. Sideload the add-in

**Outlook on the Web (OWA):**
1. Open Outlook on the web
2. Settings → Mail → Customize actions → Add-ins
3. Click "+" → Add from file → upload `manifest.xml`

**Outlook Desktop (Windows):**
1. Open Outlook
2. Home tab → Get Add-ins → My add-ins → Custom add-ins
3. "Add a custom add-in" → From file → select `manifest.xml`

**Outlook Desktop (Mac):**
1. Open Outlook
2. Tools → Get Add-ins → My add-ins → Custom add-ins

### 6. Configure API tokens in the add-in
When the add-in opens for the first time, enter:
- **Monday.com API Token**: Profile photo → Developers → My Access Token
- **Anthropic API Key** (optional): Enables AI email analysis

## Architecture

```
hadron-outlook-addin/
├── manifest.xml              # Office Add-in manifest
├── src/
│   ├── taskpane/
│   │   ├── index.html        # Add-in entry HTML
│   │   ├── index.tsx         # React root
│   │   └── App.tsx           # Main UI (all views)
│   ├── services/
│   │   ├── outlook.ts        # Read email via Office.js
│   │   ├── monday.ts         # Monday.com GraphQL API
│   │   ├── ai.ts             # Anthropic API analysis
│   │   └── settings.ts       # RoamingSettings persistence
│   └── types/
│       └── index.ts          # Types + BOARD_CONFIGS ← update here
```

## Production Deployment

1. Build: `npm run build`
2. Host `dist/` on Azure Static Web Apps or any HTTPS host
3. Update `manifest.xml` — replace all `localhost:3000` references with your production URL
4. Distribute via Microsoft 365 Admin Center (Centralized Deployment) for org-wide rollout

## Monday.com API Notes
- Rate limit: 5,000 requests/minute (per token)
- GraphQL endpoint: `https://api.monday.com/v2`
- Docs: https://developer.monday.com/api-reference/docs
