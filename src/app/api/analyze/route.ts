import { NextResponse } from "next/server";

export const dynamic = "force-dynamic";

type Reading = { temperature: number; humidity: number; gas: number; heartRate: number; alarm: boolean };

export async function POST(request: Request) {
  const key = process.env.GROQ_API_KEY;
  if (!key) {
    return NextResponse.json(
      { error: "AI diagnostics need a GROQ_API_KEY environment variable on this deployment." },
      { status: 503 },
    );
  }

  let reading: Reading;
  try {
    reading = (await request.json()) as Reading;
  } catch {
    return NextResponse.json({ error: "Bad request body" }, { status: 400 });
  }

  const prompt = [
    "You are a workplace safety engineer. Read these live readings and answer in 3 short sentences:",
    `temperature ${reading.temperature} C, humidity ${reading.humidity} %, gas ${reading.gas} ppm, pulse ${reading.heartRate} bpm, alarm ${reading.alarm ? "active" : "inactive"}.`,
    "Say whether the area is safe to occupy, the single biggest risk, and one concrete action. No preamble, no markdown.",
  ].join(" ");

  try {
    const res = await fetch("https://api.groq.com/openai/v1/chat/completions", {
      method: "POST",
      headers: { "Content-Type": "application/json", Authorization: `Bearer ${key}` },
      body: JSON.stringify({
        model: "openai/gpt-oss-120b",
        messages: [{ role: "user", content: prompt }],
        temperature: 0.3,
      }),
    });

    if (!res.ok) {
      const detail = await res.text();
      return NextResponse.json({ error: `Groq returned ${res.status}`, detail: detail.slice(0, 300) }, { status: 502 });
    }

    const data = await res.json();
    const text = data?.choices?.[0]?.message?.content ?? "";
    return NextResponse.json({ text });
  } catch {
    return NextResponse.json({ error: "Could not reach Groq" }, { status: 502 });
  }
}
