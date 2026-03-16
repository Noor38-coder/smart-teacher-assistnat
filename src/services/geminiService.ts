import { GoogleGenAI, Type } from "@google/genai";

const ai = new GoogleGenAI({ apiKey: process.env.GEMINI_API_KEY || "" });

export type TaskType = 'summary' | 'practice' | 'exam' | 'planner';

export interface GeneratedContent {
  summary?: string;
  videoScript?: string;
  practiceQuestions?: any[];
  examQuestions?: any[];
  answerKey?: string;
  images?: string[];
}

export const generateEducationalContent = async (
  content: string,
  task: TaskType,
  subject: string,
  url?: string,
  audioBase64?: string,
  lang: string = 'ar'
): Promise<string> => {
  const model = task === 'exam' ? "gemini-3.1-pro-preview" : "gemini-3.1-pro-preview";
  
  const langNames = {
    ar: 'Arabic',
    en: 'English',
    de: 'German',
    fr: 'French'
  };

  const targetLang = langNames[lang as keyof typeof langNames] || 'Arabic';
  const languageInstruction = `Generate the content entirely in ${targetLang}.`;

  let prompt = "";
  if (task === 'summary') {
    prompt = `أنت مساعد معلم خبير في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بتلخيص المحتوى التالي بأسلوب "الخرائط الذهنية النصية" والفقرات المركزة. 
    اجعل التلخيص شاملاً لكل الأفكار الرئيسية والفرعية، واستخدم الرموز التعبيرية (Emojis) لجعل المحتوى ممتعاً.
    ثم اقترح سكريبت فيديو تعليمي قصير يشرح أهم نقطة.
    المحتوى: ${content}`;
  } else if (task === 'practice') {
    prompt = `أنت مساعد معلم خبير في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بتحويل هذا الدرس إلى "خريطة ذهنية" (Mind Map) مفصلة جداً ومنظمة هرمياً.
    استخدم تنسيق Markdown مع العناوين (H1, H2, H3) والقوائم النقطية لتمثيل الروابط بين الأفكار.
    يجب أن تكون الخريطة الذهنية سهلة الحفظ والطباعة، وتغطي كافة تفاصيل الدرس.
    أضف في النهاية نصائح ذهبية لحفظ هذه المعلومات بسرعة.
    المحتوى: ${content}`;
  } else if (task === 'exam') {
    prompt = `أنت مساعد معلم خبير في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بإنشاء اختبار تفاعلي مكون من 10 أسئلة اختيار من متعدد (MCQ).
    يجب أن يكون الرد بتنسيق JSON فقط كقائمة من الكائنات (Array of Objects).
    كل كائن يجب أن يحتوي على:
    - question: نص السؤال.
    - options: مصفوفة من 4 اختيارات.
    - correctAnswer: الفهرس (index) للإجابة الصحيحة (0-3).
    - analysis: شرح مفصل لسبب صحة هذه الإجابة ولماذا الخيارات الأخرى خاطئة.
    
    المحتوى: ${content}`;
  } else if (task === 'planner') {
    prompt = `أنت مستشار تعليمي وخبير في تنظيم الوقت لمادة ${subject}. ${languageInstruction} 
    المهمة: بناءً على المحتوى التعليمي المقدم، قم بإنشاء خطة دراسية يومية منظمة للطالب أو المعلم.
    يجب أن تتضمن الخطة:
    1. جدول زمني مقترح (ساعات الدراسة، فترات الراحة).
    2. تحديد "المهارة الجوهرية" التي يجب التركيز عليها في هذا الدرس تحديداً (هل هي الحفظ، أم الفهم العميق، أم حل تدريبات مكثفة؟) مع شرح السبب.
    3. نصائح عملية لتنظيم اليوم الدراسي لزيادة الإنتاجية.
    4. أسلوب المذاكرة الأمثل لهذا النوع من المحتوى (مثلاً: التكرار المتباعد، تقنية فينمان، إلخ).
    
    استخدم تنسيق Markdown جذاب مع الرموز التعبيرية.
    المحتوى: ${content}`;
  }

  if (url) {
    prompt += `\nبالإضافة إلى المعلومات من هذا الرابط: ${url}`;
  }

  if (audioBase64) {
    prompt += `\nلقد قمت أيضاً بإرفاق تسجيل صوتي، يرجى استخدامه كمصدر إضافي أو أساسي للمعلومات وتضمينه في المخرجات.`;
  }

  if (task !== 'exam') {
    prompt += `\n\nإلزامي في نهاية الرد (تحت عنوان "تقييم المساعد الذكي"):
    1. تقييم المحتوى التعليمي من 5 نجوم.
    2. رأي المساعد الشخصي في كيفية تقديم هذا الدرس للطلاب بفعالية.
    3. اقتراحات لإضافات أو أنشطة صفية مبتكرة.`;
  }

  const parts: any[] = [{ text: prompt }];
  
  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: "audio/webm",
        data: audioBase64
      }
    });
  }

  const response = await ai.models.generateContent({
    model,
    contents: [{ parts }],
    config: {
      tools: url ? [{ urlContext: {} }] : undefined,
      responseMimeType: task === 'exam' ? "application/json" : "text/plain"
    }
  });

  return response.text || "";
};

export const generateSubjectImage = async (subject: string, topic: string): Promise<string> => {
  const model = "gemini-2.5-flash-image";
  const prompt = `A high-quality educational illustration for ${subject} about ${topic}. Professional, clear, and visually engaging for students.`;
  
  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: prompt }] }],
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return "";
};
