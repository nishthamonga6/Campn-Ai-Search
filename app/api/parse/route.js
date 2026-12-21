import Anthropic from "@anthropic-ai/sdk";

// Turns a plain-English campaign brief into search filters using Claude.
// Returns 204 when ANTHROPIC_API_KEY isn't configured, so the page falls back to its keyword parser.
export async function POST(req) {
  if (!process.env.ANTHROPIC_API_KEY) return new Response(null, { status: 204 });
  let body;
  try { body = await req.json(); } catch { return Response.json({ error: "Bad JSON" }, { status: 400 }); }
  const q = String(body?.q || "").slice(0, 1000);
  const regions = Array.isArray(body?.regions) ? body.regions.map(String).slice(0, 200) : [];
  const niches = Array.isArray(body?.niches) ? body.niches.map(String).slice(0, 300) : [];
  if (!q) return Response.json({ error: "Missing brief" }, { status: 400 });

  const prompt = `You turn an influencer-campaign brief into search filters for a creator database in India.
Allowed regions: ${JSON.stringify(regions)} ("Delhi NCR" covers Delhi, Noida, Gurgaon, Ghaziabad, Faridabad; "Mumbai" covers Thane and Navi Mumbai).
Allowed niches: ${JSON.stringify(niches)}.
Return only JSON with any of these keys, leaving out what the brief doesn't say:
{"region":one allowed region,"niche":one allowed niche (the closest single one),"platform":"Instagram"|"YouTube","gender":"Female"|"Male","fmin":number,"fmax":number,"rmax":number (rupees),"rtype":"lo"|"ncr"|"cr"|"ugc"|"yt" (ncr=non-collab reel, cr=collab reel),"stage":"Executed" (only if they want creators who already worked or went live with us),"text":string (only a brand, campaign or creator name to match),"note":short sentence on anything you could not map}
"10k" means 10000. "Micro" means fmin 10000, fmax 100000; "nano" means fmax 10000.
Brief: ${JSON.stringify(q)}`;

  try {
    const client = new Anthropic();
    const response = await client.beta.messages.create({
      model: "claude-opus-5-5",
      max_tokens: 2000,
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      output_config: {
        effort: "low",
        format: {
          type: "json_schema",
          schema: {
            type: "object",
            additionalProperties: false,
            properties: {
              region: { type: "string" },
              niche: { type: "string" },
              platform: { type: "string", enum: ["Instagram", "YouTube"] },
              gender: { type: "string", enum: ["Female", "Male"] },
              fmin: { type: "number" },
              fmax: { type: "number" },
              rmax: { type: "number" },
              rtype: { type: "string", enum: ["lo", "ncr", "cr", "ugc", "yt"] },
              stage: { type: "string", enum: ["Executed"] },
              text: { type: "string" },
              note: { type: "string" },
            },
          },
        },
      },
      messages: [{ role: "user", content: prompt }],
    });
    if (response.stop_reason === "refusal") return new Response(null, { status: 204 });
    const text = response.content.filter((b) => b.type === "text").map((b) => b.text).join("");
    return Response.json(JSON.parse(text));
  } catch (e) {
    console.error("POST /api/parse failed", e);
    return Response.json({ error: "Claude could not read the brief" }, { status: 502 });
  }
}
