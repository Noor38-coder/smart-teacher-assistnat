/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState } from 'react';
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
  Calendar
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import ReactMarkdown from 'react-markdown';
import { generateEducationalContent, generateSubjectImage, TaskType } from './services/geminiService';
import * as pdfjsLib from 'pdfjs-dist';
import Quiz from './components/Quiz';

import { translations, Language } from './constants/translations';

// Set up PDF.js worker
pdfjsLib.GlobalWorkerOptions.workerSrc = `//cdnjs.cloudflare.com/ajax/libs/pdf.js/${pdfjsLib.version}/pdf.worker.min.mjs`;

export default function App() {
  const [inputContent, setInputContent] = useState('');
  const [urlInput, setUrlInput] = useState('');
  const [subject, setSubject] = useState('عام');
  const [activeTask, setActiveTask] = useState<TaskType>('summary');
  const [loading, setLoading] = useState(false);
  const [result, setResult] = useState<string | null>(null);
  const [generatedImage, setGeneratedImage] = useState<string | null>(null);
  const [fileName, setFileName] = useState<string | null>(null);
  const [userRating, setUserRating] = useState<number>(0);
  const [userFeedback, setUserFeedback] = useState('');
  const [showFeedbackSuccess, setShowFeedbackSuccess] = useState(false);
  const [audioBase64, setAudioBase64] = useState<string | null>(null);
  const [lang, setLang] = useState<Language>('ar');

  const t = translations[lang];

  const performGeneration = async (overrideContent?: string, overrideAudio?: string, taskOverride?: TaskType) => {
    const contentToUse = overrideContent !== undefined ? overrideContent : inputContent;
    const audioToUse = overrideAudio !== undefined ? overrideAudio : audioBase64;
    const taskToUse = taskOverride || activeTask;

    if (!contentToUse.trim() && !urlInput.trim() && !audioToUse) return;
    
    setLoading(true);
    setResult(null);
    setGeneratedImage(null);
    
    try {
      const content = await generateEducationalContent(
        contentToUse, 
        taskToUse, 
        subject, 
        urlInput, 
        audioToUse || undefined, 
        lang
      );
      setResult(content);
      
      // Generate a relevant image based on the subject and content snippet
      const topicSnippet = contentToUse.slice(0, 50) || urlInput.slice(0, 50);
      const imageUrl = await generateSubjectImage(subject, topicSnippet);
      setGeneratedImage(imageUrl);
    } catch (error) {
      console.error("Generation failed:", error);
      setResult(lang === 'ar' 
        ? "عذراً، حدث خطأ أثناء معالجة الطلب. يرجى التأكد من صحة الرابط أو المحتوى."
        : "Sorry, an error occurred while processing the request. Please check the link or content.");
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
        performGeneration(undefined, base64);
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
    if (file && file.type === 'application/pdf') {
      setLoading(true);
      setFileName(file.name);
      try {
        const text = await extractTextFromPDF(file);
        setInputContent(text);
        performGeneration(text);
      } catch (error) {
        console.error("PDF extraction failed:", error);
        alert(lang === 'ar' 
          ? "فشل استخراج النص من ملف PDF. يرجى التأكد من أن الملف غير محمي بكلمة مرور."
          : "Failed to extract text from PDF. Please ensure the file is not password protected.");
      } finally {
        setLoading(false);
      }
    }
  };

  const tasks = [
    { id: 'summary', label: t.summaryTask, icon: Video, color: 'bg-blue-500' },
    { id: 'practice', label: t.practiceTask, icon: ClipboardList, color: 'bg-emerald-500' },
    { id: 'exam', label: t.examTask, icon: GraduationCap, color: 'bg-purple-500' },
    { id: 'planner', label: t.plannerTask, icon: Calendar, color: 'bg-amber-500' },
  ];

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
          
          <div className="flex items-center gap-4">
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
          <div className="lg:col-span-5 space-y-10">
            <section className="cartoon-panel p-8 relative overflow-hidden">
              <div className="absolute top-0 left-0 w-full h-2 bg-gradient-to-r from-yellow-400 via-emerald-400 to-blue-400"></div>
              
              <div className="flex items-center justify-between mb-8">
                <div className="flex items-center gap-4">
                  <div className="bg-blue-400 p-3 rounded-2xl border-4 border-slate-900 shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]">
                    <PenTool className="w-6 h-6 text-slate-900" />
                  </div>
                  <h2 className="font-black text-2xl text-slate-900">{t.ideaBox}</h2>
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
                      accept=".pdf"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                  {fileName && (
                    <button 
                      onClick={() => { setFileName(null); setInputContent(''); }}
                      className="p-2.5 text-slate-400 hover:text-red-500 hover:bg-red-50 rounded-xl transition-all"
                    >
                      <X className="w-4 h-4" />
                    </button>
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

                <textarea
                  value={inputContent}
                  onChange={(e) => setInputContent(e.target.value)}
                  placeholder={t.textPlaceholder}
                  className="w-full h-48 p-4 bg-white border-4 border-slate-900 rounded-2xl focus:ring-4 focus:ring-yellow-400 outline-none transition-all resize-none text-slate-700 leading-relaxed font-bold"
                />
              </div>
              
              <div className="mt-8 space-y-4">
                <p className="text-sm font-black text-slate-500 px-1">{t.chooseAdventure}</p>
                <div className="grid grid-cols-1 gap-3">
                  {tasks.map((task) => (
                    <button
                      key={task.id}
                      onClick={() => {
                        setActiveTask(task.id as TaskType);
                        if (inputContent.trim() || urlInput.trim() || audioBase64) {
                          performGeneration(undefined, undefined, task.id as TaskType);
                        }
                      }}
                      className={`cartoon-button flex items-center gap-4 p-4 rounded-2xl transition-all ${lang === 'ar' ? 'text-right' : 'text-left'} ${
                        activeTask === task.id 
                        ? 'bg-yellow-400 text-slate-900 border-slate-900' 
                        : 'bg-white text-slate-600 border-slate-900'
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
                disabled={loading || (!inputContent.trim() && !urlInput.trim() && !audioBase64)}
                className="w-full mt-10 py-6 bg-blue-500 hover:bg-blue-600 disabled:bg-slate-300 text-white rounded-[2rem] font-black text-2xl border-4 border-slate-900 shadow-[6px_6px_0px_0px_rgba(15,23,42,1)] active:shadow-none active:translate-x-[3px] active:translate-y-[3px] transition-all flex items-center justify-center gap-4 group"
              >
                {loading ? (
                  <Loader2 className="w-8 h-8 animate-spin" />
                ) : (
                  <>
                    <span>{t.launch}</span>
                    <Send className={`w-6 h-6 transition-transform ${lang === 'ar' ? 'group-hover:translate-x-[-8px]' : 'group-hover:translate-x-[8px]'}`} />
                  </>
                )}
              </button>
            </section>
          </div>

          {/* Output Section */}
          <div className="lg:col-span-7">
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
                      ) : result ? (
                        <div className="markdown-body">
                          <ReactMarkdown>{result}</ReactMarkdown>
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
    </div>
  );
}
