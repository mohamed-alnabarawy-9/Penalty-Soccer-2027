import salahImg from '../assets/images/salah_stadium_hero_1795803760088.jpg';
import messiImg from '../assets/images/legend_messi_1795896813396.jpg';
import ronaldoImg from '../assets/images/legend_ronaldo_1795896814731.jpg';
import peleImg from '../assets/images/legend_pele_1795896816196.jpg';
import maradonaImg from '../assets/images/legend_maradona_1795896814913.jpg';
import ronaldinhoImg from '../assets/images/legend_ronaldinho_1795896815239.jpg';
import neymarImg from '../assets/images/legend_neymar_1795896815537.jpg';

export interface LegendSpotlight {
  id: string;
  image: string;
  ovr: number;
  number: number;
  position: string;
  nameAr: string;
  nameEn: string;
  titleAr: string;
  titleEn: string;
  originAr: string;
  originEn: string;
  infoAr: string;
  infoEn: string;
  highlightsAr: string[];
  highlightsEn: string[];
  stats: { shooting: number; technique: number; clutch: number };
  accentFrom: string;
  accentTo: string;
}

export const LEGENDS: LegendSpotlight[] = [
  {
    id: 'ronaldo',
    image: ronaldoImg,
    ovr: 98,
    number: 7,
    position: 'CF',
    nameAr: 'كريستيانو رونالدو',
    nameEn: 'Cristiano Ronaldo',
    titleAr: 'الدون · صاروخ ماديرا',
    titleEn: 'CR7 · All-Time Top Scorer',
    originAr: 'البرتغال · بطل يورو',
    originEn: 'Portugal · Euro Champion',
    infoAr:
      'الهداف التاريخي لكرة القدم الرسمية وأحد أعظم مسددي ركلات الجزاء تحت الضغط بقوة تسديد خارقة وارتقاء أسطوري في الملاعب الكبرى.',
    infoEn:
      'Football’s all-time leading official goalscorer, renowned for thunderous strikes, aerial power, and ice-cold penalties under pressure.',
    highlightsAr: [
      'أكثر من 900 هدف رسمي · الهداف التاريخي لكرة القدم',
      '5 ألقاب دوري أبطال أوروبا و5 كرات ذهبية',
      'قائد البرتغال المتوج ببطولة يورو 2016 ودوري الأمم',
    ],
    highlightsEn: [
      '900+ official career goals — all-time world record',
      '5 UEFA Champions League titles & 5 Ballons d’Or',
      'Led Portugal to UEFA Euro 2016 & Nations League glory',
    ],
    stats: { shooting: 99, technique: 94, clutch: 99 },
    accentFrom: '#d97706',
    accentTo: '#f59e0b',
  },
  {
    id: 'salah',
    image: salahImg,
    ovr: 96,
    number: 11,
    position: 'RWF',
    nameAr: 'محمد صلاح',
    nameEn: 'Mohamed Salah',
    titleAr: 'الملك المصري · فخر العرب',
    titleEn: 'The Egyptian King',
    originAr: 'مصر · ليفربول',
    originEn: 'Egypt · Liverpool',
    infoAr:
      'أيقونة الكرة المصرية وأحد أسرع الأجنحة في العالم؛ يشتهر بدقة تسديداته بالقدم اليسرى وأرقامه القياسية في الدوري الإنجليزي ودوري أبطال أوروبا.',
    infoEn:
      'Egypt’s all-time icon and Premier League record-breaker, famed for his blistering pace, Champions League triumph, and lethal left-footed curlers.',
    highlightsAr: [
      'أكثر من 200 هدف بقميص ليفربول وحامل لقب دوري أبطال أوروبا 2019',
      'الحذاء الذهبي للدوري الإنجليزي الممتاز 3 مرات',
      'الهداف التاريخي لمصر في تصفيات كأس العالم وقائد الفراعنة',
    ],
    highlightsEn: [
      '200+ Liverpool goals & 2019 UEFA Champions League winner',
      '3x Premier League Golden Boot winner',
      'Captain of Egypt and record scorer in World Cup qualifiers',
    ],
    stats: { shooting: 95, technique: 94, clutch: 97 },
    accentFrom: '#b91c1c',
    accentTo: '#ef4444',
  },
  {
    id: 'messi',
    image: messiImg,
    ovr: 99,
    number: 10,
    position: 'AMF',
    nameAr: 'ليونيل ميسي',
    nameEn: 'Lionel Messi',
    titleAr: 'البرغوث · أسطورة الأرجنتين',
    titleEn: 'La Pulga · GOAT',
    originAr: 'الأرجنتين · بطل العالم',
    originEn: 'Argentina · World Champion',
    infoAr:
      'أكثر لاعب تتويجاً بالكرة الذهبية (8 مرات) وبطل كأس العالم 2022؛ يتميز بالمراوغة المستحيلة والركلات الدقيقة في أضيق الزوايا.',
    infoEn:
      'Eight-time Ballon d’Or winner and 2022 World Cup champion with unmatched close control, vision, and pinpoint finishing.',
    highlightsAr: [
      '8 كرات ذهبية · رقم قياسي تاريخي غير مسبوق',
      'بطل كأس العالم 2022 وأفضل لاعب في البطولة',
      'أكثر من 840 هدفاً رسمياً و45 لقباً جماعياً',
    ],
    highlightsEn: [
      'Record 8 Ballon d’Or trophies',
      '2022 FIFA World Cup Champion & Golden Ball winner',
      '840+ career goals and 45 major team trophies',
    ],
    stats: { shooting: 97, technique: 99, clutch: 99 },
    accentFrom: '#0284c7',
    accentTo: '#38bdf8',
  },
  {
    id: 'maradona',
    image: maradonaImg,
    ovr: 98,
    number: 10,
    position: 'AMF',
    nameAr: 'دييغو مارادونا',
    nameEn: 'Diego Maradona',
    titleAr: 'ساحر التانغو الذهبي',
    titleEn: 'El Pibe de Oro',
    originAr: 'الأرجنتين · مونديال 86',
    originEn: 'Argentina · Mexico 86',
    infoAr:
      'صاحب أعظم بطولة فردية في تاريخ كأس العالم 1986؛ جمع بين العبقرية الفطرية والشجاعة في أصعب المباريات الحاسمة مع الأرجنتين ونابولي.',
    infoEn:
      'Mastermind of the 1986 World Cup triumph, celebrated for fearless dribbling, vision, and unforgettable big-stage magic for Argentina and Napoli.',
    highlightsAr: [
      'قاد الأرجنتين للقب كأس العالم 1986 وسجل هدف القرن',
      'صنع معجزة نابولي وقادهم لأول لقبين للدوري الإيطالي',
      'أعظم قدم يسرى كلاسيكية في تاريخ أمريكا الجنوبية',
    ],
    highlightsEn: [
      'Captained Argentina to 1986 World Cup glory & Goal of the Century',
      'Led Napoli to historic Serie A & UEFA Cup titles',
      'Legendary playmaker revered across generations',
    ],
    stats: { shooting: 95, technique: 99, clutch: 98 },
    accentFrom: '#1d4ed8',
    accentTo: '#60a5fa',
  },
  {
    id: 'pele',
    image: peleImg,
    ovr: 99,
    number: 10,
    position: 'SS',
    nameAr: 'بيليه',
    nameEn: 'Pelé',
    titleAr: 'الجوهرة السوداء · الملك',
    titleEn: 'O Rei · The King of Football',
    originAr: 'البرازيل · 3 بطولات عالم',
    originEn: 'Brazil · 3x World Cup',
    infoAr:
      'اللاعب الوحيد في التاريخ المتوج بثلاث بطولات كأس عالم (1958، 1962، 1970)، وسجل أكثر من ألف هدف في مسيرته الساحرة مع سانتوس والبرازيل.',
    infoEn:
      'The only player in history to win three FIFA World Cups, netting over 1,000 goals with timeless athleticism and flair.',
    highlightsAr: [
      'اللاعب الوحيد المتوج بـ 3 بطولات كأس عالم في التاريخ',
      'سجل أول هاتريك في نهائي وملحمة مونديال 1958 بعمر 17 عاماً',
      'أسطورة نادي سانتوس وأيقونة الكرة البرازيلية الخالدة',
    ],
    highlightsEn: [
      'Only player ever to win 3 FIFA World Cups',
      'World Cup champion at age 17 in Sweden 1958',
      'Scored over 1,000 goals for Santos and Brazil',
    ],
    stats: { shooting: 97, technique: 98, clutch: 99 },
    accentFrom: '#15803d',
    accentTo: '#eab308',
  },
  {
    id: 'ronaldinho',
    image: ronaldinhoImg,
    ovr: 96,
    number: 10,
    position: 'LWF',
    nameAr: 'رونالدينيو',
    nameEn: 'Ronaldinho',
    titleAr: 'ساحر الكرة الجميلة',
    titleEn: 'The Magician of Joy',
    originAr: 'البرازيل · بطل 2002',
    originEn: 'Brazil · 2002 World Cup',
    infoAr:
      'أمتع جماهير العالم بمهاراته الخيالية وابتسامته الدائمة؛ فاز بالكرة الذهبية 2005 وحول كرة القدم مع برشلونة والسيليساو إلى لوحة فنية.',
    infoEn:
      '2005 Ballon d’Or winner whose dazzling no-look passes, elastico skills, and infectious smile defined Joga Bonito.',
    highlightsAr: [
      'بطل كأس العالم 2002 مع البرازيل ودوري الأبطال 2006 مع برشلونة',
      'متوج بالكرة الذهبية 2005 وأفضل لاعب في العالم مرتين',
      'صفق له ملعب سانتياغو برنابيو إجلالاً لمهارته الساحرة',
    ],
    highlightsEn: [
      '2002 World Cup & 2006 Champions League winner',
      '2005 Ballon d’Or & 2x FIFA World Player of the Year',
      'Earned a standing ovation at the Santiago Bernabéu',
    ],
    stats: { shooting: 93, technique: 99, clutch: 94 },
    accentFrom: '#7c3aed',
    accentTo: '#facc15',
  },
  {
    id: 'neymar',
    image: neymarImg,
    ovr: 95,
    number: 10,
    position: 'LWF',
    nameAr: 'نيمار جونيور',
    nameEn: 'Neymar Jr',
    titleAr: 'أمير السامبا والمهارة',
    titleEn: 'Prince of Samba',
    originAr: 'البرازيل · الهداف التاريخي',
    originEn: 'Brazil · All-Time Scorer',
    infoAr:
      'الهداف التاريخي لمنتخب البرازيل؛ معروف بخدعته الشهيرة قبل تسديد ركلات الجزاء وقدرته المذهلة على إرباك الحراس وتجاوز المدافعين.',
    infoEn:
      'Brazil’s all-time top scorer, famous for his signature stutter-step penalty technique and mesmerizing one-on-one dribbling.',
    highlightsAr: [
      'الهداف التاريخي لمنتخب البرازيل متخطياً رقم بيليه',
      'حامل ذهبية أولمبياد ريو 2016 بتسجيل الركلة الحاسمة',
      'بطل دوري أبطال أوروبا 2015 الثلاثية التاريخية',
    ],
    highlightsEn: [
      'Brazil’s all-time leading international goalscorer',
      'Scored the winning penalty for Rio 2016 Olympic Gold',
      '2015 UEFA Champions League & treble winner',
    ],
    stats: { shooting: 93, technique: 98, clutch: 95 },
    accentFrom: '#0f766e',
    accentTo: '#22d3ee',
  },
];
