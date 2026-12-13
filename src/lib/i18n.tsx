import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react'

export type Lang = 'ar' | 'en'

const en = {
  appName: 'LIFE OS',
  calendar: 'Calendar', thisMonth: 'This month', prayers: 'Prayers',
  trackers: 'Tracking', trackersHint: 'Water, sleep, weight, steps… see how you evolve.', newTracker: 'New tracker',
  noTrackers: 'Nothing tracked yet. Pick a template to start.', customTracker: 'Custom tracker', editTracker: 'Edit tracker',
  templates: 'Templates', undo: 'Undo', unpin: 'Unpin', pinToday: 'Show on Today', last7: '7 days', last30: '30 days', last90: '90 days',
  average: 'Average', bestDay: 'Best day', goalMet: 'Goal reached', logged: 'Days logged', trend: 'vs previous period',
  change: 'Change over the period', trendNote: 'Averages use logged days only; days without data are not counted as zero.',
  value: 'Value', entries: 'Entries', totalPerDay: 'Daily total', measurement: 'Measurement',
  totalHint: 'Entries add up over the day (water, steps, pages).', measureHint: 'One value per day, the latest counts (weight, sleep).',
  dragHint: 'Hold the ⋮⋮ handle and drop the task on another date to move it.', step: 'Quick-add step', goalType: 'Goal type', atLeast: 'At least', atMost: 'At most', moved: 'Moved',
  today: 'Today', habits: 'Habits', tasks: 'Tasks', goals: 'Goals', settings: 'Settings', more: 'More',
  goodMorning: 'Good morning', goodAfternoon: 'Good afternoon', goodEvening: 'Good evening',
  intention: "Today's intention", intentionPh: 'One sentence for the day…',
  dailyProgress: 'Daily progress', schedule: 'Schedule', noSchedule: 'Nothing planned yet. Add a task.',
  todaysHabits: "Today's habits", noHabits: 'No habits for today.',
  deen: 'Deen', overall: 'Overall', done: 'done', of: 'of',
  nextPrayer: 'Next prayer', prayerTimes: 'Prayer times',
  fajr: 'Fajr', sunrise: 'Sunrise', dhuhr: 'Dhuhr', asr: 'Asr', maghrib: 'Maghrib', isha: 'Isha',
  in: 'in', h: 'h', min: 'min',
  inbox: 'Inbox', upcoming: 'Upcoming', overdue: 'Overdue', completed: 'Completed', someday: 'No date',
  addTask: 'Add task', newTask: 'New task', editTask: 'Edit task', title: 'Title', notes: 'Notes',
  date: 'Date', time: 'Time', duration: 'Duration (min)', priority: 'Priority',
  high: 'High', normal: 'Normal', low: 'Low', postpone: 'Tomorrow', delete: 'Delete', save: 'Save',
  cancel: 'Cancel', edit: 'Edit', close: 'Close', add: 'Add', confirmDelete: 'Delete this permanently?',
  quickCapture: 'Quick capture', capturePh: 'A task, an idea, a note…', task: 'Task', note: 'Note', idea: 'Idea',
  toTask: 'Make task', captured: 'Captured', notesIdeas: 'Notes & ideas',
  newHabit: 'New habit', editHabit: 'Edit habit', name: 'Name', description: 'Description',
  category: 'Category', icon: 'Icon', color: 'Color', type: 'Type', target: 'Target', unit: 'Unit',
  frequency: 'Frequency', daily: 'Every day', weekdays: 'Specific days', weekly: 'X times a week',
  timesPerWeek: 'times / week', reminder: 'Reminder', difficulty: 'Difficulty', startDate: 'Start date',
  active: 'Active', paused: 'Paused', yesNo: 'Yes / No', count: 'Number', durationKind: 'Duration',
  streak: 'Streak', best: 'Best', successRate: '30-day rate', days: 'days', weeks: 'weeks', thisWeek: 'this week',
  restart: 'Fresh start today — one step is enough.', keepGoing: 'Keep going', history: 'Last 16 weeks',
  week: 'Week', month: 'Month', all: 'All',
  newGoal: 'New goal', editGoal: 'Edit goal', horizon: 'Horizon', year: 'Year', quarter: 'Quarter',
  project: 'Project', targetDate: 'Target date', status: 'Status', progress: 'Progress',
  auto: 'From milestones', manual: 'Manual', milestones: 'Milestones', addMilestone: 'Add milestone',
  linkedHabits: 'Linked habits', linkedTasks: 'Tasks', activeGoals: 'Active', doneGoals: 'Achieved',
  daysLeft: 'days left', overdueBy: 'days late', noGoals: 'No goals yet. Start with one that matters.',
  goalStatus_active: 'Active', goalStatus_paused: 'Paused', goalStatus_done: 'Achieved', goalStatus_dropped: 'Dropped',
  eveningReview: 'Evening review', reviewHint: '5 minutes to close the day', mood: 'Mood', energy: 'Energy',
  wins: 'What went well?', gratitude: 'Grateful for…', lesson: 'Lesson of the day', top3: 'Top 3 for tomorrow',
  reviewDone: 'Day reviewed', startReview: 'Review my day',
  profile: 'Profile', displayName: 'Name', language: 'Language', theme: 'Theme', light: 'Light', dark: 'Dark',
  system: 'System', city: 'City', currency: 'Currency', timezone: 'Time zone', prayerOffsets: 'Prayer time corrections (min)',
  security: 'Security', twoFactor: 'Two-factor authentication', enable2fa: 'Enable 2FA', twoFaOn: '2FA is on',
  scanQr: 'Scan with Google Authenticator, then enter the 6-digit code.', code: 'Code', verify: 'Verify',
  data: 'Data', exportJson: 'Export all data (JSON)', exportCsv: 'Export tasks & habits (CSV)', sync: 'Sync',
  syncNow: 'Sync now', lastSync: 'Last sync', offline: 'Offline — changes are saved on this device',
  syncing: 'Syncing…', syncError: 'Sync error', signOut: 'Sign out', deleteAccount: 'Delete account and all data',
  deleteAccountConfirm: 'Type DELETE to permanently erase your account and all data.',
  signIn: 'Sign in', email: 'Email', password: 'Password', mfaTitle: 'Two-factor code',
  mfaHint: 'Open your authenticator app and enter the code.', privateApp: 'Private space. Owner access only.',
  notConfigured: 'Supabase is not configured. Copy .env.example to .env.local.',
  cat_deen: 'Deen', cat_health: 'Health', cat_fitness: 'Fitness', cat_learning: 'Learning',
  cat_appearance: 'Appearance', cat_career: 'Career', cat_finance: 'Finance', cat_personal: 'Personal',
  cat_discipline: 'Discipline', cat_general: 'General', cat_relationships: 'Relationships',
  morning: 'Morning', anytime: 'Anytime', hijri: 'Hijri',
  motivation0: 'Consistency beats perfection.', motivation1: 'Small steps, every day.',
  motivation2: 'Start where you are.', motivation3: 'One good day at a time.',
  motivation4: 'Progress, not pressure.', motivation5: 'Show up — that is the win.',
  motivation6: 'Your future is built today.',
} as const

