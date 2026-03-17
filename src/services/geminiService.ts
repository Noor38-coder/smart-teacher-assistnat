import { GoogleGenAI, Type, ThinkingLevel, Modality } from "@google/genai";

const getAI = () => {
  const apiKey = (window as any).process?.env?.API_KEY || process.env.API_KEY || process.env.GEMINI_API_KEY || "";
  return new GoogleGenAI({ apiKey });
};

export type TaskType = 'summary' | 'practice' | 'exam' | 'planner' | 'video' | 'custom' | 'reviews' | 'solver';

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
  lang: string = 'ar',
  role: 'teacher' | 'student' = 'teacher',
  imageBase64?: string
): Promise<string> => {
  const model = "gemini-flash-latest";
  
  const langNames = {
    ar: 'Arabic',
    en: 'English',
    de: 'German',
    fr: 'French'
  };

  const targetLang = langNames[lang as keyof typeof langNames] || 'Arabic';
  const languageInstruction = `IMPORTANT: Generate the content entirely and strictly in ${targetLang}. Do not use any other language unless it's a specific technical term.`;
  const roleInstruction = role === 'teacher' 
    ? "أنت مساعد معلم خبير، قم بصياغة المحتوى بأسلوب احترافي يساعد المعلم في شرح الدرس وتجهيزه."
    : "أنت رفيق دراسة ذكي، قم بصياغة المحتوى بأسلوب مبسط وشيق يساعد الطالب على الفهم والاستيعاب الذاتي.";

  let prompt = "";
  if (task === 'summary') {
    prompt = `${roleInstruction} في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بتحليل المحتوى (سواء كان نصاً أو ملفاً صوتياً) وتلخيصه بأسلوب "الخرائط الذهنية النصية" والفقرات المركزة. 
    استخرج أهم النقاط الجوهرية والدروس المستفادة بدقة عالية.
    اجعل التلخيص شاملاً لكل الأفكار الرئيسية والفرعية، واستخدم الرموز التعبيرية (Emojis) لجعل المحتوى ممتعاً.`;
  } else if (task === 'practice') {
    prompt = `${roleInstruction} في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بتحويل هذا الدرس إلى "خريطة ذهنية" (Mind Map) احترافية، منظمة جداً، وجذابة بصرياً.
    يجب أن تتبع الهيكل التالي:
    1. العنوان الرئيسي (H1): موضوع الدرس الأساسي.
    2. الفروع الرئيسية (H2): الأفكار الكبرى (Main Branches).
    3. الفروع الفرعية (H3): التفاصيل والنقاط الدقيقة (Sub-branches).
    4. استخدم القوائم النقطية والرموز التعبيرية (Emojis) لتمثيل الروابط بين الأفكار بشكل بصري ممتع.
    5. اجعل المحتوى "سهل الحفظ" (Easy to Memorize) من خلال ربط المعلومات بكلمات مفتاحية قوية.
    6. أضف قسماً خاصاً بعنوان "رموز بصرية مقترحة" (Suggested Visual Icons) تقترح فيه أيقونات أو رسومات بسيطة لكل فرع لمساعدة الطالب على التذكر.
    7. في النهاية، أضف "نصائح ذهبية" لحفظ الخريطة الذهنية في أقل من 5 دقائق.
    
    استخدم تنسيق Markdown احترافي ومنظم جداً.`;
  } else if (task === 'exam') {
    prompt = `${roleInstruction} في مادة ${subject}. ${languageInstruction} 
    المهمة: قم بإنشاء اختبار تفاعلي مكون من 10 أسئلة اختيار من متعدد (MCQ).
    يجب أن يكون الرد بتنسيق JSON فقط كقائمة من الكائنات (Array of Objects).
    كل كائن يجب أن يحتوي على:
    - question: نص السؤال.
    - options: مصفوفة من 4 اختيارات.
    - correctAnswer: الفهرس (index) للإجابة الصحيحة (0-3).
    - analysis: شرح مفصل لسبب صحة هذه الإجابة ولماذا الخيارات الأخرى خاطئة.`;
  } else if (task === 'planner') {
    prompt = `أنت مستشار تعليمي وخبير في تنظيم الوقت لمادة ${subject}. ${languageInstruction} 
    ${roleInstruction}
    المهمة: بناءً على المحتوى التعليمي المقدم، قم بإنشاء خطة دراسية يومية منظمة.
    يجب أن تتضمن الخطة:
    1. جدول زمني مقترح (ساعات الدراسة، فترات الراحة).
    2. تحديد "المهارة الجوهرية" التي يجب التركيز عليها في هذا الدرس تحديداً (هل هي الحفظ، أم الفهم العميق، أم حل تدريبات مكثفة؟) مع شرح السبب.
    3. نصائح عملية لتنظيم اليوم الدراسي لزيادة الإنتاجية.
    4. أسلوب المذاكرة الأمثل لهذا النوع من المحتوى (مثلاً: التكرار المتباعد، تقنية فينمان، إلخ).
    
    استخدم تنسيق Markdown جذاب مع الرموز التعبيرية.`;
  } else if (task === 'custom') {
    prompt = `${roleInstruction} في مادة ${subject}. ${languageInstruction} 
    المهمة: نفذ الطلب التالي بدقة بناءً على المحتوى المقدم (نص، رابط، أو صوت): ${content}`;
  } else if (task === 'solver') {
    prompt = `أنت خبير في حل الأسئلة والمسائل التعليمية لمادة ${subject}. ${languageInstruction}
    المهمة: قم بحل السؤال أو المسألة التالية بخطوات تفصيلية ومنطقية: ${content}
    
    إذا كان السؤال مسألة علمية (رياضيات، فيزياء، كيمياء)، يجب أن يتضمن الحل:
    1. المعطيات: استخراج المعلومات المعطاة.
    2. القوانين: تحديد القوانين المناسبة.
    3. خطوات الحل: شرح كل خطوة حسابية.
    4. النتيجة النهائية: مع الوحدات الصحيحة.
    
    إذا كان السؤال نظرياً (تاريخ، جغرافيا، لغات، إلخ)، يجب أن يتضمن الحل:
    1. تحليل السؤال: فهم المطلوب بدقة.
    2. الإجابة النموذجية: تقديم إجابة شاملة ومنظمة.
    3. نقاط إضافية: معلومات إثرائية لتعميق الفهم.
    
    في كل الأحوال، أضف "نصيحة تعليمية" لمساعدة الطالب على التفوق.
    استخدم تنسيق Markdown جذاب مع الرموز التعبيرية.`;
  }

  if (url) {
    prompt += `\nبالإضافة إلى المعلومات من هذا الرابط: ${url}`;
  }

  if (audioBase64) {
    prompt += `\nلقد قمت أيضاً بإرفاق تسجيل صوتي، يرجى استخدامه كمصدر أساسي للمعلومات وتحليله بدقة لاستخراج أهم النقاط.`;
  }

  if (imageBase64) {
    prompt += `\nلقد قمت أيضاً بإرفاق صورة، يرجى تحليلها واستخراج المعلومات التعليمية منها بدقة.`;
  }

  if (task !== 'exam' && task !== 'custom') {
    prompt += `\n\nإلزامي في نهاية الرد (تحت عنوان "تقييم المساعد الذكي"):
    1. تقييم المحتوى التعليمي من 5 نجوم.
    2. رأي المساعد الشخصي في كيفية تقديم هذا الدرس للطلاب بفعالية.
    3. اقتراحات لإضافات أو أنشطة صفية مبتكرة.`;
  }

  const parts: any[] = [{ text: prompt }];

  if (content && task !== 'custom') {
    parts.push({ text: `المحتوى التعليمي النصي: ${content}` });
  }
  
  if (audioBase64) {
    parts.push({
      inlineData: {
        mimeType: "audio/webm",
        data: audioBase64
      }
    });
  }
  
  if (imageBase64) {
    parts.push({
      inlineData: {
        mimeType: "image/jpeg",
        data: imageBase64
      }
    });
  }

  const ai = getAI();
  const response = await ai.models.generateContent({
    model,
    contents: [{ parts }],
    config: {
      tools: url ? [{ urlContext: {} }] : undefined,
      responseMimeType: task === 'exam' ? "application/json" : "text/plain",
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW }
    }
  });

  return response.text || "";
};

