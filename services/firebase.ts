
// This is a simplified Mock/Wrapper for Firebase functionality as the actual setup requires keys.
// In a real environment, you would initialize Firebase here.
import { WordData } from "../types";

// Simulated userId for demo (In reality, use firebase/auth)
const MOCK_USER_ID = "guest_user_123";
const STORAGE_KEY = `ai_dictionary_notebook_${MOCK_USER_ID}`;

export const saveWordToNotebook = async (wordData: WordData): Promise<void> => {
  const existing = await getNotebook();
  // Check for duplicates
  const filtered = existing.filter(w => w.word !== wordData.word);
  const updated = [wordData, ...filtered];
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

export const getNotebook = async (): Promise<WordData[]> => {
  const data = localStorage.getItem(STORAGE_KEY);
  return data ? JSON.parse(data) : [];
};

export const deleteWordFromNotebook = async (word: string): Promise<void> => {
  const existing = await getNotebook();
  const updated = existing.filter(w => w.word !== word);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(updated));
};

// Image compression helper
export const compressImage = (base64Str: string): Promise<string> => {
  return new Promise((resolve) => {
    const img = new Image();
    img.src = base64Str;
    img.onload = () => {
      const canvas = document.createElement('canvas');
      const MAX_WIDTH = 512;
      let width = img.width;
      let height = img.height;

      if (width > MAX_WIDTH) {
        height *= MAX_WIDTH / width;
        width = MAX_WIDTH;
      }

      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      ctx?.drawImage(img, 0, 0, width, height);
      resolve(canvas.toDataURL('image/jpeg', 0.8));
    };
  });
};
