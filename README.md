# Human & Environmental Safety Station

Live telemetry from an ESP32 safety node. The node publishes temperature, humidity, gas concentration and
pulse to ThingSpeak; this page polls that channel every five seconds, plots the last twenty samples,
maps the station location, and sends the current values to a language model for a plain-language safety
verdict.

**Stack:** Next.js (App Router), TypeScript, server routes for ThingSpeak and Groq, SVG charts.

## Run

```bash
npm install
npm run dev     # http://localhost:3000
```

## Environment

| Variable | Needed | What it does |
| --- | --- | --- |
| `GROQ_API_KEY` | for the AI button only | Server-side key for the diagnostics call. Without it the page works and the button returns a clear "needs a GROQ_API_KEY" message. |
| `THINGSPEAK_CHANNEL_ID` | optional | Defaults to channel 3566946. |
| `THINGSPEAK_READ_KEY` | optional | Defaults to the channel's public read key. |

## Layout

- `src/app/page.tsx` - the dashboard
- `src/app/api/telemetry/route.ts` - server-side ThingSpeak read
- `src/app/api/analyze/route.ts` - server-side Groq call
