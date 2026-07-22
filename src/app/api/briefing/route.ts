import { NextRequest, NextResponse } from "next/server";
import Groq from "groq-sdk";

interface RecommendationInput {
  rank: number;
  supplierName: string;
  viabilityScore: number;
  grade: string;
  rerouteSharePct: number;
  reason: string;
}

interface BriefingRequest {
  crisis: {
    label: string;
    description: string;
    supply_loss_pct: number;
    price_shock_pct: number;
    affected_regions: string[];
  };
  recommendations: RecommendationInput[];
}

const SYSTEM_PROMPT = `You are a senior energy security analyst briefing India's Petroleum Ministry.
Write exactly 3 short paragraphs of plain prose — no headers, no bullet points, no markdown.
Paragraph 1: what supply disruption occurred and its immediate impact on India's crude imports.
Paragraph 2: the recommended procurement response and why those specific suppliers were selected.
Paragraph 3: one key risk or caveat decision-makers must watch.
Total output must be under 120 words. Be terse, direct, and executive-level. Use numbers where available.`;

function buildUserPrompt(body: BriefingRequest): string {
  const { crisis, recommendations } = body;
  const topRecs = recommendations
    .slice(0, 3)
    .map(
      (r) =>
        `#${r.rank} ${r.supplierName} (score ${r.viabilityScore}/100, ${r.grade}, +${r.rerouteSharePct}% redirected — ${r.reason})`
    )
    .join("; ");

  return `Crisis: ${crisis.label}. ${crisis.description} Supply loss: ${crisis.supply_loss_pct}%. Estimated price shock: +${crisis.price_shock_pct}%. Affected corridors: ${crisis.affected_regions.join(", ")}.
Top alternative suppliers: ${topRecs}.
Produce the 3-paragraph briefing now.`;
}

function fallbackBriefing(body: BriefingRequest): string {
  const { crisis, recommendations } = body;
  const top = recommendations[0];
  const names = recommendations
    .slice(0, 3)
    .map((r) => r.supplierName)
    .join(", ");

  return `${crisis.label} has disrupted approximately ${crisis.supply_loss_pct}% of India's crude supply, triggering a projected price shock of ${crisis.price_shock_pct}% and drawing down strategic reserves. ${crisis.description}

Procurement teams should prioritise immediate spot-market engagement with ${names}. ${top ? `${top.supplierName} ranks highest with a viability score of ${top.viabilityScore}/100 given its ${top.grade} grade and non-disrupted routing.` : ""} Contracts should target delivery within 30 days to bridge the near-term gap.

The principal risk is simultaneous tightening of global spot supply as other affected importers compete for the same alternative corridors, which could push freight premiums above modelled estimates.`;
}

export async function POST(req: NextRequest) {
  let body: BriefingRequest;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid request body" }, { status: 400 });
  }

  const apiKey = process.env.GROQ_API_KEY;

  // Graceful fallback if key is absent
  if (!apiKey) {
    return NextResponse.json({ briefing: fallbackBriefing(body), source: "fallback" });
  }

  try {
    const groq = new Groq({ apiKey });

    const completion = await groq.chat.completions.create({
      model: "llama-3.3-70b-versatile",
      max_tokens: 200,
      temperature: 0.4,
      messages: [
        { role: "system", content: SYSTEM_PROMPT },
        { role: "user", content: buildUserPrompt(body) },
      ],
    });

    const text = completion.choices[0]?.message?.content?.trim() ?? "";
    if (!text) {
      return NextResponse.json({ briefing: fallbackBriefing(body), source: "fallback" });
    }

    return NextResponse.json({ briefing: text, source: "groq" });
  } catch (err) {
    console.error("[briefing] Groq error:", err);
    return NextResponse.json({ briefing: fallbackBriefing(body), source: "fallback" });
  }
}
