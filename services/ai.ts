
import { GoogleGenAI, Type, Modality, GenerateContentResponse } from "@google/genai";
import { WordData, VoiceRole } from "../types";

const ai = new GoogleGenAI({ apiKey: process.env.API_KEY || '' });

// Helper for Base64 decoding from standard instructions
function decodeBase64(base64: string): Uint8Array {
  const binaryString = atob(base64);
  const bytes = new Uint8Array(binaryString.length);
  for (let i = 0; i < binaryString.length; i++) {
    bytes[i] = binaryString.charCodeAt(i);
  }
  return bytes;
}

// Helper for Audio Decoding from standard instructions
export async function decodeAudioData(
  data: Uint8Array,
  ctx: AudioContext,
  sampleRate: number = 24000,
  numChannels: number = 1
): Promise<AudioBuffer> {
  const dataInt16 = new Int16Array(data.buffer);
  const frameCount = dataInt16.length / numChannels;
  const buffer = ctx.createBuffer(numChannels, frameCount, sampleRate);

  for (let channel = 0; channel < numChannels; channel++) {
    const channelData = buffer.getChannelData(channel);
    for (let i = 0; i < frameCount; i++) {
      channelData[i] = dataInt16[i * numChannels + channel] / 32768.0;
    }
  }
  return buffer;
}

export async function fetchWordDetails(word: string): Promise<Partial<WordData>> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Analyze the word/phrase: "${word}". Focus on deep understanding, memory tricks, and real-life nuances. Return JSON only.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          nuance: { type: Type.STRING, description: "Daily life subtext or specific usage tips (in Chinese)" },
          memoryLab: {
            type: Type.OBJECT,
            properties: {
              coreRoot: { type: Type.STRING, description: "Core root and its original meaning (in Chinese)" },
              logicChain: { type: Type.STRING, description: "Association logic chain, e.g., 'avi(bird)->fly->aviation' (in Chinese)" },
              wordFamily: {
                type: Type.ARRAY,
                items: {
                  type: Type.OBJECT,
                  properties: {
                    word: { type: Type.STRING },
                    reading: { type: Type.STRING, description: "Reading/Phonetic (optional, useful for Japanese/Chinese)" },
                    meaning: { type: Type.STRING, description: "Short Chinese meaning" },
                    context: { type: Type.STRING, description: "Brief context example" }
                  },
                  required: ["word", "meaning", "context"]
                }
              }
            },
            required: ["coreRoot", "logicChain", "wordFamily"]
          },
          examples: {
            type: Type.ARRAY,
            items: {
              type: Type.OBJECT,
              properties: {
                original: { type: Type.STRING },
                translation: { type: Type.STRING }
              },
              required: ["original", "translation"]
            }
          }
        },
        required: ["nuance", "memoryLab", "examples"]
      }
    }
  });

  return JSON.parse(response.text || '{}');
}

export async function generateWordImage(word: string): Promise<string> {
  const response = await ai.models.generateImages({
    model: 'imagen-4.0-generate-001',
    prompt: `A high-quality, 3D artistic, symbolic visualization of the concept: "${word}". Clean background, minimalist, Apple-style aesthetics.`,
    config: {
      numberOfImages: 1,
      aspectRatio: '1:1',
      outputMimeType: 'image/jpeg'
    }
  });

  const base64 = response.generatedImages[0].image.imageBytes;
  return `data:image/jpeg;base64,${base64}`;
}

export async function generateSpeech(text: string, voice: 'Kore' | 'Puck' | 'Zephyr' = 'Kore'): Promise<Uint8Array> {
  const response = await ai.models.generateContent({
    model: "gemini-2.5-flash-preview-tts",
    contents: [{ parts: [{ text }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: voice }
        }
      }
    }
  });

  const base64 = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  if (!base64) throw new Error("Audio generation failed");
  return decodeBase64(base64);
}

export async function chatWithAI(message: string, role: VoiceRole, language: string): Promise<{ text: string; fullResponse: string }> {
  const systemPrompt = role === VoiceRole.GIRLFRIEND 
    ? "你是用户甜美可爱的女朋友。说话语气温柔、撒娇，经常用可爱的词汇。你必须用用户使用的语言（如日语、英语）回复，但在回复的最后，必须换行并附带一段简洁的中文翻译。只回复外语部分时不要带翻译。"
    : "你是用户霸道总裁风的男朋友。自信、护短、霸道但充满关怀。你必须用用户使用的语言回复，并在回复末尾换行附带中文翻译。";

  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: message,
    config: {
      systemInstruction: systemPrompt,
    }
  });

  const fullText = response.text || "";
  // Logic to separate foreign language from Chinese for auto-reading
  const lines = fullText.split('\n');
  const foreignText = lines.slice(0, lines.length > 1 ? -1 : 1).join(' ').trim();
  
  return { text: foreignText, fullResponse: fullText };
}

export async function generateStory(words: string[], language: 'English' | 'Japanese'): Promise<{ story: string; summary: string }> {
  const response = await ai.models.generateContent({
    model: 'gemini-3-flash-preview',
    contents: `Using these 10 words: ${words.join(', ')}. Create a weird, creative, and engaging story in pure ${language}. Then provide a Chinese summary at the end. Format as JSON.`,
    config: {
      responseMimeType: "application/json",
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          story: { type: Type.STRING, description: "The full story in target language" },
          summary: { type: Type.STRING, description: "Chinese summary" }
        },
        required: ["story", "summary"]
      }
    }
  });
  return JSON.parse(response.text || '{}');
}
