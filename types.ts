
export interface WordData {
  id?: string;
  word: string;
  timestamp: number;
  nuance: string;
  memoryLab: {
    coreRoot: string;
    logicChain: string;
    wordFamily: Array<{
      word: string;
      reading?: string;
      meaning: string;
      context: string;
    }>;
  };
  examples: Array<{
    original: string;
    translation: string;
  }>;
  imageUrl?: string;
  audioUrl?: string;
}

export enum AppTab {
  SEARCH = 'search',
  VOICE = 'voice',
  NOTEBOOK = 'notebook',
  STUDY = 'study'
}

export enum VoiceRole {
  GIRLFRIEND = 'girlfriend',
  BOYFRIEND = 'boyfriend'
}

export type LanguageCode = 'en-US' | 'ja-JP' | 'ko-KR' | 'zh-CN' | 'es-ES' | 'fr-FR';
