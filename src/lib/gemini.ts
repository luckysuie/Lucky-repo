import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export async function parseResume(resumeText: string) {
  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: `Extract candidate information from this resume text:
    ${resumeText}
    
    Return JSON with:
    - name (string)
    - technology (string, best guess)
    - experience (number, total years)
    - skills (array of strings)
    - summary (string)`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          name: { type: Type.STRING },
          technology: { type: Type.STRING },
          experience: { type: Type.NUMBER },
          skills: { type: Type.ARRAY, items: { type: Type.STRING } },
          summary: { type: Type.STRING }
        },
        required: ["name", "technology", "experience"]
      }
    }
  });
  
  return JSON.parse(response.text || "{}");
}

export async function analyzeJobFit(jobDescription: string, candidateProfile: any) {
  const prompt = `
    Analyze job fit based on the following:
    
    Candidate Profile:
    - Target Role Experience: ${candidateProfile.experience} years
    - Resume Content: ${candidateProfile.resumeText}
    
    Job Description:
    ${jobDescription}
    
    Rules:
    SC1: If JD says 5-7+ and candidate has 5, accept it. If candidate has 4 and JD says 5-7, mark as "EXP > Resume exp".
    SC2: If JD says 5+ in software development but resume has only 3+ in the target role, mark "Not Good Fit".
    SC3: If resume says 10+ in IT overall but only 4+ in particular target role, use target-role-specific experience for matching.
    
    Return JSON with:
    - isGoodFit (boolean)
    - fitReason (string)
    - detectedExp (string, what JD requires)
    - scenario (string, SC1|SC2|SC3 if applicable)
  `;

  const response = await ai.models.generateContent({
    model: "gemini-2.0-flash",
    contents: prompt,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          isGoodFit: { type: Type.BOOLEAN },
          fitReason: { type: Type.STRING },
          detectedExp: { type: Type.STRING },
          scenario: { type: Type.STRING }
        },
        required: ["isGoodFit", "fitReason", "detectedExp"]
      }
    }
  });

  return JSON.parse(response.text || "{}");
}