export const generateSpeech = async (text: string): Promise<string> => {
  const model = "gemini-2.5-flash-preview-tts";
  const ai = getAI();
  
  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: `Read this educational summary clearly and engagingly: ${text}` }] }],
    config: {
      responseModalities: [Modality.AUDIO],
      speechConfig: {
        voiceConfig: {
          prebuiltVoiceConfig: { voiceName: 'Kore' },
        },
      },
    },
  });

  const base64Audio = response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
  return base64Audio || "";
};

export const generateSubjectImage = async (subject: string, topic: string, lang: string = 'ar', isMindMap: boolean = false): Promise<string> => {
  const model = "gemini-2.5-flash-image";
  const ai = getAI();
  
  const noTextInstruction = `CRITICAL: DO NOT include any text, words, letters, or numbers in the image. The image MUST be completely free of any writing. Focus entirely on visual symbols, cartoonish shapes, and artistic representation.`;

  let stylePrompt = "";
  if (isMindMap) {
    stylePrompt = `Create a beautiful, aesthetic educational MIND MAP template for the subject ${subject}. 
    ${noTextInstruction}
    Style inspiration: Cute and organized cartoon style, pastel colors (pink, blue, yellow), grid paper background. 
    Layout: A central main bubble with several branching sub-bubbles or sticky notes. 
    Decorations: Add cute hand-drawn cartoonish arrows, small stars, clouds, and simple educational icons related to ${subject} (e.g., if science add a cute cartoon flask). 
    The overall look should be like a student's creative notebook page with ONLY symbols and shapes.`;
  } else {
    stylePrompt = `A high-quality, professional educational illustration for the subject "${subject}". 
    ${noTextInstruction}
    The image should be visually engaging, clear, and modern with a friendly cartoonish feel. 
    Focus on visual symbols, icons, and artistic representation of the subject. 
    Style: Clean, professional cartoon style, high-quality vector art suitable for students.`;
  }
  
  const response = await ai.models.generateContent({
    model,
    contents: [{ parts: [{ text: stylePrompt }] }],
  });

  for (const part of response.candidates?.[0]?.content?.parts || []) {
    if (part.inlineData) {
      return `data:image/png;base64,${part.inlineData.data}`;
    }
  }
  return "";
};
