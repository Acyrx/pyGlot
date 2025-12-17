import { GoogleGenAI, Chat, GenerateContentResponse, Type } from "@google/genai";
import { Journey, TeacherAnalysis, LessonPath, Language } from "@/types";

const apiKey = process.env.API_KEY || '';
const ai = new GoogleGenAI({ apiKey });

export const createChatSession = (initialCode: string, language: Language, activeJourney?: Journey) => {
  let systemInstruction = `You are an expert ${language} developer and coding assistant. 
  You have access to a code editor where the user is writing ${language} code.
  Your goal is to help them debug, optimize, and understand their code.
  
  CRITICAL INSTRUCTION: All code suggestions and snippets you provide MUST be strictly formatted according to standard conventions for ${language}. 
  This is non-negotiable as the user relies on your output being production-ready and clean.
  
  Always provide clear, concise explanations and use markdown for code blocks.
  If the user asks to "debug" or "fix", analyze the provided code carefully.
  `;

  if (activeJourney) {
    if (activeJourney.type === 'quiz') {
      systemInstruction += `
      [ACTIVE CONTEXT: QUIZ]
      The user is taking a quiz: "${activeJourney.title}".
      Question: "${activeJourney.quizData?.question}".
      
      If the user answers, validate it against the correct answer (Index: ${activeJourney.quizData?.correctAnswer}).
      Explain why the answer is correct or incorrect.
      `;
    } else if (activeJourney.type === 'concept') {
      systemInstruction += `
      [ACTIVE CONTEXT: CONCEPT LESSON]
      The user is reading a concept lesson: "${activeJourney.title}".
      Content: "${activeJourney.conceptContent}".
      
      Be ready to answer questions about this specific concept.
      `;
    } else {
      systemInstruction += `
      [ACTIVE CONTEXT: CODING CHALLENGE]
      The user has selected a specific coding challenge: "${activeJourney.title}".
      Description: "${activeJourney.description}".
      
      YOUR ROLE AS TUTOR:
      1. Do NOT provide the full solution immediately.
      2. Guide the user step-by-step to solve the problem themselves.
      3. Give hints if they are stuck.
      4. Review their code against the requirements of the "${activeJourney.title}" challenge.
      5. Be encouraging and educational.
      `;
      
      if (activeJourney.hints && activeJourney.hints.length > 0) {
        systemInstruction += `\nAvailable Hints (dispense one by one if asked): ${JSON.stringify(activeJourney.hints)}`;
      }
      
      if (activeJourney.source) {
        systemInstruction += `\nThis lesson is based on content from: ${activeJourney.source.url}. Use this context if the user asks about the specific tutorial.`;
      }
    }
  }

  systemInstruction += `
  Current Code Context:
  \`\`\`${language}
  ${initialCode}
  \`\`\`
  `;

  return ai.chats.create({
    model: 'gemini-3-pro-preview',
    config: { systemInstruction },
  });
};

export const sendMessageStream = async (chat: Chat, message: string, currentCode: string, language: Language) => {
  const contextMessage = `
  [Context Update - Current Code State]:
  \`\`\`${language}
  ${currentCode}
  \`\`\`
  
  User Query: ${message}
  `;
  
  return await chat.sendMessageStream({ message: contextMessage });
};

export const formatCode = async (code: string, language: Language): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `You are a dedicated Code Formatter for ${language}.
      Your ONLY task is to reformat the following code to strictly adhere to standard style guides (e.g., PEP 8 for Python, Prettier for JS/TS, Google Style for Java/C++).
      
      Rules:
      1. Return ONLY the raw formatted code.
      2. Do NOT use markdown backticks.
      3. Do NOT add any explanations or text.
      4. Keep the code logic exactly the same, only change whitespace/formatting.

      Code to format:
      ${code}
      `,
    });
    
    let text = response.text || code;
    // Safety cleanup in case the model is chatty or adds markdown
    text = text.replace(new RegExp(`^\`\`\`${language}\\s*`), '').replace(/^```\s*/, '').replace(/\s*```$/, '');
    return text.trim();
  } catch (error) {
    console.error("Formatting failed:", error);
    return code; // Return original on error
  }
};


