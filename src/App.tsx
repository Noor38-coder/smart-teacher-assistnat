/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useRef } from 'react';
import { 
  BookOpen, 
  FileText, 
  LayoutDashboard, 
  PenTool, 
  GraduationCap, 
  Send, 
  Loader2, 
  Image as ImageIcon,
  CheckCircle2,
  AlertCircle,
  Video,
  ClipboardList,
  Link as LinkIcon,
  FileUp,
  X,
  FlaskConical,
  Atom,
  History,
  Globe,
  Languages,
  Calculator,
  Sparkles,
  Zap,
  Volume2,
  Printer,
  Calendar,
  ChevronDown,
  ChevronUp,
  Crown,
  MessageCircle,
  MonitorPlay,
  Star
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { generateEducationalContent, generateSubjectImage, generateSpeech, TaskType } from './services/geminiService';
import * as pdfjsLib from 'pdfjs-dist';
import pdfWorker from 'pdfjs-dist/build/pdf.worker.mjs?url';
import Quiz from './components/Quiz';
import { getRemainingAttempts, hasRemainingAttempts, incrementUsage, getUsage, getWhatsAppLink } from './utils/usageTracker';

import { translations, Language } from './constants/translations';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = pdfWorker;

export default function App() {
  const [inputContent, setInputContent] = useState('');
  const [plannerContent, setPlannerContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [subject, setSubject] = useState('عام');
  const [activeTask, setActiveTask] = useState<TaskType>('summary');
  const [loading, setLoading] = useState(false);
  const [loadingTime, setLoadingTime] = useState(0);
  const [ttsLoading, setTtsLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [generatedVideo, setGeneratedVideo] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [userRating, setUserRating] = useState<number>(0);
  const [userFeedback, setUserFeedback] = useState('');
  const [showFeedbackSuccess, setShowFeedbackSuccess] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [imageBase64, setImageBase64] = useState<string | null>(null);
  const [userRole, setUserRole] = useState<'teacher' | 'student'>('teacher');
  const [isPlannerOpen, setIsPlannerOpen] = useState(false);
  const [lang, setLang] = useState<Language>('ar');
  const [remainingAttempts, setRemainingAttempts] = useState(getRemainingAttempts(activeTask));
  const [showPremiumModal, setShowPremiumModal] = useState(false);
  const taskSectionRef = useRef<HTMLDivElement>(null);
  const [isPremium, setIsPremium] = useState(getUsage().isPremium);
  const [reviews, setReviews] = useState([
    { id: 1, name: 'أحمد محمد', rating: 5, comment: 'تطبيق رائع جداً وساعدني كثيراً في تحضير الدروس!', date: '2026-03-15' },
    { id: 2, name: 'سارة أحمد', rating: 4, comment: 'الخرائط الذهنية ممتازة وسهلة الحفظ.', date: '2026-03-14' },
    { id: 3, name: 'ياسين علي', rating: 5, comment: 'أفضل مساعد ذكاء اصطناعي للمعلمين في الوطن العربي.', date: '2026-03-12' },
  ]);

  const t = translations[lang];

  React.useEffect(() => {
    let interval: any;
    if (loading) {
      setLoadingTime(0);
      interval = setInterval(() => {
        setLoadingTime((prev) => prev + 1);
      }, 1000);
    } else {
      setLoadingTime(0);
    }
    return () => clearInterval(interval);
  }, [loading]);

  React.useEffect(() => {
    setRemainingAttempts(getRemainingAttempts(activeTask));
    if (activeTask === 'reviews') {
      setResult("REVIEWS_UI");
    }
  }, [activeTask]);

  const resetToHome = () => {
    setResult(null);
    setGeneratedImage(null);
    setGeneratedVideo(null);
    setInputContent('');
    setUrlInput('');
    setAudioBase64(null);
    setImageBase64(null);
    setFileName(null);
    setSubject('عام');
    setActiveTask('summary');
  };

  const handleAddReview = (e: React.FormEvent) => {
    e.preventDefault();
    if (userRating === 0 || !userFeedback.trim()) return;
    
    const newReview = {
      id: Date.now(),
      name: lang === 'ar' ? 'مستخدم جديد' : 'New User',
      rating: userRating,
      comment: userFeedback,
      date: new Date().toISOString().split('T')[0]
    };
    
    setReviews([newReview, ...reviews]);
    setUserRating(0);
    setUserFeedback('');
    setShowFeedbackSuccess(true);
    setTimeout(() => setShowFeedbackSuccess(false), 3000);
  };

  const performGeneration = async (overrideContent?: string, overrideAudio?: string, taskOverride?: TaskType, overrideImage?: string) => {
    const taskToUse = taskOverride || activeTask;
    const contentToUse = overrideContent !== undefined 
      ? overrideContent 
      : (taskToUse === 'planner' ? plannerContent : inputContent);
    const audioToUse = overrideAudio !== undefined ? overrideAudio : audioBase64;
    const imageToUse = overrideImage !== undefined ? overrideImage : imageBase64;

    if (!contentToUse.trim() && !urlInput.trim() && !audioToUse && !imageToUse) return;
    
    if (!hasRemainingAttempts(taskToUse)) {
      setShowPremiumModal(true);
      return;
    }

    if (taskToUse === 'reviews') {
      setResult("REVIEWS_UI");
      setLoading(false);
      return;
    }

    setLoading(true);
    setResult(null);
    setGeneratedImage(null);
    setGeneratedVideo(null);
    
    try {
      const topicSnippet = contentToUse.slice(0, 50) || urlInput.slice(0, 50);
      
      // Start image generation in background for better speed
      generateSubjectImage(subject, topicSnippet, lang, taskToUse === 'practice')
        .then(url => setGeneratedImage(url))
        .catch(e => console.error("Image generation failed:", e));

      const content = await generateEducationalContent(
        contentToUse, 
        taskToUse, 
        subject, 
        urlInput, 
        audioToUse || undefined, 
        lang,
        userRole,
        imageToUse || undefined
      );

      setResult(content);
      incrementUsage(taskToUse);
      setRemainingAttempts(getRemainingAttempts(taskToUse));
    } catch (error: any) {
      console.error("Generation failed:", error);
      
      let errorMessage = lang === 'ar' 
        ? "عذراً، حدث خطأ أثناء معالجة الطلب. يرجى التأكد من صحة الرابط أو المحتوى."
        : "Sorry, an error occurred while processing the request. Please check the link or content.";

      const errorStr = typeof error === 'string' ? error : (error?.message || JSON.stringify(error));
      const isQuotaError = errorStr.includes('RESOURCE_EXHAUSTED') || errorStr.includes('429');
      const isPermissionError = errorStr.includes('PERMISSION_DENIED') || errorStr.includes('403') || errorStr.toLowerCase().includes('permission');

      if (isQuotaError) {
        errorMessage = lang === 'ar'
          ? "لقد تجاوزت حصة الاستخدام المتاحة حالياً. يرجى المحاولة مرة أخرى لاحقاً."
          : "You have exceeded your current usage quota. Please try again later.";
      }

      if (isPermissionError) {
        errorMessage = lang === 'ar'
          ? "عذراً، حدث خطأ في الصلاحيات. يرجى التأكد من اختيار مفتاح API صالح (Paid API Key) للوصول إلى هذه الميزات المتقدمة."
          : "Sorry, permission denied. Please ensure you have selected a valid Paid API Key to access these advanced features.";
        
        // Prompt for key if it's a 403
        (window as any).aistudio?.openSelectKey();
      }

      setResult(`ERROR: ${errorMessage}`);
    } finally {
      setLoading(false);
    }
  };

  const handleAudioUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      const reader = new FileReader();
      reader.readAsDataURL(file);
      reader.onloadend = () => {
        const base64 = (reader.result as string).split(',')[1];
        setAudioBase64(base64);
        setActiveTask('summary');
        setInputContent(''); // Clear text to focus on audio
      };
    }
  };

  const extractTextFromPDF = async (file: File): Promise<string> => {
    const arrayBuffer = await file.arrayBuffer();
    const pdf = await pdfjsLib.getDocument({ data: arrayBuffer }).promise;
    let fullText = '';
    
    for (let i = 1; i <= pdf.numPages; i++) {
      const page = await pdf.getPage(i);
      const textContent = await page.getTextContent();
      const pageText = textContent.items.map((item: any) => item.str).join(' ');
      fullText += pageText + '\n';
    }
    
    return fullText;
  };

  const handleFileUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setLoading(true);
    setFileName(file.name);

    try {
      if (file.type === 'application/pdf') {
        const text = await extractTextFromPDF(file);
        setInputContent(text);
      } else if (file.type.startsWith('image/')) {
        const reader = new FileReader();
        reader.onload = async (event) => {
          const base64 = (event.target?.result as string).split(',')[1];
          setImageBase64(base64);
        };
        reader.readAsDataURL(file);
      } else if (file.type === 'text/plain') {
        const text = await file.text();
        setInputContent(text);
      }
    } catch (error) {
      console.error("File processing failed:", error);
      alert(lang === 'ar' 
        ? "فشل معالجة الملف. يرجى التأكد من أن الملف سليم وغير محمي."
        : "Failed to process file. Please ensure the file is valid and not protected.");
    } finally {
      setLoading(false);
    }
  };

  const tasks = [
    { id: 'summary', label: t.summaryTask, icon: Video, color: 'bg-blue-500' },
    { id: 'practice', label: t.practiceTask, icon: ClipboardList, color: 'bg-emerald-500' },
    { id: 'exam', label: t.examTask, icon: GraduationCap, color: 'bg-purple-500' },
    { id: 'custom', label: t.customTask, icon: Zap, color: 'bg-orange-500' },
    { id: 'solver', label: t.solverTask, icon: Calculator, color: 'bg-indigo-500' },
    { id: 'reviews', label: t.reviewsTask, icon: Star, color: 'bg-yellow-500' },
  ];

  const handleListen = async () => {
    if (!result || ttsLoading) return;
    
    try {
      setTtsLoading(true);
      const base64 = await generateSpeech(result);
      if (base64) {
        try {
          // Gemini TTS returns raw PCM 16-bit mono at 24kHz
          const binaryString = window.atob(base64);
          const len = binaryString.length;
          const bytes = new Uint8Array(len);
          for (let i = 0; i < len; i++) {
            bytes[i] = binaryString.charCodeAt(i);
          }
          
          const pcm16 = new Int16Array(bytes.buffer);
          const float32 = new Float32Array(pcm16.length);
          for (let i = 0; i < pcm16.length; i++) {
            float32[i] = pcm16[i] / 32768;
          }
          
          const AudioContextClass = window.AudioContext || (window as any).webkitAudioContext;
          const audioCtx = new AudioContextClass();
          const buffer = audioCtx.createBuffer(1, float32.length, 24000);
          buffer.getChannelData(0).set(float32);
          
          const source = audioCtx.createBufferSource();
          source.buffer = buffer;
          source.connect(audioCtx.destination);
          source.start();
        } catch (playError) {
          console.error("Playback error, trying fallback:", playError);
          // Fallback to standard Audio if it's actually an encoded format
          const audio = new Audio(`data:audio/aac;base64,${base64}`);
          audio.play().catch(e => console.error("Fallback failed:", e));
        }
      }
    } catch (error) {
      console.error("TTS Error:", error);
    } finally {
      setTtsLoading(false);
    }
  };

  const subjects = [
    { id: 'عام', label: t.subjects.general, icon: BookOpen, class: 'sticker-gen' },
    { id: 'كيمياء', label: t.subjects.chemistry, icon: FlaskConical, class: 'sticker-chem' },
    { id: 'فيزياء', label: t.subjects.physics, icon: Atom, class: 'sticker-phys' },
    { id: 'تاريخ', label: t.subjects.history, icon: History, class: 'sticker-hist' },
    { id: 'جغرافيا', label: t.subjects.geography, icon: Globe, class: 'sticker-geo' },
    { id: 'لغة عربية', label: t.subjects.arabic, icon: Languages, class: 'sticker-arab' },
    { id: 'لغة إنجليزية', label: t.subjects.english, icon: Languages, class: 'sticker-phys' },
    { id: 'رياضيات', label: t.subjects.math, icon: Calculator, class: 'sticker-math' },
  ];

  const bubbles = Array.from({ length: 15 }).map((_, i) => ({
    id: i,
    size: Math.random() * 60 + 20,
    left: Math.random() * 100,
    top: Math.random() * 100,
    duration: Math.random() * 10 + 10,
    delay: Math.random() * 5
  }));

  return (
    <div className={`min-h-screen text-slate-900 font-sans selection:bg-yellow-200 relative overflow-hidden ${lang === 'ar' ? 'rtl' : 'ltr'}`} dir={lang === 'ar' ? 'rtl' : 'ltr'}>
      {/* Animated Bubbles */}
      {bubbles.map((b) => (
        <div 
          key={b.id}
          className="bubble"
          style={{
            width: `${b.size}px`,
            height: `${b.size}px`,
            left: `${b.left}%`,
            top: `${b.top}%`,
            '--duration': `${b.duration}s`,
            animationDelay: `${b.delay}s`
          } as any}
        />
      ))}

      {/* Floating Cartoon Icons */}
      <FlaskConical className="floating-icon text-emerald-500 w-16 h-16 top-20 left-10" />
      <Atom className="floating-icon text-blue-500 w-20 h-20 bottom-40 right-10" />
      <Calculator className="floating-icon text-rose-500 w-12 h-12 top-1/2 left-20" />
      <Sparkles className="floating-icon text-amber-500 w-10 h-10 top-40 right-40" />

      {/* Header */}
      <header className="bg-white/80 backdrop-blur-lg border-b-4 border-slate-900 sticky top-0 z-50">
        <div className="max-w-6xl mx-auto px-4 h-24 flex items-center justify-between">
          <div className="flex items-center gap-4">
            <motion.div 
              whileHover={{ rotate: [0, -10, 10, -10, 0], scale: 1.1 }}
              className="bg-yellow-400 p-3 rounded-2xl border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]"
            >
              <GraduationCap className="text-slate-900 w-8 h-8" />
            </motion.div>
            <div>
              <h1 className="text-3xl font-black tracking-tight text-slate-900 flex items-center gap-2">
                {t.title}
                <motion.div
                  animate={{ scale: [1, 1.2, 1] }}
                  transition={{ repeat: Infinity, duration: 2 }}
                >
                  <Sparkles className="w-6 h-6 text-amber-500" />
                </motion.div>
              </h1>
              <p className="text-sm font-bold text-slate-600">{t.subtitle}</p>
            </div>
          </div>
          
          <div className="flex items-center gap-6">
            {!isPremium && (
              <div className="hidden md:flex flex-col items-end">
                <span className="text-[10px] font-black text-slate-400 uppercase tracking-tighter leading-none mb-1">{t.usageLimit}</span>
                <div className="flex items-center gap-2">
                  <div className="flex gap-0.5">
                    {[...Array(5)].map((_, i) => (
                      <div 
                        key={i} 
                        className={`w-1.5 h-3 rounded-full border border-slate-900 ${i < remainingAttempts ? 'bg-emerald-400' : 'bg-slate-200'}`}
                      />
                    ))}
                  </div>
                  <span className="text-sm font-black text-slate-900">{remainingAttempts}/5</span>
                </div>
              </div>
            )}
            
            {isPremium && (
              <div className="hidden md:flex items-center gap-2 bg-amber-100 px-3 py-1 rounded-full border-2 border-amber-500">
                <Crown className="w-4 h-4 text-amber-600" />
                <span className="text-xs font-black text-amber-700 uppercase">Premium</span>
              </div>
            )}

            {/* Home Button */}
            <button
              onClick={resetToHome}
              className="p-2 bg-white rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] text-slate-500 hover:text-slate-700 transition-all"
              title={t.home}
            >
              <LayoutDashboard className="w-5 h-5" />
            </button>

            {/* Reviews Button */}
            <button
              onClick={() => setActiveTask('reviews')}
              className={`p-2 rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)] transition-all ${
                activeTask === 'reviews' ? 'bg-yellow-400 text-slate-900' : 'bg-white text-slate-500 hover:text-slate-700'
              }`}
              title={t.reviewsTask}
            >
              <Star className={`w-5 h-5 ${activeTask === 'reviews' ? 'fill-yellow-500' : ''}`} />
            </button>

            {/* Language Selector */}
            <div className="flex bg-slate-100 p-1 rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
              {(['ar', 'en', 'de', 'fr'] as Language[]).map((l) => (
                <button
                  key={l}
                  onClick={() => setLang(l)}
                  className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                    lang === l ? 'bg-yellow-400 text-slate-900' : 'text-slate-500 hover:text-slate-700'
                  }`}
                >
                  {l.toUpperCase()}
                </button>
              ))}
            </div>

            {/* Subject Stickers in Header */}
            <div className="hidden lg:flex items-center gap-4">
            {subjects.map((s) => (
              <motion.button
                key={s.id}
                whileHover={{ y: -8, scale: 1.1, rotate: 5 }}
                onClick={() => setSubject(s.id)}
                className={`sticker w-12 h-12 ${s.class} ${subject === s.id ? 'ring-4 ring-yellow-400 scale-125 z-10' : 'opacity-80 hover:opacity-100'}`}
                title={s.label}
              >
                <s.icon className="w-6 h-6" />
              </motion.button>
            ))}
          </div>
        </div>
      </div>
    </header>

      <main className="max-w-6xl mx-auto px-4 py-12 relative z-10">
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-12">
          
          {/* Input Section */}
          {activeTask !== 'reviews' && (
            <div className="lg:col-span-5 space-y-8">
            {/* Dedicated Time Management Section */}
            <section className={`cartoon-panel p-6 transition-all duration-500 ${isPlannerOpen ? 'bg-amber-50 border-amber-500' : 'bg-white hover:bg-amber-50 border-slate-900'}`}>
              <button 
                onClick={() => {
                  setIsPlannerOpen(!isPlannerOpen);
                  if (!isPlannerOpen) setActiveTask('planner');
                }}
                className="w-full flex items-center justify-between group"
              >
                <div className="flex items-center gap-4">
                  <div className={`p-3 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] transition-colors ${isPlannerOpen ? 'bg-amber-400' : 'bg-slate-100 group-hover:bg-amber-200'}`}>
                    <Calendar className="w-6 h-6 text-slate-900" />
                  </div>
                  <div className="text-right">
                    <h2 className="font-black text-xl text-slate-900">{t.plannerTask}</h2>
                    <p className="text-xs font-bold text-slate-500">نظم دروسك ومهاراتك بذكاء</p>
                  </div>
                </div>
                {isPlannerOpen ? <ChevronUp className="w-6 h-6 text-slate-900" /> : <ChevronDown className="w-6 h-6 text-slate-400" />}
              </button>

              <AnimatePresence>
                {isPlannerOpen && (
                  <motion.div
                    initial={{ height: 0, opacity: 0, marginTop: 0 }}
                    animate={{ height: 'auto', opacity: 1, marginTop: 24 }}
                    exit={{ height: 0, opacity: 0, marginTop: 0 }}
                    className="overflow-hidden space-y-4"
                  >
                    <textarea
                      value={plannerContent}
                      onChange={(e) => setPlannerContent(e.target.value)}
                      placeholder={t.plannerPlaceholder}
                      className="w-full h-40 p-4 bg-white border-4 border-slate-900 rounded-2xl focus:ring-4 focus:ring-amber-400 outline-none transition-all resize-none text-slate-700 leading-relaxed font-bold"
                    />
                    <button
                      onClick={() => performGeneration(undefined, undefined, 'planner')}
                      disabled={loading || !plannerContent.trim()}
                      className="w-full py-4 bg-amber-400 hover:bg-amber-500 disabled:bg-slate-300 text-slate-900 rounded-2xl font-black text-xl border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-3"
                    >
                      {loading && activeTask === 'planner' ? (
                        <Loader2 className="w-6 h-6 animate-spin" />
                      ) : (
                        <>
                          <span>{t.launch}</span>
                          <Zap className="w-5 h-5" />
                        </>
                      )}
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </section>

            <section className="cartoon-panel p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-yellow-400 via-emerald-400 to-blue-400"></div>
              
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-400 p-3 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]">
                    <PenTool className="w-6 h-6 text-slate-900" />
                  </div>
                  <h2 className="font-black text-2xl text-slate-900">{t.ideaBox}</h2>
                </div>
                
                {/* Role Selector */}
                <div className="flex bg-slate-100 p-1 rounded-xl border-2 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                  <button
                    onClick={() => setUserRole('teacher')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      userRole === 'teacher' ? 'bg-indigo-400 text-slate-900' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {t.teacherRole}
                  </button>
                  <button
                    onClick={() => setUserRole('student')}
                    className={`px-3 py-1 rounded-lg text-xs font-black transition-all ${
                      userRole === 'student' ? 'bg-emerald-400 text-slate-900' : 'text-slate-500 hover:text-slate-700'
                    }`}
                  >
                    {t.studentRole}
                  </button>
                </div>

                <motion.div 
                  animate={{ y: [0, -5, 0] }}
                  transition={{ repeat: Infinity, duration: 1.5 }}
                  className="bg-amber-400 text-slate-900 px-4 py-1.5 rounded-full text-xs font-black border-4 border-slate-900 shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]"
                >
                  {t.superAi}
                </motion.div>
              </div>

              <div className="space-y-4">
                {/* URL Input */}
                <div className="relative">
                  <div className={`absolute inset-y-0 ${lang === 'ar' ? 'right-0 pr-3' : 'left-0 pl-3'} flex items-center pointer-events-none`}>
                    <LinkIcon className="h-4 w-4 text-slate-400" />
                  </div>
                  <input
                    type="url"
                    value={urlInput}
                    onChange={(e) => setUrlInput(e.target.value)}
                    placeholder={t.urlPlaceholder}
                    className={`w-full ${lang === 'ar' ? 'pr-10 pl-4' : 'pl-10 pr-4'} py-2.5 bg-slate-50 border border-slate-200 rounded-xl focus:ring-2 focus:ring-blue-500 outline-none text-sm`}
                  />
                  {urlInput.trim() && (
                    <div className="absolute inset-y-0 right-10 flex items-center pr-2 pointer-events-none">
                      <CheckCircle2 className="h-4 w-4 text-emerald-500" />
                    </div>
                  )}
                </div>

                {/* PDF Upload */}
                <div className="flex items-center gap-2">
                  <label className="flex-1 cursor-pointer group">
                    <div className="flex items-center justify-center gap-2 p-2.5 border-2 border-dashed border-slate-200 rounded-xl group-hover:border-blue-400 group-hover:bg-blue-50 transition-all">
                      <FileUp className="w-4 h-4 text-slate-400 group-hover:text-blue-500" />
                      <span className="text-sm font-medium text-slate-500 group-hover:text-blue-600">
                        {fileName ? fileName : t.uploadPdf}
                      </span>
                    </div>
                    <input
                      type="file"
                      accept=".pdf,.txt"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {fileName && (
                    <div className="flex items-center gap-2">
                      <div className="px-3 py-2 bg-emerald-100 text-emerald-700 rounded-xl border-2 border-emerald-500 text-xs font-bold flex items-center gap-2">
                        <CheckCircle2 className="w-3 h-3" />
                        <span>{fileName}</span>
                      </div>
                      <button 
                        onClick={() => { setFileName(null); setInputContent(''); }}
                        className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Image Upload */}
                <div className="flex items-center gap-3">
                  <label className="flex-1 cursor-pointer group">
                    <div className="flex items-center justify-center gap-3 p-3 bg-orange-400 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] group-hover:bg-orange-500 transition-all">
                      <ImageIcon className="w-6 h-6 text-slate-900" />
                      <span className="font-black text-slate-900">{lang === 'ar' ? 'ارفع صورة 🖼️' : 'Upload Image 🖼️'}</span>
                    </div>
                    <input type="file" accept="image/*" onChange={handleFileUpload} className="hidden" />
                  </label>

                  {imageBase64 && (
                    <div className="flex items-center gap-2">
                      <div className="w-12 h-12 rounded-lg border-2 border-slate-900 overflow-hidden shadow-[2px_2px_0px_0px_rgba(15,23,42,1)]">
                        <img src={`data:image/jpeg;base64,${imageBase64}`} alt="Preview" className="w-full h-full object-cover" />
                      </div>
                      <button 
                        onClick={() => setImageBase64(null)}
                        className="p-3 bg-red-100 text-red-600 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]"
                      >
                        <X className="w-5 h-5" />
                      </button>
                    </div>
                  )}
                </div>

                {/* Audio Section */}
                <div className="flex items-center gap-3">
                  <label className="flex-1 cursor-pointer group">
                    <div className="flex items-center justify-center gap-3 p-3 bg-indigo-400 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)] group-hover:bg-indigo-500 transition-all">
                      <Volume2 className="w-6 h-6 text-slate-900" />
                      <span className="font-black text-slate-900">{t.uploadAudio}</span>
                    </div>
                    <input type="file" accept="audio/*" onChange={handleAudioUpload} className="hidden" />
                  </label>

                  {audioBase64 && (
                    <button 
                      onClick={() => setAudioBase64(null)}
                      className="p-3 bg-red-100 text-red-600 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]"
                      title="حذف الملف الصوتي"
                    >
                      <X className="w-5 h-5" />
                    </button>
                  )}
                </div>
                {audioBase64 && (
                  <div className="bg-emerald-50 border-2 border-emerald-200 p-2 rounded-xl text-xs font-bold text-emerald-700 flex items-center gap-2">
                    <CheckCircle2 className="w-4 h-4" />
                    {t.feedbackSuccess}
                  </div>
                )}

                {/* Manual Text Writing Section */}
                <div className="space-y-3">
                  <div className="flex items-center justify-between px-1">
                    <div className="flex items-center gap-2">
                      <FileText className="w-4 h-4 text-blue-500" />
                      <span className="text-sm font-black text-slate-700">{t.writeTextLabel}</span>
                    </div>
                    {audioBase64 && (
                      <div className="flex items-center gap-2 bg-emerald-100 px-3 py-1 rounded-full border-2 border-emerald-500">
                        <Volume2 className="w-3 h-3 text-emerald-600 animate-pulse" />
                        <span className="text-[10px] font-black text-emerald-700 uppercase">{t.audioAnalysis}</span>
                      </div>
                    )}
                  </div>
                  {activeTask === 'planner' ? (
                    <div className="bg-amber-50 p-6 rounded-2xl border-4 border-dashed border-amber-300 text-center">
                      <Calendar className="w-12 h-12 text-amber-500 mx-auto mb-4" />
                      <p className="font-black text-amber-800">استخدم خانة "تنظيم الوقت" أعلاه لكتابة خطتك</p>
                    </div>
                  ) : activeTask === 'custom' ? (
                    <textarea
                      value={inputContent}
                      onChange={(e) => setInputContent(e.target.value)}
                      placeholder={t.customPlaceholder}
                      className="w-full h-48 p-4 bg-white border-4 border-slate-900 rounded-2xl focus:ring-4 focus:ring-orange-400 outline-none transition-all resize-none text-slate-700 leading-relaxed font-bold"
                    />
                  ) : (
                    <textarea
                      value={inputContent}
                      onChange={(e) => setInputContent(e.target.value)}
                      placeholder={t.textPlaceholder}
                      className="w-full h-48 p-4 bg-white border-4 border-slate-900 rounded-2xl focus:ring-4 focus:ring-yellow-400 outline-none transition-all resize-none text-slate-700 leading-relaxed font-bold"
                    />
                  )}
                </div>

                {/* Done Button */}
                {(inputContent.trim() || urlInput.trim() || audioBase64 || imageBase64) && (
                  <motion.button
                    initial={{ opacity: 0, scale: 0.9 }}
                    animate={{ opacity: 1, scale: 1 }}
                    whileHover={{ scale: 1.02 }}
                    whileTap={{ scale: 0.98 }}
                    onClick={() => taskSectionRef.current?.scrollIntoView({ behavior: 'smooth' })}
                    className="w-full mt-6 py-5 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-2xl border-4 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center justify-center gap-4"
                  >
                    <span>{t.done}</span>
                    <CheckCircle2 className="w-8 h-8" />
                  </motion.button>
                )}
              </div>
              
              <div className="mt-12 space-y-6" ref={taskSectionRef}>
                <div className="flex items-center gap-4 px-2">
                  <div className="h-1 flex-1 bg-slate-200 rounded-full" />
                  <p className="text-xl font-black text-slate-800 uppercase tracking-tight">{t.chooseAdventure}</p>
                  <div className="h-1 flex-1 bg-slate-200 rounded-full" />
                </div>
                <div className="grid grid-cols-1 gap-3">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() => {
                        setActiveTask(task.id as TaskType);
                      }}
                      className={`cartoon-button flex items-center gap-4 p-5 rounded-3xl transition-all border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] ${lang === 'ar' ? 'text-right' : 'text-left'} ${
                        activeTask === task.id 
                        ? 'bg-yellow-400 text-slate-900 ring-4 ring-yellow-200' 
                        : 'bg-white text-slate-600 hover:bg-slate-50'
                      }`}
                    >
                      <div className={`p-2.5 rounded-xl border-2 border-slate-900 ${activeTask === task.id ? 'bg-white text-slate-900' : 'bg-slate-100 text-slate-500'}`}>
                        <task.icon className="w-6 h-6" />
                      </div>
                      <span className="font-black text-lg">{task.label}</span>
                    </button>
                  ))}
                </div>
              </div>

              <button
                onClick={() => performGeneration()}
                disabled={loading || (activeTask === 'planner' ? !plannerContent.trim() : (!inputContent.trim() && !urlInput.trim() && !audioBase64 && !imageBase64))}
                className={`w-full mt-10 py-8 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-300 text-white rounded-[2.5rem] font-black text-3xl border-4 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[4px] active:translate-y-[4px] transition-all flex items-center justify-center gap-6 group ${
                  !loading && (activeTask === 'planner' ? plannerContent.trim() : (inputContent.trim() || urlInput.trim() || audioBase64 || imageBase64)) ? 'animate-pulse ring-8 ring-blue-200' : ''
                }`}
              >
                {loading ? (
                  <div className="flex flex-col items-center gap-4">
                    <Loader2 className="w-8 h-8 animate-spin" />
                    {loadingTime > 5 && (
                      <motion.div 
                        initial={{ opacity: 0, y: 10 }}
                        animate={{ opacity: 1, y: 0 }}
                        className="flex flex-col items-center gap-2"
                      >
                        <span className="text-sm font-black animate-pulse text-center">
                          {lang === 'ar' 
                            ? "جاري المعالجة... قد يستغرق هذا بعض الوقت نظراً لدقة المحتوى ⏳" 
                            : "Processing... This might take a moment due to content complexity ⏳"}
                        </span>
                        <span className="text-xs font-mono bg-white/20 px-3 py-1 rounded-full">
                          {lang === 'ar' ? 'الوقت المنقضي' : 'Elapsed Time'}: {loadingTime}s
                        </span>
                      </motion.div>
                    )}
                  </div>
                ) : (
                  <>
                    <span>{t.launch}</span>
                    <Send className={`w-6 h-6 transition-transform ${lang === 'ar' ? 'group-hover:translate-x-[-8px]' : 'group-hover:translate-x-[8px]'}`} />
                  </>
                )}
              </button>
            </section>
          </div>
          )}

          {/* Output Section */}
          <div className={activeTask === 'reviews' ? 'lg:col-span-12' : 'lg:col-span-7'}>
            <AnimatePresence mode="wait">
              {!result && !loading ? (
                <motion.div 
                  initial={{ opacity: 0, scale: 0.8, rotate: -2 }}
                  animate={{ opacity: 1, scale: 1, rotate: 0 }}
                  className="h-full flex flex-col items-center justify-center text-center p-12 bg-white/40 backdrop-blur-sm rounded-[3rem] border-8 border-dashed border-slate-900"
                >
                  <div className="relative mb-10">
                    <motion.div 
                      animate={{ scale: [1, 1.1, 1], rotate: [0, 5, -5, 0] }}
                      transition={{ repeat: Infinity, duration: 3 }}
                      className="bg-white p-10 rounded-[2.5rem] border-4 border-slate-900 shadow-[10px_10px_0px_0px_rgba(15,23,42,1)] relative"
                    >
                      <LayoutDashboard className="w-20 h-20 text-blue-500" />
                    </motion.div>
                  </div>
                  <h3 className="text-3xl font-black text-slate-900 mb-6">{t.welcomeTitle}</h3>
                  <p className="text-slate-600 max-w-sm leading-relaxed font-bold text-lg">
                    {t.welcomeDesc}
                  </p>
                </motion.div>
              ) : (
                <motion.div
                  key="result"
                  initial={{ opacity: 0, y: 50, rotate: 2 }}
                  animate={{ opacity: 1, y: 0, rotate: 0 }}
                  className="cartoon-panel overflow-hidden"
                >
                  <div className="bg-slate-900 px-10 py-6 flex items-center justify-between">
                    <div className="flex items-center gap-4">
                      <div className="bg-emerald-400 p-2 rounded-xl border-2 border-white">
                        <CheckCircle2 className="w-6 h-6 text-slate-900" />
                      </div>
                      <span className="font-black text-xl text-white tracking-wider">{t.resultTitle}</span>
                    </div>
                    <div className="flex items-center gap-3">
                      <button 
                        onClick={resetToHome}
                        className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition-all flex items-center gap-2 border border-white/20"
                        title={t.home}
                      >
                        <LayoutDashboard className="w-5 h-5" />
                        <span className="text-xs font-bold hidden sm:inline">{t.home}</span>
                      </button>
                      <button 
                        onClick={() => window.print()}
                        className="p-2 bg-white/10 hover:bg-white/20 rounded-lg text-white transition-all flex items-center gap-2"
                        title="طباعة"
                      >
                        <Printer className="w-5 h-5" />
                        <span className="text-xs font-bold hidden sm:inline">طباعة / حفظ</span>
                      </button>
                      <span className="text-xs font-black text-slate-400 uppercase tracking-widest bg-white/10 px-3 py-1 rounded-full">{t.subject}: {subject}</span>
                    </div>
                  </div>

                    <div className="p-6">
                      {result?.startsWith('ERROR: ') ? (
                        <div className="bg-red-50 border-4 border-red-500 p-6 rounded-2xl text-red-700 font-black text-center">
                          <p>{result.replace('ERROR: ', '')}</p>
                        </div>
                      ) : (
                        <>
                          {generatedImage && (
                            <motion.div 
                              initial={{ opacity: 0, scale: 0.95 }}
                              animate={{ opacity: 1, scale: 1 }}
                              className="mb-8 rounded-xl overflow-hidden border border-slate-200 shadow-sm"
                            >
                              <img 
                                src={generatedImage} 
                                alt="Educational Illustration" 
                                className="w-full h-auto object-cover"
                                referrerPolicy="no-referrer"
                              />
                              <div className="bg-slate-900/80 backdrop-blur-sm p-3 flex items-center gap-2">
                                <ImageIcon className="w-4 h-4 text-white" />
                                <span className="text-xs text-white font-medium">رسم توضيحي مولد بالذكاء الاصطناعي للموضوع</span>
                              </div>
                            </motion.div>
                          )}

                          <div className="prose prose-slate max-w-none prose-headings:font-bold prose-headings:text-slate-800 prose-p:leading-relaxed prose-table:border prose-table:rounded-lg overflow-x-auto">
                            {activeTask === 'exam' && result ? (
                              <Quiz 
                                data={JSON.parse(result)} 
                                lang={lang} 
                                onRestart={() => setResult(null)} 
                              />
                            ) : result === 'REVIEWS_UI' ? (
                              <div className="space-y-10">
                                <div className="bg-gradient-to-br from-yellow-50 to-orange-50 p-8 rounded-[2.5rem] border-4 border-yellow-400 shadow-[8px_8px_0px_0px_rgba(250,204,21,1)]">
                                  <h3 className="text-2xl font-black text-slate-900 mb-6 flex items-center gap-3">
                                    <Star className="w-8 h-8 text-yellow-500 fill-yellow-500" />
                                    {t.feedbackTitle}
                                  </h3>
                                  <p className="text-slate-700 font-bold mb-8">{t.feedbackDesc}</p>
                                  
                                  <form onSubmit={handleAddReview} className="space-y-6">
                                    <div className="flex items-center gap-3 justify-center mb-4">
                                      {[1, 2, 3, 4, 5].map((star) => (
                                        <button
                                          key={star}
                                          type="button"
                                          onClick={() => setUserRating(star)}
                                          className="transition-transform hover:scale-125 focus:outline-none"
                                        >
                                          <Star 
                                            className={`w-10 h-10 ${userRating >= star ? 'text-yellow-500 fill-yellow-500' : 'text-slate-300'}`} 
                                          />
                                        </button>
                                      ))}
                                    </div>
                                    
                                    <textarea
                                      value={userFeedback}
                                      onChange={(e) => setUserFeedback(e.target.value)}
                                      placeholder={t.feedbackPlaceholder}
                                      className="w-full p-6 bg-white border-4 border-slate-900 rounded-2xl font-bold text-slate-800 focus:ring-4 focus:ring-yellow-400 outline-none transition-all min-h-[150px]"
                                    />
                                    
                                    <button
                                      type="submit"
                                      className="w-full py-4 bg-yellow-400 hover:bg-yellow-500 text-slate-900 rounded-2xl font-black text-xl border-4 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all"
                                    >
                                      {t.submitFeedback}
                                    </button>
                                    
                                    <AnimatePresence>
                                      {showFeedbackSuccess && (
                                        <motion.div
                                          initial={{ opacity: 0, y: 10 }}
                                          animate={{ opacity: 1, y: 0 }}
                                          exit={{ opacity: 0 }}
                                          className="text-emerald-600 font-black text-center"
                                        >
                                          {t.feedbackSuccess} 🎉
                                        </motion.div>
                                      )}
                                    </AnimatePresence>
                                  </form>
                                </div>

                                <div className="space-y-6">
                                  <h4 className="text-xl font-black text-slate-900 flex items-center gap-3">
                                    <MessageCircle className="w-6 h-6 text-blue-500" />
                                    {lang === 'ar' ? 'آراء المستخدمين' : 'User Reviews'}
                                  </h4>
                                  
                                  <div className="grid grid-cols-1 gap-6">
                                    {reviews.map((review) => (
                                      <motion.div
                                        key={review.id}
                                        initial={{ opacity: 0, x: -20 }}
                                        animate={{ opacity: 1, x: 0 }}
                                        className="bg-white p-6 rounded-2xl border-4 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)]"
                                      >
                                        <div className="flex items-center justify-between mb-4">
                                          <div className="flex items-center gap-3">
                                            <div className="w-10 h-10 bg-blue-100 rounded-full flex items-center justify-center text-blue-600 font-black">
                                              {review.name[0]}
                                            </div>
                                            <div>
                                              <h5 className="font-black text-slate-900">{review.name}</h5>
                                              <span className="text-xs text-slate-500 font-bold">{review.date}</span>
                                            </div>
                                          </div>
                                          <div className="flex items-center gap-1">
                                            {[...Array(5)].map((_, i) => (
                                              <Star 
                                                key={i} 
                                                className={`w-4 h-4 ${i < review.rating ? 'text-yellow-500 fill-yellow-500' : 'text-slate-200'}`} 
                                              />
                                            ))}
                                          </div>
                                        </div>
                                        <p className="text-slate-700 font-bold leading-relaxed">
                                          {review.comment}
                                        </p>
                                      </motion.div>
                                    ))}
                                  </div>
                                </div>
                              </div>
                            ) : result ? (
                              <div className="space-y-6">
                                <div className="markdown-body">
                                  <ReactMarkdown>{result}</ReactMarkdown>
                                </div>

                                {generatedVideo && (
                                  <div className="mt-8 overflow-hidden rounded-3xl border-8 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] bg-slate-900">
                                    <video 
                                      src={generatedVideo} 
                                      controls 
                                      autoPlay
                                      className="w-full h-auto aspect-video"
                                    />
                                    <div className="p-4 bg-red-500 border-t-4 border-slate-900 flex items-center justify-between">
                                      <span className="text-white font-black text-sm uppercase flex items-center gap-2">
                                        <Video className="w-4 h-4" />
                                        {t.videoTask}
                                      </span>
                                      <a 
                                        href={generatedVideo} 
                                        download={`educational-video-${subject}.mp4`}
                                        className="bg-white text-slate-900 px-4 py-1.5 rounded-full text-xs font-black border-2 border-slate-900 hover:bg-yellow-400 transition-all"
                                      >
                                        تحميل الفيديو 📥
                                      </a>
                                    </div>
                                  </div>
                                )}
                                
                                {/* Premium Subscription Section */}
                                <div className="mt-12 p-8 bg-gradient-to-br from-slate-900 to-slate-800 rounded-[2.5rem] border-4 border-slate-900 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] text-center relative overflow-hidden group">
                                  <div className="absolute top-0 right-0 p-4 opacity-10 group-hover:opacity-20 transition-opacity">
                                    <Crown className="w-24 h-24 text-yellow-400 rotate-12" />
                                  </div>
                                  
                                  <div className="relative z-10">
                                    <div className="inline-flex items-center gap-2 bg-yellow-400 text-slate-900 px-4 py-1 rounded-full text-xs font-black mb-4 border-2 border-slate-900 uppercase tracking-widest">
                                      <Crown className="w-3 h-3" />
                                      Premium Access
                                    </div>
                                    
                                    <h3 className="text-3xl font-black text-white mb-4">
                                      {lang === 'ar' ? 'اشترك في النسخة البريميوم! 💎' : 'Subscribe to Premium! 💎'}
                                    </h3>
                                    
                                    <p className="text-slate-300 font-bold mb-8 max-w-md mx-auto leading-relaxed">
                                      {lang === 'ar' 
                                        ? 'احصل على وصول غير محدود لجميع الميزات المتقدمة، بما في ذلك توليد الفيديوهات اللانهائي، وتحليل الملفات الكبيرة، ودعم فني خاص.' 
                                        : 'Get unlimited access to all advanced features, including infinite video generation, large file analysis, and priority support.'}
                                    </p>
                                    
                                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mb-8 text-left max-w-lg mx-auto">
                                      {[
                                        { ar: 'توليد فيديوهات غير محدود', en: 'Unlimited Video Generation' },
                                        { ar: 'تحليل ملفات PDF ضخمة', en: 'Large PDF File Analysis' },
                                        { ar: 'بدون إعلانات أو قيود', en: 'No Ads or Restrictions' },
                                        { ar: 'دعم فني VIP', en: 'VIP Technical Support' }
                                      ].map((feature, idx) => (
                                        <div key={idx} className="flex items-center gap-3 bg-white/5 p-3 rounded-xl border border-white/10">
                                          <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                                          <span className="text-white font-bold text-sm">{lang === 'ar' ? feature.ar : feature.en}</span>
                                        </div>
                                      ))}
                                    </div>
                                    
                                    <button 
                                      onClick={() => window.open(getWhatsAppLink(), '_blank')}
                                      className="w-full sm:w-auto px-12 py-5 bg-yellow-400 hover:bg-yellow-300 text-slate-900 rounded-2xl font-black text-xl border-4 border-white shadow-[0px_6px_0px_0px_rgba(255,255,255,0.3)] hover:translate-y-[-2px] active:translate-y-[2px] active:shadow-none transition-all flex items-center justify-center gap-3 mx-auto"
                                    >
                                      <MessageCircle className="w-6 h-6" />
                                      <span>{lang === 'ar' ? 'اشترك الآن عبر واتساب' : 'Subscribe Now via WhatsApp'}</span>
                                    </button>
                                    
                                    <p className="mt-6 text-slate-500 text-xs font-bold">
                                      {lang === 'ar' ? '* تطبق الشروط والأحكام. الاشتراك شهري.' : '* Terms and conditions apply. Monthly subscription.'}
                                    </p>
                                  </div>
                                </div>
                                
                                {activeTask === 'summary' && (
                                  <button
                                    onClick={handleListen}
                                    disabled={ttsLoading}
                                    className="w-full flex items-center justify-center gap-3 py-4 bg-blue-50 hover:bg-blue-100 text-blue-700 rounded-2xl border-4 border-blue-500 font-black transition-all disabled:opacity-50 shadow-[4px_4px_0px_0px_rgba(59,130,246,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px]"
                                  >
                                    {ttsLoading ? (
                                      <Loader2 className="w-6 h-6 animate-spin" />
                                    ) : (
                                      <Volume2 className="w-6 h-6" />
                                    )}
                                    <span>{t.listenButton}</span>
                                  </button>
                                )}
                              </div>
                            ) : (
                              <div className="space-y-4">
                                <div className="h-4 bg-slate-100 rounded w-3/4 animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-full animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-5/6 animate-pulse"></div>
                                <div className="h-4 bg-slate-100 rounded w-2/3 animate-pulse"></div>
                              </div>
                            )}
                          </div>
                        </>
                      )}
                    </div>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </main>

      {/* Footer */}
      <footer className="max-w-6xl mx-auto px-4 py-12 border-t border-slate-200">
        <div className="flex flex-col md:flex-row items-center justify-between gap-6 text-slate-500 text-sm">
          <p>© 2026 مساعد المعلم الذكي - مدعوم بتقنيات Google Gemini</p>
          <div className="flex items-center gap-6">
            <a href="#" className="hover:text-blue-600 transition-colors">عن المنصة</a>
            <a href="#" className="hover:text-blue-600 transition-colors">دليل الاستخدام</a>
            <a href="#" className="hover:text-blue-600 transition-colors">الدعم الفني</a>
          </div>
        </div>
      </footer>

      {/* Feedback Modal/Section */}
      <section className="max-w-6xl mx-auto px-4 pb-20">
        <div className="bg-white/60 backdrop-blur-md rounded-[2.5rem] p-8 border border-white shadow-xl flex flex-col md:flex-row items-center justify-between gap-8">
          <div className="flex-1">
            <h3 className="text-2xl font-black text-slate-800 mb-2 flex items-center gap-2">
              {t.feedbackTitle}
            </h3>
            <p className="text-slate-600 font-medium">
              {t.feedbackDesc}
            </p>
          </div>
          
          <div className="flex-1 w-full space-y-4">
            <div className={`flex items-center justify-center ${lang === 'ar' ? 'md:justify-end' : 'md:justify-start'} gap-2`}>
              {[1, 2, 3, 4, 5].map((star) => (
                <button
                  key={star}
                  onClick={() => setUserRating(star)}
                  className={`transition-all ${userRating >= star ? 'text-amber-500 scale-125' : 'text-slate-300 hover:text-amber-300'}`}
                >
                  <Sparkles className={`w-8 h-8 ${userRating >= star ? 'fill-amber-500' : ''}`} />
                </button>
              ))}
            </div>
            <textarea
              value={userFeedback}
              onChange={(e) => setUserFeedback(e.target.value)}
              placeholder={t.feedbackPlaceholder}
              className="w-full p-4 bg-white/50 border border-slate-200 rounded-2xl focus:ring-2 focus:ring-blue-500 outline-none text-sm h-24 resize-none"
            />
            <button
              onClick={() => {
                setShowFeedbackSuccess(true);
                setTimeout(() => setShowFeedbackSuccess(false), 3000);
                setUserRating(0);
                setUserFeedback('');
              }}
              className="w-full py-3 bg-slate-900 text-white rounded-xl font-bold hover:bg-slate-800 transition-all flex items-center justify-center gap-2"
            >
              {showFeedbackSuccess ? (
                <>
                  <CheckCircle2 className="w-5 h-5 text-emerald-400" />
                  <span>{t.feedbackSuccess}</span>
                </>
              ) : (
                <span>{t.submitFeedback}</span>
              )}
            </button>
          </div>
        </div>
      </section>

      {/* Premium Modal */}
      <AnimatePresence>
        {showPremiumModal && (
          <div className="fixed inset-0 z-[100] flex items-center justify-center p-4">
            <motion.div
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowPremiumModal(false)}
              className="absolute inset-0 bg-slate-900/60 backdrop-blur-sm"
            />
            <motion.div
              initial={{ scale: 0.9, opacity: 0, y: 20 }}
              animate={{ scale: 1, opacity: 1, y: 0 }}
              exit={{ scale: 0.9, opacity: 0, y: 20 }}
              className="relative w-full max-w-md bg-white border-4 border-slate-900 rounded-[32px] p-8 shadow-[8px_8px_0px_0px_rgba(15,23,42,1)] overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-amber-100 rounded-full -mr-16 -mt-16 z-0" />
              <div className="absolute bottom-0 left-0 w-24 h-24 bg-blue-50 rounded-full -ml-12 -mb-12 z-0" />
              
              <div className="relative z-10 text-center space-y-6">
                <div className="inline-flex p-4 bg-amber-400 rounded-2xl border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
                  <Crown className="w-10 h-10 text-slate-900" />
                </div>
                
                <div className="space-y-2">
                  <h2 className="text-3xl font-black text-slate-900">{t.premiumTitle}</h2>
                  <p className="text-slate-600 font-bold leading-relaxed">
                    {t.premiumDesc}
                  </p>
                </div>

                <div className="bg-slate-50 p-4 rounded-2xl border-2 border-dashed border-slate-300">
                  <p className="text-xs font-black text-slate-400 uppercase tracking-widest mb-2">{t.paymentMethods}</p>
                  <div className="flex flex-wrap justify-center gap-2">
                    <span className="px-3 py-1 bg-white border-2 border-slate-900 rounded-lg text-xs font-bold">Vodafone Cash</span>
                    <span className="px-3 py-1 bg-white border-2 border-slate-900 rounded-lg text-xs font-bold">Visa</span>
                    <span className="px-3 py-1 bg-white border-2 border-slate-900 rounded-lg text-xs font-bold">InstaPay</span>
                  </div>
                </div>

                <a
                  href={getWhatsAppLink()}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-4 bg-emerald-500 hover:bg-emerald-600 text-white rounded-2xl font-black text-xl border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[2px] active:translate-y-[2px] transition-all flex items-center justify-center gap-3"
                >
                  <MessageCircle className="w-6 h-6" />
                  <span>{t.subscribeWhatsApp}</span>
                </a>

                <button
                  onClick={() => setShowPremiumModal(false)}
                  className="text-sm font-bold text-slate-400 hover:text-slate-600 transition-colors"
                >
                  إغلاق
                </button>
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
