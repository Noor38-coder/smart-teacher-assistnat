
export const MAX_FREE_ATTEMPTS_PER_TASK = 5;
export const PREMIUM_PRICE = "50 جنيهاً مصرياً";
export const PREMIUM_DURATION = "شهرين";
export const WHATSAPP_NUMBER = "201018113866";

export interface TaskUsage {
  [taskType: string]: number;
}

export interface UsageData {
  tasks: TaskUsage;
  lastDate: string;
  isPremium: boolean;
}

export const getUsage = (): UsageData => {
  const stored = localStorage.getItem('app_usage_v2');
  const today = new Date().toISOString().split('T')[0];
  
  if (!stored) {
    return { tasks: {}, lastDate: today, isPremium: false };
  }
  
  const data: UsageData = JSON.parse(stored);
  
  if (data.lastDate !== today) {
    return { ...data, tasks: {}, lastDate: today };
  }
  
  return data;
};

export const incrementUsage = (taskType: string) => {
  const usage = getUsage();
  if (usage.isPremium) return usage;
  
  usage.tasks[taskType] = (usage.tasks[taskType] || 0) + 1;
  localStorage.setItem('app_usage_v2', JSON.stringify(usage));
  return usage;
};

export const hasRemainingAttempts = (taskType: string): boolean => {
  const usage = getUsage();
  if (usage.isPremium) return true;
  return (usage.tasks[taskType] || 0) < MAX_FREE_ATTEMPTS_PER_TASK;
};

export const getRemainingAttempts = (taskType: string): number => {
  const usage = getUsage();
  if (usage.isPremium) return 999;
  return Math.max(0, MAX_FREE_ATTEMPTS_PER_TASK - (usage.tasks[taskType] || 0));
};

export const getWhatsAppLink = () => {
  const message = encodeURIComponent("أهلاً، أود الاشتراك في النسخة المميزة (50 جنيهاً لمدة شهرين). ما هي طرق الدفع المتاحة؟ (فيزا، فودافون كاش، أو انستاباي)");
  return `https://wa.me/${WHATSAPP_NUMBER}?text=${message}`;
};
