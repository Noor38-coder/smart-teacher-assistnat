import React, { useState } from 'react';
import { motion, AnimatePresence } from 'motion/react';
import { CheckCircle2, XCircle, ArrowRight, RotateCcw, Trophy, Info } from 'lucide-react';
import { Language, translations } from '../constants/translations';

interface QuizQuestion {
  question: string;
  options: string[];
  correctAnswer: number;
  analysis: string;
}

interface QuizProps {
  data: QuizQuestion[];
  lang: Language;
  onRestart: () => void;
}

export default function Quiz({ data, lang, onRestart }: QuizProps) {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedOption, setSelectedOption] = useState<number | null>(null);
  const [showAnalysis, setShowAnalysis] = useState(false);
  const [score, setScore] = useState(0);
  const [isFinished, setIsFinished] = useState(false);

  const t = translations[lang];
  const currentQuestion = data[currentIndex];

  const handleOptionSelect = (index: number) => {
    if (selectedOption !== null) return;
    setSelectedOption(index);
    if (index === currentQuestion.correctAnswer) {
      setScore(score + 1);
    }
    setShowAnalysis(true);
  };

  const handleNext = () => {
    if (currentIndex < data.length - 1) {
      setCurrentIndex(currentIndex + 1);
      setSelectedOption(null);
      setShowAnalysis(false);
    } else {
      setIsFinished(true);
    }
  };

  if (isFinished) {
    return (
      <motion.div 
        initial={{ opacity: 0, scale: 0.9 }}
        animate={{ opacity: 1, scale: 1 }}
        className="flex flex-col items-center justify-center p-8 text-center space-y-6"
      >
        <div className="bg-yellow-400 p-6 rounded-full border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)]">
          <Trophy className="w-16 h-16 text-slate-900" />
        </div>
        <h3 className="text-3xl font-black text-slate-900">{t.quizScore}</h3>
        <div className="text-6xl font-black text-blue-600">
          {score} / {data.length}
        </div>
        <p className="text-slate-600 font-bold text-lg">
          {score === data.length ? "ممتاز! أنت عبقري! 🌟" : "أداء جيد، استمر في المحاولة! 💪"}
        </p>
        <button
          onClick={onRestart}
          className="flex items-center gap-2 px-8 py-4 bg-slate-900 text-white rounded-2xl font-black hover:bg-slate-800 transition-all shadow-[4px_4px_0px_0px_rgba(51,65,85,1)]"
        >
          <RotateCcw className="w-5 h-5" />
          {t.quizRestart}
        </button>
      </motion.div>
    );
  }

  return (
    <div className="p-6 space-y-8">
      {/* Progress Bar */}
      <div className="w-full bg-slate-100 h-4 rounded-full border-2 border-slate-900 overflow-hidden">
        <motion.div 
          initial={{ width: 0 }}
          animate={{ width: `${((currentIndex + 1) / data.length) * 100}%` }}
          className="h-full bg-emerald-400"
        />
      </div>

      <div className="space-y-4">
        <span className="text-xs font-black text-slate-400 uppercase tracking-widest">
          Question {currentIndex + 1} of {data.length}
        </span>
        <h3 className="text-2xl font-black text-slate-900 leading-tight">
          {currentQuestion.question}
        </h3>
      </div>

      <div className="grid grid-cols-1 gap-4">
        {currentQuestion.options.map((option, index) => {
          const isCorrect = index === currentQuestion.correctAnswer;
          const isSelected = index === selectedOption;
          
          let bgColor = "bg-white";
          let borderColor = "border-slate-900";
          
          if (selectedOption !== null) {
            if (isCorrect) {
              bgColor = "bg-emerald-100";
              borderColor = "border-emerald-500";
            } else if (isSelected) {
              bgColor = "bg-red-100";
              borderColor = "border-red-500";
            } else {
              bgColor = "bg-slate-50 opacity-50";
            }
          }

          return (
            <button
              key={index}
              onClick={() => handleOptionSelect(index)}
              disabled={selectedOption !== null}
              className={`flex items-center justify-between p-5 rounded-2xl border-4 ${borderColor} ${bgColor} transition-all font-bold text-lg text-right shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] hover:translate-y-[-2px] active:translate-y-[2px] active:shadow-none`}
            >
              <span>{option}</span>
              {selectedOption !== null && isCorrect && <CheckCircle2 className="w-6 h-6 text-emerald-500" />}
              {selectedOption !== null && isSelected && !isCorrect && <XCircle className="w-6 h-6 text-red-500" />}
            </button>
          );
        })}
      </div>

      <AnimatePresence>
        {showAnalysis && (
          <motion.div
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            className={`p-6 rounded-2xl border-4 border-slate-900 shadow-[4px_4px_0px_0px_rgba(15,23,42,1)] ${
              selectedOption === currentQuestion.correctAnswer ? 'bg-emerald-50' : 'bg-red-50'
            }`}
          >
            <div className="flex items-start gap-3">
              <Info className="w-6 h-6 text-slate-900 mt-1 shrink-0" />
              <div className="space-y-2">
                <h4 className="font-black text-slate-900">{t.quizAnalysis}</h4>
                <p className="text-slate-700 font-medium leading-relaxed">
                  {currentQuestion.analysis}
                </p>
              </div>
            </div>
            
            <div className="mt-6 flex justify-end">
              <button
                onClick={handleNext}
                className="flex items-center gap-2 px-6 py-3 bg-blue-500 text-white rounded-xl font-black hover:bg-blue-600 transition-all shadow-[3px_3px_0px_0px_rgba(15,23,42,1)]"
              >
                <span>{currentIndex === data.length - 1 ? t.quizFinish : t.quizNext}</span>
                <ArrowRight className={`w-5 h-5 ${lang === 'ar' ? 'rotate-180' : ''}`} />
              </button>
            </div>
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
}
