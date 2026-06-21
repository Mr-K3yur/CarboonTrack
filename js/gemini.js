/**
 * gemini.js
 * ----------
 * Interfaces with the Google Gemini REST API to generate
 * personalised carbon-reduction tips based on user data.
 *
 * SECURITY NOTE (Hackathon):
 * The API key is embedded client-side for demo purposes only.
 * In production this call would be routed through a Firebase
 * Cloud Function with server-side key management.
 */

// ──────────────────────────────────────
//  Configuration
// ──────────────────────────────────────
const GEMINI_API_KEY = "YOUR_GEMINI_API_KEY"; // Replace with your key
const GEMINI_MODEL   = "gemini-2.0-flash";
const GEMINI_URL     = `https://generativelanguage.googleapis.com/v1beta/models/${GEMINI_MODEL}:generateContent?key=${GEMINI_API_KEY}`;

// ──────────────────────────────────────
//  Public API
// ──────────────────────────────────────

/**
 * Fetch personalised tips from Gemini based on the user's
 * last 7 days of carbon-log data.
 *
 * @param {Array<{date:string, transport:number, energy:number, food:number, total:number}>} weekData
 * @returns {Promise<string>} — Markdown-formatted tips string
 */
async function fetchGeminiInsights(weekData) {
  if (!weekData || weekData.length === 0) {
    return "Log a few days of activities so I can analyse your footprint!";
  }

  // Build a human-readable data summary for the prompt
  const dataSummary = weekData.map(d =>
    `${d.date}: Transport ${d.transport.toFixed(2)} kg, Energy ${d.energy.toFixed(2)} kg, Food ${d.food.toFixed(2)} kg (Total ${d.total.toFixed(2)} kg)`
  ).join("\n");

  // Identify highest-emitting category across the week
  const totals = weekData.reduce((acc, d) => {
    acc.transport += d.transport;
    acc.energy    += d.energy;
    acc.food      += d.food;
    return acc;
  }, { transport: 0, energy: 0, food: 0 });

  const highest = Object.entries(totals).sort((a, b) => b[1] - a[1])[0][0];

  const prompt = `You are CarboonTrack, a friendly sustainability advisor.
Analyse this user's carbon footprint data from the past week:

${dataSummary}

Their highest-emitting category is "${highest}".

Provide exactly 3 highly specific, actionable, and personalised tips to reduce their footprint. Focus on their highest-emitting category. Each tip should be 1-2 sentences. Use emoji for friendliness. Keep the total response under 120 words.`;

  const body = {
    contents: [{ parts: [{ text: prompt }] }],
    generationConfig: {
      temperature: 0.7,
      maxOutputTokens: 256,
      topP: 0.9
    }
  };

  const res = await fetch(GEMINI_URL, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(body)
  });

  if (!res.ok) {
    const errText = await res.text();
    console.error("Gemini API error:", res.status, errText);
    throw new Error(`Gemini API returned ${res.status}`);
  }

  const data = await res.json();

  // Extract the text from the response
  const text = data?.candidates?.[0]?.content?.parts?.[0]?.text;
  if (!text) throw new Error("Empty response from Gemini");

  return text.trim();
}