export type Key = keyof typeof en

const ar: Record<Key, string> = {
  appName: 'LIFE OS',
  calendar: 'التقويم', thisMonth: 'هذا الشهر', prayers: 'الصلوات',
  trackers: 'المتابعة', trackersHint: 'الماء، النوم، الوزن، الخطوات… وتابع تطورك.', newTracker: 'متابعة جديدة',
  noTrackers: 'لا شيء متابع بعد. اختر نموذجاً للبدء.', customTracker: 'متابعة مخصصة', editTracker: 'تعديل المتابعة',
  templates: 'نماذج جاهزة', undo: 'تراجع', unpin: 'إزالة من اليوم', pinToday: 'إظهار في صفحة اليوم', last7: '7 أيام', last30: '30 يوماً', last90: '90 يوماً',
  average: 'المعدل', bestDay: 'أفضل يوم', goalMet: 'تحقق الهدف', logged: 'أيام مسجلة', trend: 'مقارنة بالفترة السابقة',
  change: 'التغير خلال الفترة', trendNote: 'المعدلات تحسب من الأيام المسجلة فقط؛ الأيام بدون بيانات لا تعتبر صفراً.',
  value: 'القيمة', entries: 'التسجيلات', totalPerDay: 'مجموع يومي', measurement: 'قياس',
  totalHint: 'التسجيلات تُجمع خلال اليوم (ماء، خطوات، صفحات).', measureHint: 'قيمة واحدة في اليوم، الأخيرة هي المعتمدة (وزن، نوم).',
  dragHint: 'اضغط مطولاً على ⋮⋮ واسحب المهمة إلى تاريخ آخر لنقلها.', step: 'خطوة الإضافة السريعة', goalType: 'نوع الهدف', atLeast: 'على الأقل', atMost: 'على الأكثر', moved: 'تم النقل',
  today: 'اليوم', habits: 'العادات', tasks: 'المهام', goals: 'الأهداف', settings: 'الإعدادات', more: 'المزيد',
  goodMorning: 'صباح الخير', goodAfternoon: 'مساء النور', goodEvening: 'مساء الخير',
  intention: 'نية اليوم', intentionPh: 'جملة واحدة ليومك…',
  dailyProgress: 'تقدم اليوم', schedule: 'برنامج اليوم', noSchedule: 'لا شيء مخطط بعد. أضف مهمة.',
  todaysHabits: 'عادات اليوم', noHabits: 'لا عادات لهذا اليوم.',
  deen: 'الدين', overall: 'الإجمالي', done: 'منجز', of: 'من',
  nextPrayer: 'الصلاة القادمة', prayerTimes: 'مواقيت الصلاة',
  fajr: 'الفجر', sunrise: 'الشروق', dhuhr: 'الظهر', asr: 'العصر', maghrib: 'المغرب', isha: 'العشاء',
  in: 'بعد', h: 'س', min: 'د',
  inbox: 'الوارد', upcoming: 'القادمة', overdue: 'متأخرة', completed: 'المنجزة', someday: 'بدون تاريخ',
  addTask: 'إضافة مهمة', newTask: 'مهمة جديدة', editTask: 'تعديل المهمة', title: 'العنوان', notes: 'ملاحظات',
  date: 'التاريخ', time: 'الوقت', duration: 'المدة (دقيقة)', priority: 'الأولوية',
  high: 'عالية', normal: 'عادية', low: 'منخفضة', postpone: 'غداً', delete: 'حذف', save: 'حفظ',
  cancel: 'إلغاء', edit: 'تعديل', close: 'إغلاق', add: 'إضافة', confirmDelete: 'حذف نهائي؟',
  quickCapture: 'تسجيل سريع', capturePh: 'مهمة، فكرة، ملاحظة…', task: 'مهمة', note: 'ملاحظة', idea: 'فكرة',
  toTask: 'حوّلها لمهمة', captured: 'تم التسجيل', notesIdeas: 'ملاحظات وأفكار',
  newHabit: 'عادة جديدة', editHabit: 'تعديل العادة', name: 'الاسم', description: 'الوصف',
  category: 'الفئة', icon: 'الأيقونة', color: 'اللون', type: 'النوع', target: 'الهدف', unit: 'الوحدة',
  frequency: 'التكرار', daily: 'كل يوم', weekdays: 'أيام محددة', weekly: 'عدد مرات في الأسبوع',
  timesPerWeek: 'مرات / أسبوع', reminder: 'تذكير', difficulty: 'الصعوبة', startDate: 'تاريخ البدء',
  active: 'نشطة', paused: 'متوقفة', yesNo: 'نعم / لا', count: 'عدد', durationKind: 'مدة',
  streak: 'السلسلة', best: 'الأفضل', successRate: 'نسبة 30 يوماً', days: 'أيام', weeks: 'أسابيع', thisWeek: 'هذا الأسبوع',
  restart: 'بداية جديدة اليوم — خطوة واحدة تكفي.', keepGoing: 'واصل', history: 'آخر 16 أسبوعاً',
  week: 'أسبوع', month: 'شهر', all: 'الكل',
  newGoal: 'هدف جديد', editGoal: 'تعديل الهدف', horizon: 'المدى', year: 'سنة', quarter: 'ثلاثي',
  project: 'مشروع', targetDate: 'التاريخ المستهدف', status: 'الحالة', progress: 'التقدم',
  auto: 'حسب المراحل', manual: 'يدوي', milestones: 'المراحل', addMilestone: 'إضافة مرحلة',
  linkedHabits: 'عادات مرتبطة', linkedTasks: 'المهام', activeGoals: 'نشطة', doneGoals: 'محققة',
  daysLeft: 'يوماً متبقياً', overdueBy: 'يوماً تأخير', noGoals: 'لا أهداف بعد. ابدأ بهدف يهمك.',
  goalStatus_active: 'نشط', goalStatus_paused: 'متوقف', goalStatus_done: 'محقق', goalStatus_dropped: 'ملغى',
  eveningReview: 'مراجعة المساء', reviewHint: '5 دقائق لختم يومك', mood: 'المزاج', energy: 'الطاقة',
  wins: 'ما الذي سار بشكل جيد؟', gratitude: 'أنا ممتن لـ…', lesson: 'درس اليوم', top3: 'أهم 3 مهام للغد',
  reviewDone: 'تمت مراجعة اليوم', startReview: 'راجع يومي',
  profile: 'الملف الشخصي', displayName: 'الاسم', language: 'اللغة', theme: 'المظهر', light: 'فاتح', dark: 'داكن',
  system: 'النظام', city: 'المدينة', currency: 'العملة', timezone: 'المنطقة الزمنية', prayerOffsets: 'تصحيح المواقيت (دقائق)',
  security: 'الأمان', twoFactor: 'التحقق بخطوتين', enable2fa: 'تفعيل التحقق بخطوتين', twoFaOn: 'التحقق بخطوتين مفعّل',
  scanQr: 'امسح الرمز بـ Google Authenticator ثم أدخل الرمز المكون من 6 أرقام.', code: 'الرمز', verify: 'تحقق',
  data: 'البيانات', exportJson: 'تصدير كل البيانات (JSON)', exportCsv: 'تصدير المهام والعادات (CSV)', sync: 'المزامنة',
  syncNow: 'زامن الآن', lastSync: 'آخر مزامنة', offline: 'غير متصل — التغييرات محفوظة على الجهاز',
  syncing: 'جارٍ المزامنة…', syncError: 'خطأ في المزامنة', signOut: 'تسجيل الخروج', deleteAccount: 'حذف الحساب وكل البيانات',
  deleteAccountConfirm: 'اكتب DELETE لحذف حسابك وكل بياناتك نهائياً.',
  signIn: 'تسجيل الدخول', email: 'البريد الإلكتروني', password: 'كلمة المرور', mfaTitle: 'رمز التحقق',
  mfaHint: 'افتح تطبيق المصادقة وأدخل الرمز.', privateApp: 'مساحة خاصة. الدخول للمالك فقط.',
  notConfigured: 'Supabase غير مُعد. انسخ .env.example إلى .env.local.',
  cat_deen: 'الدين', cat_health: 'الصحة', cat_fitness: 'اللياقة', cat_learning: 'التعلم',
  cat_appearance: 'المظهر', cat_career: 'المهنة', cat_finance: 'المال', cat_personal: 'شخصي',
  cat_discipline: 'الانضباط', cat_general: 'عام', cat_relationships: 'العلاقات',
  morning: 'الصباح', anytime: 'أي وقت', hijri: 'هجري',
  motivation0: 'الاستمرارية أهم من الكمال.', motivation1: 'خطوات صغيرة، كل يوم.',
  motivation2: 'ابدأ من حيث أنت.', motivation3: 'يوم جيد واحد في كل مرة.',
  motivation4: 'تقدّم، لا ضغط.', motivation5: 'الحضور هو الإنجاز.',
  motivation6: 'مستقبلك يُبنى اليوم.',
}

