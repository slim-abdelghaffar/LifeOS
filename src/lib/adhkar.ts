/**
 * Daily adhkar routine — text and sources exactly as provided by the user.
 * Quranic passages are referenced by name only (not reproduced from memory).
 * Edit this file to change the routine.
 */

export interface DhikrItem {
  id: string
  text: string
  /** Repetitions; undefined = no fixed number (simple check). */
  count?: number
  source?: string
  note?: string
  /** A Quran passage referenced by name. */
  quran?: boolean
}

export interface DhikrSection {
  id: string
  title: string
  hint?: string
  source?: string
  note?: string
  /** Name of the habit to tick automatically when the whole section is done. */
  habit?: string
  /** Section repeated after each of these prayers (tracked per prayer). */
  perPrayer?: string[]
  /** Hours (0-23) when the section is most relevant, to open it automatically. */
  from?: number
  to?: number
  items: DhikrItem[]
}

const TAHLIL = 'لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير'
const BISMILLAH_HIFDH = 'بسم الله الذي لا يضر مع اسمه شيء في الأرض ولا في السماء وهو السميع العليم'
const SAYYID_ISTIGHFAR =
  'اللهم أنت ربي لا إله إلا أنت، خلقتني وأنا عبدك، وأنا على عهدك ووعدك ما استطعت، أعوذ بك من شر ما صنعت، أبوء لك بنعمتك عليَّ، وأبوء بذنبي، فاغفر لي، فإنه لا يغفر الذنوب إلا أنت'
const AFIYA =
  'اللهم إني أسألك العفو والعافية في الدنيا والآخرة، اللهم إني أسألك العفو والعافية في ديني ودنياي وأهلي ومالي، اللهم استر عوراتي وآمن روعاتي، واحفظني من بين يدي ومن خلفي وعن يميني وعن شمالي ومن فوقي، وأعوذ بعظمتك أن أغتال من تحتي'
const RIDA = 'رضيت بالله رباً، وبالإسلام ديناً، وبمحمد ﷺ نبياً'

const core = (p: string): DhikrItem[] => [
  { id: `${p}-kursi`, text: 'آية الكرسي', count: 1, quran: true },
  { id: `${p}-ikhlas`, text: 'سورة الإخلاص', count: 3, quran: true },
  { id: `${p}-falaq`, text: 'سورة الفلق', count: 3, quran: true },
  { id: `${p}-nas`, text: 'سورة الناس', count: 3, quran: true },
  { id: `${p}-sayyid`, text: SAYYID_ISTIGHFAR, count: 1, note: 'سيد الاستغفار' },
  { id: `${p}-hifdh`, text: BISMILLAH_HIFDH, count: 3, note: 'دعاء الحفظ' },
  { id: `${p}-afiya`, text: AFIYA, count: 1, note: 'دعاء العافية' },
  { id: `${p}-rida`, text: RIDA, count: 3, note: 'الرضا بالله' },
]

const afterPrayer = (p: string): DhikrItem[] => [
  { id: `${p}-istighfar`, text: 'أستغفر الله', count: 3 },
  { id: `${p}-salam`, text: 'اللهم أنت السلام ومنك السلام تباركت يا ذا الجلال والإكرام', count: 1 },
  { id: `${p}-kursi`, text: 'آية الكرسي', count: 1, quran: true },
  { id: `${p}-subhan`, text: 'سبحان الله', count: 33 },
  { id: `${p}-hamd`, text: 'الحمد لله', count: 33 },
  { id: `${p}-akbar`, text: 'الله أكبر', count: 33 },
  { id: `${p}-tahlil`, text: TAHLIL, count: 1, note: 'تمام المائة' },
]