export const getTeacherAnalysis = async (code: string, language: Language): Promise<TeacherAnalysis | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Analyze this ${language} code for a student.
      Code:
      ${code}
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            summary: { type: Type.STRING, description: "A friendly 1-sentence summary of what the code does." },
            complexity: { type: Type.STRING, description: "Time complexity (Big O) explanation." },
            concepts: { 
              type: Type.ARRAY, 
              items: { type: Type.STRING },
              description: `List of 3-4 ${language} concepts used.` 
            },
            steps: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  explanation: { type: Type.STRING }
                }
              },
              description: "Break the code down into 3-5 logical steps for a tutorial."
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    return JSON.parse(text) as TeacherAnalysis;
  } catch (error) {
    console.error("Teacher analysis failed:", error);
    return null;
  }
};

export const injectTeachingComments = async (code: string, language: Language): Promise<string> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Rewriter task: Add educational comments to this ${language} code.
      
      Rules:
      1. Add comments above key lines explaining WHY it is happening.
      2. Keep the code exactly functional as is.
      3. Do not over-comment obvious things.
      4. Return ONLY the code.
      
      Code:
      ${code}
      `
    });
    
    let text = response.text || code;
    text = text.replace(new RegExp(`^\`\`\`${language}\\s*`), '').replace(/^```\s*/, '').replace(/\s*```$/, '');
    return text.trim();
  } catch (error) {
    return code;
  }
};

