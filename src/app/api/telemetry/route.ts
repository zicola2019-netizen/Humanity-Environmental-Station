import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

const CHANNEL = process.env.THINGSPEAK_CHANNEL_ID ?? "3566946";
const READ_KEY = process.env.THINGSPEAK_READ_KEY ?? "INOALOP5AO7TBQ59";

export async function GET() {
  try {
    const [lastRes, histRes] = await Promise.all([
      fetch(`https://api.thingspeak.com/channels/${CHANNEL}/feeds/last.json?api_key=${READ_KEY}`, {
        cache: "no-store",
      }),
      fetch(`https://api.thingspeak.com/channels/${CHANNEL}/feeds.json?api_key=${READ_KEY}&results=20`, {
        cache: "no-store",
      }),
    ]);

    if (!lastRes.ok) {
      return NextResponse.json({ error: "ThingSpeak rejected the read" }, { status: 502 });
    }

    const last = await lastRes.json();
    const history = histRes.ok ? await histRes.json() : { feeds: [] };

    return NextResponse.json({
      channel: history.channel ?? null,
      last,
      feeds: history.feeds ?? [],
      fetchedAt: new Date().toISOString(),
    });
  } catch {
    return NextResponse.json({ error: "Could not reach ThingSpeak" }, { status: 502 });
  }
}
