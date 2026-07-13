# Genzis Certificate Engine

A full-stack certificate generation and delivery platform for Genzis cohort programs.

## Prerequisites

- Node.js 18+
- npm 9+
- A SendGrid (or compatible SMTP) account for email delivery

## Installation

```bash
# Clone the repository
git clone <repo-url>
cd genzis-cert-engine

# Install all dependencies (root + client + server)
npm install

# Copy environment config
cp .env.example .env
```

## Configuration

Edit `.env` with your values:

| Variable | Description |
|---|---|
| `PORT` | Server port (default 3001) |
| `ADMIN_TOKENS` | Comma-separated list of up to 5 bearer tokens for admin access |
| `SMTP_HOST` | SMTP server hostname (e.g. `smtp.sendgrid.net`) |
| `SMTP_PORT` | SMTP port (587 for TLS) |
| `SMTP_USER` | SMTP username (SendGrid: `apikey`) |
| `SMTP_PASS` | SMTP password / API key |
| `SMTP_FROM` | Sender email address |
| `PORTAL_DB_URL` | Optional: database URL for participant data |

### Admin Tokens

Generate secure tokens and add up to 5 to `ADMIN_TOKENS`:

```bash
node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"
```

## Running

```bash
# Development (starts both client on :5173 and server on :3001)
npm run dev

# Production build
npm run build
npm run start
```

## Architecture Overview

```
genzis-cert-engine/
├── client/          React + Vite frontend (port 5173)
│   ├── pages/       EditorPage, BulkSendPage, LogPage
│   ├── components/  CanvasEditor, PreviewCarousel, StatusLog, UI primitives
│   ├── hooks/       useCanvas (Fabric.js), useTextFitting
│   └── utils/       tokenHelpers, nameUtils
└── server/          Node.js + Express backend (port 3001)
    ├── routes/      certificates, delivery, datasets
    ├── services/    pdfService, emailService, textFittingService, certIdService, logService
    ├── middleware/  auth (bearer token), upload (multer)
    └── utils/       nameUtils
```

### Key Flows

1. **Template Design** — Upload a PNG/JPEG template in the Canvas Editor, drag token placeholders onto it, configure font/size/colour per token.
2. **Preflight Preview** — The Preview Carousel renders 3 representative certificates (longest, shortest, median name) so you can verify text fitting before bulk send.
3. **Bulk Generation** — Select a dataset, approve the preview, click Generate & Send. The server generates PDFs with pdf-lib and sends personalised emails via SMTP.
4. **Delivery Log** — The Log page polls `/api/delivery/status` every 3 seconds and shows live delivery status. Failed entries can be retried.

### Text Fitting Rules

| Rule | Description |
|---|---|
| **A** | Shrink font from 48 px down to 36 px (1 px steps) until the name fits the bounding box width |
| **B** | If still overflowing at 36 px, wrap to 2 lines; if wrapping fails, truncate to First + Last surname |
| **C** | Always centre the name horizontally within the bounding box |

## Acceptance Criteria

- [ ] Template upload accepts PNG/JPEG ≤ 20 MB; rejects other types with inline error
- [ ] Background image is locked (non-selectable) on the Fabric.js canvas
- [ ] Each token text box stores `token` and `boundingBox` properties
- [ ] Preview Carousel shows longest, shortest, and median-length names
- [ ] Text fitting Rules A, B, C applied consistently on client and server
- [ ] Certificate IDs follow `GZ-YYYY-NNN` format (zero-padded, 4 digits after 999)
- [ ] Auth middleware returns 401 for missing/invalid bearer tokens
- [ ] Bulk send deduplicates by email address
- [ ] Email HTML uses purple (#6B21A8) branding with Inter font
- [ ] Delivery log updates in real time (3-second polling)
- [ ] Failed deliveries can be retried
- [ ] CSV export of delivery log works