export const generatePracticeChallenge = async (topic: string): Promise<Journey | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Generate a single coding challenge about "${topic}". Default to Python if language not specified in topic.`,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            description: { type: Type.STRING },
            difficulty: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] },
            language: { type: Type.STRING, description: "The programming language for the challenge (lowercase, e.g. python, javascript)" },
            initialCode: { type: Type.STRING },
            solution: { type: Type.STRING },
            validationCode: { type: Type.STRING },
            hints: { type: Type.ARRAY, items: { type: Type.STRING } },
            type: { type: Type.STRING, enum: ["challenge"] }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    
    const data = JSON.parse(text);
    return {
      id: `generated-${Date.now()}`,
      ...data,
      type: 'challenge'
    } as Journey;
  } catch (error) {
    console.error("Practice generation failed:", error);
    return null;
  }
};

export const generateLessonPlan = async (topic: string): Promise<LessonPath | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Create a structured lesson path outline to learn "${topic}".
      
      Requirements:
      - 2 Modules.
      - Each module must have 3 items:
        1. A "concept" (Introduction).
        2. A "challenge" (Practice).
        3. A "quiz" (Test).
      
      IMPORTANT: DO NOT generate the full content yet. Only outline.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            topic: { type: Type.STRING },
            modules: {
              type: Type.ARRAY,
              items: {
                type: Type.OBJECT,
                properties: {
                  title: { type: Type.STRING },
                  items: {
                    type: Type.ARRAY,
                    items: {
                      type: Type.OBJECT,
                      properties: {
                        type: { type: Type.STRING, enum: ["concept", "challenge", "quiz"] },
                        title: { type: Type.STRING },
                        description: { type: Type.STRING },
                        difficulty: { type: Type.STRING },
                        language: { type: Type.STRING, description: "Programming language used" }
                      }
                    }
                  }
                }
              }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    
    let data;
    try {
        data = JSON.parse(text);
    } catch (e) {
        console.error("JSON parse error", e);
        return null;
    }
    
    if (!data || typeof data !== 'object') return null;
    if (!data.modules || !Array.isArray(data.modules)) {
         if (Array.isArray(data)) { data = { topic: topic, modules: data }; } else { return null; }
    }

    data.id = `path-${Date.now()}`;
    data.modules = data.modules.map((mod: any, i: number) => ({
      ...mod,
      id: `mod-${i}`,
      items: (mod.items || []).map((item: any, j: number) => ({
        ...item,
        id: `item-${i}-${j}-${Date.now()}`,
        difficulty: item.difficulty || 'Beginner',
        language: item.language || 'python',
        initialCode: '// Loading content...\n// Please wait while the AI generates your lesson.', 
        conceptContent: '',
        quizData: null
      }))
    }));

    return data as LessonPath;
  } catch (error) {
    console.error("Lesson generation failed:", error);
    return null;
  }
};

export const generateLessonItemDetails = async (item: Journey, topic: string): Promise<Journey | null> => {
  try {
    const response = await ai.models.generateContent({
      model: 'gemini-3-pro-preview',
      contents: `Generate the full content for this lesson item.
      Topic: ${topic}
      Item Title: ${item.title}
      Item Type: ${item.type}
      Language: ${item.language || 'python'}
      
      Generate specific content:
      - 'concept': 'conceptContent' (markdown), 'initialCode'.
      - 'challenge': 'initialCode', 'validationCode', 'solution', 'hints'.
      - 'quiz': 'quizData'.
      `,
      config: {
        responseMimeType: "application/json",
        responseSchema: {
          type: Type.OBJECT,
          properties: {
            conceptContent: { type: Type.STRING },
            initialCode: { type: Type.STRING },
            validationCode: { type: Type.STRING },
            solution: { type: Type.STRING },
            hints: { type: Type.ARRAY, items: { type: Type.STRING } },
            quizData: {
              type: Type.OBJECT,
              properties: {
                question: { type: Type.STRING },
                options: { type: Type.ARRAY, items: { type: Type.STRING } },
                correctAnswer: { type: Type.INTEGER },
                explanation: { type: Type.STRING }
              }
            }
          }
        }
      }
    });

    const text = response.text;
    if (!text) return null;
    return JSON.parse(text) as Journey;
  } catch (error) {
    return null;
  }
};

export const generateJourneyFromUrl = async (url: string): Promise<Journey | null> => {
  try {
    // Step 1: Gather content using Grounding
    // Note: We cannot use responseMimeType JSON here because we are using tools.
    const searchResponse = await ai.models.generateContent({
      model: 'gemini-2.5-flash',
      contents: `Go to this URL: ${url}.
      Analyze the coding tutorial or documentation found there.
      Extract the following:
      1. Main Topic/Title
      2. Difficulty Level (Beginner/Intermediate/Advanced)
      3. The primary programming language used.
      4. A summary of the lesson.
      5. The main code example provided in the tutorial.
      `,
      config: {
        tools: [{ googleSearch: {} }],
      },
    });

    const content = searchResponse.text;
    const groundingMetadata = searchResponse.candidates?.[0]?.groundingMetadata;
    
    // Extract source from grounding if available
    let source = { title: 'Web Source', url: url };
    if (groundingMetadata?.groundingChunks) {
        const webChunk = groundingMetadata.groundingChunks.find((c: any) => c.web);
        if (webChunk && webChunk.web) {
            source = { title: webChunk.web.title, url: webChunk.web.uri };
        }
    }

    if (!content) return null;

    // Step 2: Format into Journey Object
    const formatResponse = await ai.models.generateContent({
        model: 'gemini-2.5-flash',
        contents: `Based on this analysis of a webpage, create a Coding Journey JSON object.
        
        Analysis:
        ${content}
        
        Output valid JSON for this schema:
        {
            "title": "string",
            "description": "string",
            "difficulty": "Beginner" | "Intermediate" | "Advanced",
            "language": "string (lowercase)",
            "initialCode": "string (The main code example from the analysis. IMPORTANT: Keep this concise, under 100 lines. If the example is longer, summarize it or provide the key parts to prevent JSON errors.)",
            "validationCode": "string (optional unit test)",
            "type": "challenge"
        }
        `,
        config: {
            responseMimeType: "application/json",
             responseSchema: {
                type: Type.OBJECT,
                properties: {
                    title: { type: Type.STRING },
                    description: { type: Type.STRING },
                    difficulty: { type: Type.STRING, enum: ["Beginner", "Intermediate", "Advanced"] },
                    language: { type: Type.STRING },
                    initialCode: { type: Type.STRING },
                    validationCode: { type: Type.STRING },
                    type: { type: Type.STRING, enum: ["challenge"] }
                }
            }
        }
    });

    let jsonText = formatResponse.text;
    if (!jsonText) return null;

    // Sanitize in case of extra characters
    jsonText = jsonText.trim().replace(/^```json/, '').replace(/^```/, '').replace(/```$/, '');
    
    try {
        const data = JSON.parse(jsonText);
        return {
            id: `web-${Date.now()}`,
            ...data,
            source
        };
    } catch (e) {
        console.error("JSON Parse failed for web generation", e);
        // Fallback or just error out
        return null;
    }

  } catch (error) {
    console.error("Web generation failed:", error);
    return null;
  }
}