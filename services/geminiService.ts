
import { GoogleGenAI, Type } from "@google/genai";
import { SplitResult } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY });

export const analyzeExamBoundaries = async (pageImages: string[]): Promise<SplitResult[]> => {
  const imageParts = pageImages.map((base64) => ({
    inlineData: {
      data: base64.split(',')[1],
      mimeType: 'image/png'
    }
  }));

  const systemInstruction = `
    You are an expert exam analyzer. Your task is to identify the vertical start and end boundaries of each question in an exam PDF.
    
    A question may span multiple pages. For each question, provide a list of parts. 
    Each part corresponds to the content of that question on a specific page.
    
    Coordinates: Use normalized coordinates [0-1000] where 0 is the top/left and 1000 is the bottom/right of the page.
    ymin: vertical distance from top to the start of the question text.
    ymax: vertical distance from top to the end of the question text.
    
    Note: Most exam questions span the full width of the page. You should focus on accurate vertical cropping (ymin/ymax). 
    Assume horizontal bounds (xmin/xmax) cover the full width unless the question is uniquely contained in a small sub-region.
    
    Be precise with vertical boundaries to include all sub-questions (a, b, c...) and diagrams associated with the question number.
  `;

  const prompt = "Identify every question. Provide the vertical boundaries (ymin, ymax) for each question's content on every page it appears. Ensure diagrams and sub-questions are included.";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: {
      parts: [
        ...imageParts,
        { text: prompt }
      ]
    },
    config: {
      systemInstruction,
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            questionNumber: { type: Type.STRING },
            parts: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  pageNumber: { type: Type.INTEGER, description: "1-based page index" },
                  box: {
                    type: Type.OBJECT,
                    properties: {
                      ymin: { type: Type.NUMBER },
                      xmin: { type: Type.NUMBER, description: "Usually 0" },
                      ymax: { type: Type.NUMBER },
                      xmax: { type: Type.NUMBER, description: "Usually 1000" }
                    },
                    required: ["ymin", "xmin", "ymax", "xmax"]
                  }
                },
                required: ["pageNumber", "box"]
              }
            },
            reasoning: { type: Type.STRING }
          },
          required: ["questionNumber", "parts"]
        }
      }
    }
  });

  const text = response.text;
  if (!text) throw new Error("No response from AI");
  
  try {
    return JSON.parse(text) as SplitResult[];
  } catch (e) {
    console.error("Failed to parse AI response:", text);
    throw new Error("Invalid response format from AI");
  }
};
