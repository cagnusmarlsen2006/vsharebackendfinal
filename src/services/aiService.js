const Groq = require("groq-sdk");

const client = new Groq({
  apiKey: process.env.GROQ_API_KEY,
});

exports.analyzeFakeNewsAI = async ({ title, description, content }) => {
  try {
    if (!content || content.length < 50) {
      return {
        verdict: "Uncertain",
        confidence: 20,
        reason: "Not enough content",
      };
    }

    const prompt = `
You are a fake news detection AI.

Analyze the content and classify it as:
Fake / Real / Uncertain

Title: ${title}
Description: ${description}

Content:
${content}

Return ONLY JSON with no extra text or markdown:
{
  "verdict": "Fake" | "Real" | "Uncertain",
  "confidence": number,
  "reason": "short explanation"
}
`;

    const response = await client.chat.completions.create({
      model: "llama-3.3-70b-versatile", // ✅ updated model
      messages: [
        { role: "system", content: "You are a strict fact-checker. Return only valid JSON." },
        { role: "user", content: prompt },
      ],
      temperature: 0.2,
    });

    let result;
    try {
      const raw = response.choices[0].message.content.trim();
      const clean = raw.replace(/```json|```/g, "").trim();
      result = JSON.parse(clean);
    } catch {
      result = {
        verdict: "Uncertain",
        confidence: 50,
        reason: "Invalid AI format",
      };
    }

    return result;
  } catch (err) {
    console.error("AI error:", err.message);
    return {
      verdict: "Uncertain",
      confidence: 50,
      reason: "AI failed",
    };
  }
};