export const ADHKAR: DhikrSection[] = [
  {
    id: 'wake',
    title: 'عند الاستيقاظ من النوم',
    from: 3, to: 8,
    note: 'ثم ابدأ يومك بنية صالحة، واستحضر أنك تستعين بالله في كل ما ستفعله.',
    items: [
      { id: 'wake-hamd', text: 'الحمد لله الذي أحيانا بعدما أماتنا وإليه النشور', count: 1, source: 'دعاء صحيح – البخاري' },
    ],
  },
  {
    id: 'fajr',
    title: 'بعد صلاة الفجر',
    from: 4, to: 9,
    note: 'صلِّ الفجر في وقته، وحاول المحافظة على الصلاة في جماعة إن تيسر.',
    items: afterPrayer('fajr'),
  },
  {
    id: 'morning',
    title: 'أذكار الصباح',
    hint: 'تبدأ بعد الفجر',
    habit: 'أذكار الصباح',
    from: 4, to: 12,
    items: [
      ...core('am'),
      {
        id: 'am-asbahna',
        text: 'أصبحنا وأصبح الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير، رب أسألك خير ما في هذا اليوم وخير ما بعده، وأعوذ بك من شر هذا اليوم وشر ما بعده، رب أعوذ بك من الكسل وسوء الكبر، رب أعوذ بك من عذاب في النار وعذاب في القبر',
        count: 1,
        source: 'من الأذكار الصحيحة',
      },
      {
        id: 'am-afini',
        text: 'اللهم عافني في بدني، اللهم عافني في سمعي، اللهم عافني في بصري، لا إله إلا أنت',
        count: 3,
        source: 'حديث صحيح – أبو داود',
        note: 'للصحة والعافية — ثلاثاً صباحاً وثلاثاً مساءً',
      },
    ],
  },
  {
    id: 'rizq',
    title: 'بعد الفجر: دعاء الرزق والبركة',
    from: 4, to: 12,
    items: [
      { id: 'rizq-ilm', text: 'اللهم إني أسألك علماً نافعاً، ورزقاً طيباً، وعملاً متقبلاً', count: 1, source: 'حديث صحيح – ابن ماجه' },
      { id: 'rizq-kfini', text: 'اللهم اكفني بحلالك عن حرامك، وأغنني بفضلك عمن سواك', count: 1, source: 'حديث حسن – الترمذي', note: 'دعاء قضاء الدين والحاجة' },
    ],
  },
  {
    id: 'work',
    title: 'عند الخروج إلى العمل',
    from: 6, to: 18,
    note: 'وعند دخولك إلى مكان عملك، ابدأ بالسلام، واستحضر نية إتقان العمل وطلب الرزق الحلال.',
    items: [
      { id: 'work-out', text: 'بسم الله، توكلت على الله، ولا حول ولا قوة إلا بالله', count: 1, source: 'حديث صحيح – أبو داود والترمذي' },
      { id: 'work-istighfar', text: 'أستغفر الله وأتوب إليه', note: 'ليس لها عدد محدد؛ قلها دون تكلف' },
      { id: 'work-subhan', text: 'سبحان الله وبحمده' },
      { id: 'work-hawqala', text: 'لا حول ولا قوة إلا بالله' },
      { id: 'work-salat', text: 'اللهم صل وسلم على نبينا محمد' },
    ],
  },
  {
    id: 'prayers',
    title: 'بعد كل صلاة مفروضة',
    note: 'حافظ على الصلوات الخمس في أوقاتها.',
    perPrayer: ['dhuhr', 'asr', 'maghrib', 'isha'],
    items: afterPrayer('salat'),
  },
  {
    id: 'evening',
    title: 'أذكار المساء',
    hint: 'بعد العصر إلى المساء',
    habit: 'أذكار المساء',
    from: 14, to: 22,
    items: [
      ...core('pm'),
      {
        id: 'pm-amsayna',
        text: 'أمسينا وأمسى الملك لله، والحمد لله، لا إله إلا الله وحده لا شريك له، له الملك وله الحمد وهو على كل شيء قدير، رب أسألك خير ما في هذه الليلة وخير ما بعدها، وأعوذ بك من شر هذه الليلة وشر ما بعدها، رب أعوذ بك من الكسل وسوء الكبر، رب أعوذ بك من عذاب في النار وعذاب في القبر',
        count: 1,
        source: 'من الأذكار الصحيحة',
      },
      {
        id: 'pm-afini',
        text: 'اللهم عافني في بدني، اللهم عافني في سمعي، اللهم عافني في بصري، لا إله إلا أنت',
        count: 3,
        source: 'حديث صحيح – أبو داود',
      },
    ],
  },
  {
    id: 'sleep',
    title: 'قبل النوم',
    source: 'أذكار صحيحة – البخاري ومسلم',
    from: 20, to: 3,
    items: [
      { id: 'sleep-kursi', text: 'آية الكرسي', count: 1, quran: true },
      { id: 'sleep-baqara', text: 'آخر آيتين من سورة البقرة (285 – 286)', count: 1, quran: true },
      {
        id: 'sleep-muawwidhat',
        text: 'الإخلاص والفلق والناس',
        count: 3,
        quran: true,
        note: 'اجمع كفيك، وانفث فيهما، واقرأ الإخلاص والفلق والناس، وامسح ما استطعت من جسدك.',
      },
      { id: 'sleep-subhan', text: 'سبحان الله', count: 33 },
      { id: 'sleep-hamd', text: 'الحمد لله', count: 33 },
      { id: 'sleep-akbar', text: 'الله أكبر', count: 34 },
      { id: 'sleep-bismika', text: 'باسمك اللهم أموت وأحيا', count: 1 },
      {
        id: 'sleep-wadatu',
        text: 'باسمك ربي وضعت جنبي، وبك أرفعه، إن أمسكت نفسي فارحمها، وإن أرسلتها فاحفظها بما تحفظ به عبادك الصالحين',
        count: 1,
      },
    ],
  },
  {
    id: 'duas',
    title: 'أدعية خاصة بأهدافك',
    note: 'اجعلها حاضرة في قلبك، وليس فقط على لسانك.',
    items: [
      { id: 'dua-huda', text: 'اللهم إني أسألك الهدى والتقى والعفاف والغنى', count: 1, source: 'صحيح مسلم', note: 'للهداية والرزق والاستغناء عن الناس' },
      { id: 'dua-hayy', text: 'يا حي يا قيوم، برحمتك أستغيث، أصلح لي شأني كله، ولا تكلني إلى نفسي طرفة عين', count: 1, source: 'حديث صحيح – النسائي', note: 'لإصلاح حياتك كلها' },
      {
        id: 'dua-khuluq',
        text: 'اللهم كما حسَّنت خَلقي فحسِّن خُلقي',
        count: 1,
        source: 'ورد عنه ﷺ',
        note: 'لحسن الخلق. ويمكنك أن تدعو الله بما تحب من خير، دون اعتقاد أن هناك ذكراً مخصوصاً يضمن نتيجة معينة.',
      },
      { id: 'dua-hasana', text: 'رَبَّنَا آتِنَا فِي الدُّنْيَا حَسَنَةً وَفِي الْآخِرَةِ حَسَنَةً وَقِنَا عَذَابَ النَّارِ', count: 1, source: 'دعاء قرآني – البقرة 201' },
    ],
  },
]

export const itemTarget = (i: DhikrItem) => i.count ?? 1
