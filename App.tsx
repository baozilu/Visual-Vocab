
import React, { useState, useRef, useEffect, useCallback } from 'react';
import { 
  Search, Book, MessageSquare, GraduationCap, 
  Mic, MicOff, Volume2, Save, Trash2, 
  ChevronRight, Brain, Link, Loader2, Sparkles, Languages
} from 'lucide-react';
import { AppTab, WordData, VoiceRole, LanguageCode } from './types';
import { 
  fetchWordDetails, generateWordImage, generateSpeech, 
  decodeAudioData, chatWithAI, generateStory 
} from './services/ai';
import { 
  saveWordToNotebook, getNotebook, deleteWordFromNotebook, compressImage 
} from './services/firebase';

const App: React.FC = () => {
  const [activeTab, setActiveTab] = useState<AppTab>(AppTab.SEARCH);
  const [searchQuery, setSearchQuery] = useState('');
  const [isSearching, setIsSearching] = useState(false);
  const [currentWord, setCurrentWord] = useState<WordData | null>(null);
  const [notebook, setNotebook] = useState<WordData[]>([]);
  
  // Voice Chat State
  const [isListening, setIsListening] = useState(false);
  const [voiceRole, setVoiceRole] = useState<VoiceRole>(VoiceRole.GIRLFRIEND);
  const [voiceLanguage, setVoiceLanguage] = useState<LanguageCode>('en-US');
  const [chatHistory, setChatHistory] = useState<Array<{ role: 'user' | 'ai', content: string }>>([]);
  const [autoRead, setAutoRead] = useState(true);

  // Audio Singleton Management
  const audioContextRef = useRef<AudioContext | null>(null);
  const currentAudioSourceRef = useRef<AudioBufferSourceNode | null>(null);
  const audioCache = useRef<Map<string, AudioBuffer>>(new Map());

  // Speech Recognition (Web Speech API)
  const recognitionRef = useRef<any>(null);

  useEffect(() => {
    const initNotebook = async () => {
      const data = await getNotebook();
      setNotebook(data);
    };
    initNotebook();

    // Initialize Recognition
    if ('webkitSpeechRecognition' in window) {
      const recognition = new (window as any).webkitSpeechRecognition();
      recognition.continuous = true;
      recognition.interimResults = false;
      recognition.lang = voiceLanguage;
      
      recognition.onresult = (event: any) => {
        const transcript = event.results[event.results.length - 1][0].transcript;
        handleVoiceInput(transcript);
      };

      recognition.onerror = () => setIsListening(false);
      recognition.onend = () => {
        if (isListening) recognition.start(); // Keep listening in continuous mode
      };

      recognitionRef.current = recognition;
    }
  }, []);

  useEffect(() => {
    if (recognitionRef.current) {
      recognitionRef.current.lang = voiceLanguage;
    }
  }, [voiceLanguage]);

  const playAudio = async (text: string, voiceType: 'Kore' | 'Puck' | 'Zephyr' = 'Kore') => {
    try {
      if (!audioContextRef.current) {
        audioContextRef.current = new (window.AudioContext || (window as any).webkitAudioContext)();
      }
      
      const ctx = audioContextRef.current;
      if (currentAudioSourceRef.current) {
        currentAudioSourceRef.current.stop();
      }

      let buffer: AudioBuffer;
      const cacheKey = `${voiceType}_${text}`;
      
      if (audioCache.current.has(cacheKey)) {
        buffer = audioCache.current.get(cacheKey)!;
      } else {
        const pcmData = await generateSpeech(text, voiceType);
        buffer = await decodeAudioData(pcmData, ctx);
        audioCache.current.set(cacheKey, buffer);
      }

      const source = ctx.createBufferSource();
      source.buffer = buffer;
      source.connect(ctx.destination);
      source.start();
      currentAudioSourceRef.current = source;
    } catch (err) {
      console.error("Audio Playback Error:", err);
    }
  };

  const handleSearch = async (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (!searchQuery.trim()) return;

    setIsSearching(true);
    setCurrentWord(null);

    try {
      const [details, imageUrl] = await Promise.all([
        fetchWordDetails(searchQuery),
        generateWordImage(searchQuery)
      ]);

      const newWord: WordData = {
        word: searchQuery,
        timestamp: Date.now(),
        nuance: details.nuance || '',
        memoryLab: details.memoryLab || { coreRoot: '', logicChain: '', wordFamily: [] },
        examples: details.examples || [],
        imageUrl
      };
      
      setCurrentWord(newWord);
    } catch (err) {
      console.error(err);
      alert("词典解析失败，请检查网络或重试。");
    } finally {
      setIsSearching(false);
    }
  };

  const saveToNotebook = async (word: WordData) => {
    const compressedImage = word.imageUrl ? await compressImage(word.imageUrl) : undefined;
    const finalWord = { ...word, imageUrl: compressedImage };
    await saveWordToNotebook(finalWord);
    const updated = await getNotebook();
    setNotebook(updated);
    alert("已存入生词本");
  };

  const handleVoiceInput = async (transcript: string) => {
    setChatHistory(prev => [...prev, { role: 'user', content: transcript }]);
    
    const { text, fullResponse } = await chatWithAI(transcript, voiceRole, voiceLanguage);
    setChatHistory(prev => [...prev, { role: 'ai', content: fullResponse }]);

    if (autoRead) {
      const voice = voiceRole === VoiceRole.GIRLFRIEND ? 'Kore' : 'Puck';
      playAudio(text, voice);
    }
  };

  const toggleListening = () => {
    if (isListening) {
      recognitionRef.current?.stop();
    } else {
      recognitionRef.current?.start();
    }
    setIsListening(!isListening);
  };

  const renderSafeString = (val: any) => {
    if (typeof val === 'string') return val;
    if (typeof val === 'object' && val !== null) return JSON.stringify(val);
    return String(val);
  };

  return (
    <div className="min-h-screen pb-24 bg-gray-50 flex flex-col items-center">
      {/* Top Header */}
      <header className="w-full max-w-md px-6 py-4 flex items-center justify-between sticky top-0 z-50 glass rounded-b-3xl shadow-sm">
        <h1 className="text-xl font-bold bg-gradient-to-r from-blue-600 to-indigo-600 bg-clip-text text-transparent flex items-center gap-2">
          <Sparkles className="w-5 h-5 text-blue-500" />
          AI 灵感词典
        </h1>
        {activeTab === AppTab.VOICE && (
          <div className="flex gap-2">
            <button 
              type="button"
              onClick={() => setVoiceRole(v => v === VoiceRole.GIRLFRIEND ? VoiceRole.BOYFRIEND : VoiceRole.GIRLFRIEND)}
              className="px-3 py-1 rounded-full bg-blue-100 text-blue-600 text-xs font-medium"
            >
              {voiceRole === VoiceRole.GIRLFRIEND ? "👸 甜美女友" : "🤴 霸道总裁"}
            </button>
          </div>
        )}
      </header>

      <main className="w-full max-w-md px-4 mt-6 flex-1">
        {activeTab === AppTab.SEARCH && (
          <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
            <form onSubmit={handleSearch} className="relative group">
              <input 
                type="text"
                placeholder="输入想探索的单词或短语..."
                className="w-full px-5 py-4 pl-12 glass rounded-2xl shadow-lg focus:ring-2 focus:ring-blue-500 outline-none transition-all"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
              />
              <Search className="absolute left-4 top-1/2 -translate-y-1/2 text-gray-400 group-focus-within:text-blue-500 transition-colors" />
              <button 
                type="submit"
                disabled={isSearching}
                className="absolute right-3 top-1/2 -translate-y-1/2 bg-blue-600 text-white p-2 rounded-xl shadow-md hover:bg-blue-700 transition-colors disabled:opacity-50"
              >
                {isSearching ? <Loader2 className="w-5 h-5 animate-spin" /> : <ChevronRight className="w-5 h-5" />}
              </button>
            </form>

            {currentWord && (
              <div className="space-y-6">
                <div className="glass rounded-3xl overflow-hidden shadow-xl">
                  {currentWord.imageUrl && (
                    <img 
                      src={currentWord.imageUrl} 
                      alt={currentWord.word} 
                      className="w-full h-64 object-cover"
                    />
                  )}
                  <div className="p-6">
                    <div className="flex justify-between items-start mb-4">
                      <h2 className="text-3xl font-bold text-gray-800">{currentWord.word}</h2>
                      <div className="flex gap-2">
                        <button type="button" onClick={() => playAudio(currentWord.word)} className="p-2 bg-gray-100 rounded-full hover:bg-blue-100 text-blue-600 transition-colors">
                          <Volume2 className="w-5 h-5" />
                        </button>
                        <button type="button" onClick={() => saveToNotebook(currentWord)} className="p-2 bg-gray-100 rounded-full hover:bg-green-100 text-green-600 transition-colors">
                          <Save className="w-5 h-5" />
                        </button>
                      </div>
                    </div>

                    <div className="space-y-4">
                      <section className="bg-blue-50 p-4 rounded-2xl border border-blue-100">
                        <h3 className="text-blue-700 font-bold mb-1 flex items-center gap-2">
                          <Sparkles className="w-4 h-4" /> 地道语境 (Nuance)
                        </h3>
                        <p className="text-sm text-gray-700 leading-relaxed">{renderSafeString(currentWord.nuance)}</p>
                      </section>

                      <section className="space-y-3">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                          <Brain className="w-4 h-4 text-purple-500" /> 记忆实验室
                        </h3>
                        <div className="grid grid-cols-2 gap-3">
                          <div className="p-3 bg-white rounded-xl shadow-sm border border-gray-100">
                            <span className="text-xs text-gray-400 block mb-1">核心词根</span>
                            <span className="text-sm font-medium">{renderSafeString(currentWord.memoryLab.coreRoot)}</span>
                          </div>
                          <div className="p-3 bg-white rounded-xl shadow-sm border border-gray-100">
                            <span className="text-xs text-gray-400 block mb-1">联想逻辑</span>
                            <span className="text-sm font-medium">{renderSafeString(currentWord.memoryLab.logicChain)}</span>
                          </div>
                        </div>
                        
                        <div className="p-4 bg-white rounded-2xl shadow-sm border border-gray-100">
                          <span className="text-xs text-gray-400 block mb-2">同族词 (Word Family)</span>
                          <div className="space-y-3">
                            {currentWord.memoryLab.wordFamily.map((wf, i) => (
                              <div key={i} className="flex flex-col border-b border-gray-50 pb-2 last:border-0">
                                <div className="flex justify-between">
                                  <span className="font-bold text-blue-600 text-sm">{wf.word} {wf.reading && <span className="text-gray-400 text-xs font-normal">[{wf.reading}]</span>}</span>
                                  <span className="text-xs font-medium text-gray-600">{wf.meaning}</span>
                                </div>
                                <p className="text-xs text-gray-400 mt-1 italic">"{wf.context}"</p>
                              </div>
                            ))}
                          </div>
                        </div>
                      </section>

                      <section className="space-y-3">
                        <h3 className="font-bold text-gray-800 flex items-center gap-2">
                          <Link className="w-4 h-4 text-green-500" /> 场景例句
                        </h3>
                        {currentWord.examples.map((ex, i) => (
                          <div key={i} className="p-3 bg-gray-50 rounded-xl">
                            <div className="flex items-start gap-2">
                              <button type="button" onClick={() => playAudio(ex.original)} className="mt-1"><Volume2 className="w-4 h-4 text-gray-400" /></button>
                              <div>
                                <p className="text-sm font-medium text-gray-800">{ex.original}</p>
                                <p className="text-xs text-gray-500 mt-1">{ex.translation}</p>
                              </div>
                            </div>
                          </div>
                        ))}
                      </section>
                    </div>
                  </div>
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === AppTab.VOICE && (
          <div className="h-full flex flex-col space-y-4 animate-in fade-in slide-in-from-right-4 duration-500">
            <div className="flex items-center justify-between px-2">
              <div className="flex gap-2 overflow-x-auto no-scrollbar py-1">
                {(['en-US', 'ja-JP', 'ko-KR', 'zh-CN', 'es-ES', 'fr-FR'] as LanguageCode[]).map(lang => (
                  <button
                    key={lang}
                    type="button"
                    onClick={() => setVoiceLanguage(lang)}
                    className={`px-3 py-1 rounded-full text-xs whitespace-nowrap border transition-all ${voiceLanguage === lang ? 'bg-blue-600 text-white border-blue-600' : 'bg-white text-gray-600 border-gray-200'}`}
                  >
                    {lang.split('-')[0].toUpperCase()}
                  </button>
                ))}
              </div>
              <button 
                type="button"
                onClick={() => setAutoRead(!autoRead)}
                className={`ml-2 p-2 rounded-full border transition-all ${autoRead ? 'bg-green-100 border-green-200 text-green-600' : 'bg-gray-100 border-gray-200 text-gray-400'}`}
              >
                <Volume2 className="w-4 h-4" />
              </button>
            </div>

            <div className="flex-1 space-y-4 max-h-[60vh] overflow-y-auto no-scrollbar px-2">
              {chatHistory.length === 0 && (
                <div className="text-center py-12 text-gray-400">
                  <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-20" />
                  <p className="text-sm">点击下方话筒，开始口语对话练习</p>
                </div>
              )}
              {chatHistory.map((chat, i) => (
                <div key={i} className={`flex ${chat.role === 'user' ? 'justify-end' : 'justify-start'}`}>
                  <div className={`max-w-[85%] px-4 py-3 rounded-2xl shadow-sm ${chat.role === 'user' ? 'bg-blue-600 text-white rounded-tr-none' : 'glass text-gray-800 rounded-tl-none border border-white/50'}`}>
                    <p className="text-sm whitespace-pre-wrap">{chat.content}</p>
                  </div>
                </div>
              ))}
            </div>

            <div className="flex justify-center pt-4">
              <button 
                type="button"
                onClick={toggleListening}
                className={`p-6 rounded-full shadow-2xl transition-all scale-active-95 ${isListening ? 'bg-red-500 animate-pulse' : 'bg-blue-600'}`}
              >
                {isListening ? <MicOff className="w-8 h-8 text-white" /> : <Mic className="w-8 h-8 text-white" />}
              </button>
            </div>
          </div>
        )}

        {activeTab === AppTab.NOTEBOOK && (
          <div className="space-y-4 animate-in fade-in slide-in-from-left-4 duration-500">
            <div className="flex justify-between items-center mb-4">
              <h2 className="text-xl font-bold text-gray-800">生词本 ({notebook.length})</h2>
              <button 
                type="button"
                onClick={async () => {
                   if (notebook.length < 5) {
                     alert("单词数量不足（需至少5个词）来生成故事");
                     return;
                   }
                   setIsSearching(true);
                   try {
                     const storyData = await generateStory(notebook.slice(0, 10).map(w => w.word), 'English');
                     setChatHistory([{ role: 'ai', content: `${storyData.story}\n\n--- 中文摘要 ---\n${storyData.summary}` }]);
                     setActiveTab(AppTab.VOICE);
                   } catch (err) {
                     alert("故事生成失败");
                   } finally {
                     setIsSearching(false);
                   }
                }}
                className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-pink-600 text-white rounded-full text-sm font-bold shadow-lg shadow-purple-200"
              >
                <Sparkles className="w-4 h-4" /> 故事庭院
              </button>
            </div>

            {notebook.length === 0 ? (
              <div className="text-center py-20 text-gray-400">
                <Book className="w-16 h-16 mx-auto mb-4 opacity-10" />
                <p>暂无单词，去搜搜看吧！</p>
              </div>
            ) : (
              <div className="grid gap-4">
                {notebook.map((word) => (
                  <div key={word.word} className="glass p-4 rounded-2xl shadow-sm flex items-center gap-4 relative group">
                    <img src={word.imageUrl} className="w-16 h-16 rounded-xl object-cover shadow-inner" alt="" />
                    <div className="flex-1">
                      <h3 className="font-bold text-lg text-gray-800">{word.word}</h3>
                      <p className="text-xs text-gray-500 line-clamp-1">{word.nuance}</p>
                    </div>
                    <div className="flex flex-col gap-2">
                      <button type="button" onClick={() => playAudio(word.word)} className="p-2 text-gray-400 hover:text-blue-600"><Volume2 className="w-4 h-4" /></button>
                      <button 
                        type="button" 
                        onClick={async () => {
                          await deleteWordFromNotebook(word.word);
                          setNotebook(await getNotebook());
                        }} 
                        className="p-2 text-gray-400 hover:text-red-600"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {activeTab === AppTab.STUDY && (
           <div className="h-[70vh] flex flex-col items-center justify-center space-y-8 animate-in zoom-in duration-500">
              {notebook.length === 0 ? (
                <div className="text-center space-y-4">
                  <GraduationCap className="w-20 h-20 mx-auto text-gray-200" />
                  <p className="text-gray-400">还没存词呢，无法开启复习模式哦</p>
                </div>
              ) : (
                <div className="relative w-full max-w-sm aspect-[3/4] group perspective-1000 cursor-pointer">
                  {/* Simplified Flashcard Mock */}
                  <div className="w-full h-full glass rounded-[2rem] shadow-2xl p-8 flex flex-col items-center justify-center text-center space-y-6 border-2 border-white/50">
                    <div className="w-32 h-32 rounded-full overflow-hidden shadow-xl animate-float">
                      <img src={notebook[0].imageUrl} className="w-full h-full object-cover" />
                    </div>
                    <h2 className="text-4xl font-black text-gray-800 tracking-tight">{notebook[0].word}</h2>
                    <button 
                      type="button"
                      onClick={() => playAudio(notebook[0].word)}
                      className="px-6 py-2 bg-blue-600 text-white rounded-full flex items-center gap-2 shadow-lg shadow-blue-100"
                    >
                      <Volume2 className="w-4 h-4" /> 朗读
                    </button>
                    <div className="pt-4 border-t border-gray-100 w-full">
                       <p className="text-gray-400 text-xs mb-2">点击卡片查看释义（演示版）</p>
                    </div>
                  </div>
                </div>
              )}
           </div>
        )}
      </main>

      {/* Bottom Navbar */}
      <nav className="fixed bottom-0 left-0 right-0 h-20 glass rounded-t-[2.5rem] shadow-[0_-8px_30px_rgba(0,0,0,0.05)] flex items-center justify-around px-6 z-50">
        <NavButton icon={<Search />} label="查词" active={activeTab === AppTab.SEARCH} onClick={() => setActiveTab(AppTab.SEARCH)} />
        <NavButton icon={<MessageSquare />} label="语伴" active={activeTab === AppTab.VOICE} onClick={() => setActiveTab(AppTab.VOICE)} />
        <NavButton icon={<Book />} label="词本" active={activeTab === AppTab.NOTEBOOK} onClick={() => setActiveTab(AppTab.NOTEBOOK)} />
        <NavButton icon={<GraduationCap />} label="复习" active={activeTab === AppTab.STUDY} onClick={() => setActiveTab(AppTab.STUDY)} />
      </nav>
    </div>
  );
};

interface NavButtonProps {
  icon: React.ReactNode;
  label: string;
  active: boolean;
  onClick: () => void;
}

const NavButton: React.FC<NavButtonProps> = ({ icon, label, active, onClick }) => (
  <button 
    type="button"
    onClick={onClick}
    className={`flex flex-col items-center gap-1 transition-all duration-300 ${active ? 'text-blue-600 scale-110' : 'text-gray-400'}`}
  >
    <div className={`p-2 rounded-xl transition-all ${active ? 'bg-blue-100 shadow-inner' : 'bg-transparent'}`}>
      {React.cloneElement(icon as React.ReactElement, { className: 'w-6 h-6' })}
    </div>
    <span className="text-[10px] font-bold uppercase tracking-wider">{label}</span>
  </button>
);

export default App;
