# cloudflare-crawl-demo

Minimal Express.js and TypeScript demo for the Cloudflare Browser Rendering Crawl API.

## Features

- Start a crawl job with `POST /crawl`
- Check crawl status with `GET /crawl/:jobId`
- Optionally wait until the crawl finishes with `GET /crawl/:jobId?wait=true`
- Export the completed crawl result to a CSV file with `POST /crawl/export`
- Run a CLI smoke test that starts a crawl and polls every 5 seconds until completion
- Environment-based configuration with `dotenv`
- Basic request logging and error handling

## Project Structure

```text
cloudflare-crawl-demo
├─ src
│  ├─ app.ts
│  ├─ cli.ts
│  ├─ config.ts
│  ├─ services
│  │  └─ cloudflareCrawler.ts
│  └─ routes
│     └─ crawl.ts
├─ .env.example
├─ package.json
├─ tsconfig.json
└─ README.md
```

## Prerequisites

- Node.js 20+
- A Cloudflare account with Browser Rendering access

## Cloudflare Setup

### 1. Get a Cloudflare API token

1. Sign in to the Cloudflare dashboard.
2. Open **My Profile** > **API Tokens**.
3. Create a custom token.
4. Grant the token the permissions required to use Browser Rendering for the target account.
5. Restrict the token to the account you want to test against.
6. Copy the token and save it for your `.env` file.

### 2. Find your account ID

1. Open the Cloudflare dashboard.
2. Select the account you want to use.
3. Copy the **Account ID** from the account overview or sidebar area where Cloudflare displays account details.

## Environment Variables

Copy `.env.example` to `.env` and fill in your values:

```env
CLOUDFLARE_ACCOUNT_ID=your-account-id
CLOUDFLARE_API_TOKEN=your-api-token
PORT=3000
EXPORT_DIR=/absolute/path/for/csv/files
```

## Install and Run

```bash
npm install
npm run dev
```

The API will start on `http://localhost:3000` by default.

## API Usage

### Start a crawl job

```bash
curl -X POST http://localhost:3000/crawl \
	-H "Content-Type: application/json" \
	-d '{"url":"https://developers.cloudflare.com"}'
```

Example response:

```json
{
	"jobId": "xxxx"
}
```

### Check crawl status

```bash
curl http://localhost:3000/crawl/xxxx
```

### Wait until the crawl finishes

```bash
curl "http://localhost:3000/crawl/xxxx?wait=true"
```

### Crawl and export CSV

```bash
curl -X POST http://localhost:3000/crawl/export \
	-H "Content-Type: application/json" \
	-d '{"url":"https://developers.cloudflare.com"}'
```

Example response:

```json
{
	"jobId": "xxxx",
	"status": "completed",
	"csvFileName": "crawl-xxxx-2026-03-16T12-00-00-000Z.csv",
	"csvPath": "/workspaces/test-llm-rag/exports/crawl-xxxx-2026-03-16T12-00-00-000Z.csv",
	"downloadUrl": "/exports/crawl-xxxx-2026-03-16T12-00-00-000Z.csv"
}
```

The CSV file is written to the local `exports` directory by default and is also served over HTTP through the returned `downloadUrl`.

## CLI Test

Run the CLI helper to start a crawl and wait for the final result:

```bash
npm run crawl:test -- https://developers.cloudflare.com
```

To export the final crawl result to CSV from the CLI:

```bash
npm run crawl:test -- https://developers.cloudflare.com --csv
```

The CLI prints the final crawl status and returned result as formatted JSON.

## Notes

- The polling interval is 5 seconds.
- The default polling timeout is 5 minutes.
- Errors from Cloudflare are surfaced as API responses from the demo server.
- CSV export is generic and flattens the returned crawl result into rows and columns. If you need class-specific columns such as `class_name`, `start_time`, or `instructor`, add a parser for your target schedule page.