const dicts: Record<Lang, Record<Key, string>> = { en, ar }

export const CATEGORIES = [
  'deen', 'health', 'fitness', 'learning', 'appearance', 'career', 'finance', 'discipline', 'relationships', 'personal', 'general',
] as const

type Ctx = { lang: Lang; dir: 'rtl' | 'ltr'; setLang: (l: Lang) => void; t: (k: Key) => string }
const I18nCtx = createContext<Ctx>(null!)

export function I18nProvider({ children }: { children: ReactNode }) {
  const [lang, setLangState] = useState<Lang>(() => (localStorage.getItem('lifeos.lang') as Lang) || 'ar')
  const dir = lang === 'ar' ? 'rtl' : 'ltr'
  useEffect(() => {
    document.documentElement.lang = lang
    document.documentElement.dir = dir
  }, [lang, dir])
  const value = useMemo<Ctx>(
    () => ({
      lang,
      dir,
      setLang: (l) => {
        localStorage.setItem('lifeos.lang', l)
        setLangState(l)
      },
      t: (k) => dicts[lang][k] ?? en[k] ?? k,
    }),
    [lang, dir],
  )
  return <I18nCtx.Provider value={value}>{children}</I18nCtx.Provider>
}

export const useI18n = () => useContext(I18nCtx)
