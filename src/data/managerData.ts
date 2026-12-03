import { EGYPTIAN_CLUBS } from './customization';
import {
  ManagerCareerState,
  ManagerClubOffer,
  ManagerLeagueRow,
  ManagerLeagueScorer,
  ManagerPlayer,
  ManagerPosition,
  ManagerPressChoice,
  ManagerSeasonAwards,
  ManagerTransferTarget,
} from '../types/manager';

export interface FormationSlotDef {
  slotIndex: number;
  labelAr: string;
  labelEn: string;
  rolePos: ManagerPosition;
  nx: number; // Normalized 0..1 horizontal (left-to-right across pitch width)
  ny: number; // Normalized 0..1 vertical (0 = opponent goal top, 1 = own GK bottom)
}

export const FORMATION_SLOTS: FormationSlotDef[] = [
  { slotIndex: 0, labelAr: 'حارس مرمى', labelEn: 'GK', rolePos: 'GK', nx: 0.5, ny: 0.89 },
  { slotIndex: 1, labelAr: 'ظهير أيسر', labelEn: 'LB', rolePos: 'DEF', nx: 0.16, ny: 0.7 },
  { slotIndex: 2, labelAr: 'قلب دفاع أيسر', labelEn: 'LCB', rolePos: 'DEF', nx: 0.37, ny: 0.73 },
  { slotIndex: 3, labelAr: 'قلب دفاع أيمن', labelEn: 'RCB', rolePos: 'DEF', nx: 0.63, ny: 0.73 },
  { slotIndex: 4, labelAr: 'ظهير أيمن', labelEn: 'RB', rolePos: 'DEF', nx: 0.84, ny: 0.7 },
  { slotIndex: 5, labelAr: 'ارتكاز', labelEn: 'CDM', rolePos: 'MID', nx: 0.5, ny: 0.56 },
  { slotIndex: 6, labelAr: 'وسط أيسر', labelEn: 'LCM', rolePos: 'MID', nx: 0.28, ny: 0.43 },
  { slotIndex: 7, labelAr: 'وسط أيمن', labelEn: 'RCM', rolePos: 'MID', nx: 0.72, ny: 0.43 },
  { slotIndex: 8, labelAr: 'جناح أيسر', labelEn: 'LW', rolePos: 'FWD', nx: 0.18, ny: 0.24 },
  { slotIndex: 9, labelAr: 'رأس حربة', labelEn: 'ST', rolePos: 'FWD', nx: 0.5, ny: 0.17 },
  { slotIndex: 10, labelAr: 'جناح أيمن', labelEn: 'RW', rolePos: 'FWD', nx: 0.82, ny: 0.24 },
];

export const FORMATION_PRESETS: {
  id: string;
  nameAr: string;
  nameEn: string;
  coords: [number, number][];
}[] = [
  {
    id: '4-3-3',
    nameAr: '4-3-3 متوازن',
    nameEn: '4-3-3 Balanced',
    coords: [
      [50, 89],
      [16, 70],
      [37, 73],
      [63, 73],
      [84, 70],
      [50, 56],
      [28, 43],
      [72, 43],
      [18, 24],
      [50, 17],
      [82, 24],
    ],
  },
  {
    id: '4-4-2',
    nameAr: '4-4-2 كلاسيكي',
    nameEn: '4-4-2 Classic',
    coords: [
      [50, 89],
      [16, 71],
      [38, 74],
      [62, 74],
      [84, 71],
      [38, 52],
      [16, 45],
      [84, 45],
      [62, 52],
      [36, 20],
      [64, 20],
    ],
  },
  {
    id: '3-5-2',
    nameAr: '3-5-2 هجومي',
    nameEn: '3-5-2 Wingbacks',
    coords: [
      [50, 89],
      [26, 73],
      [50, 75],
      [74, 73],
      [86, 52],
      [50, 56],
      [14, 52],
      [67, 42],
      [33, 42],
      [38, 20],
      [62, 20],
    ],
  },
  {
    id: '4-2-3-1',
    nameAr: '4-2-3-1 سيطرة',
    nameEn: '4-2-3-1 Control',
    coords: [
      [50, 89],
      [16, 71],
      [38, 74],
      [62, 74],
      [84, 71],
      [38, 56],
      [62, 56],
      [50, 38],
      [20, 32],
      [50, 17],
      [80, 32],
    ],
  },
];

interface ClubRosterPlayerSeed {
  nameAr: string;
  nameEn: string;
  pos: ManagerPosition;
  num: number;
  ovrOffset: number;
}

// 18 Clubs × 16 Authentic Egyptian Premier League Players (11 Starters [1 GK + 4 DEF + 3 MID + 3 FWD] + 5 Bench)
// Strictly mutually exclusive across all 18 clubs (zero cross-club duplicates)
export const AUTHENTIC_CLUB_ROSTERS: Record<string, ClubRosterPlayerSeed[]> = {
  'al-ahly': [
    { nameAr: 'محمد الشناوي', nameEn: 'M. El-Shenawy', pos: 'GK', num: 1, ovrOffset: 3 },
    { nameAr: 'يحيى عطية الله', nameEn: 'Y. Attiat-Allah', pos: 'DEF', num: 21, ovrOffset: 1 },
    { nameAr: 'رامي ربيعة', nameEn: 'R. Rabia', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'ياسر إبراهيم', nameEn: 'Y. Ibrahim', pos: 'DEF', num: 6, ovrOffset: 0 },
    { nameAr: 'محمد هاني', nameEn: 'M. Hany', pos: 'DEF', num: 30, ovrOffset: 1 },
    { nameAr: 'مروان عطية', nameEn: 'M. Attia', pos: 'MID', num: 13, ovrOffset: 2 },
    { nameAr: 'إمام عاشور', nameEn: 'E. Ashour', pos: 'MID', num: 22, ovrOffset: 3 },
    { nameAr: 'أفشة', nameEn: 'M. Afsha', pos: 'MID', num: 19, ovrOffset: 0 },
    { nameAr: 'حسين الشحات', nameEn: 'H. El-Shahat', pos: 'FWD', num: 14, ovrOffset: 1 },
    { nameAr: 'وسام أبو علي', nameEn: 'W. Abou Ali', pos: 'FWD', num: 9, ovrOffset: 3 },
    { nameAr: 'طاهر محمد طاهر', nameEn: 'T. Mohamed', pos: 'FWD', num: 29, ovrOffset: 1 },
    { nameAr: 'مصطفى شوبير', nameEn: 'M. Shobeir', pos: 'GK', num: 31, ovrOffset: -1 },
    { nameAr: 'أشرف داري', nameEn: 'A. Dari', pos: 'DEF', num: 15, ovrOffset: 0 },
    { nameAr: 'أكرم توفيق', nameEn: 'A. Tawfik', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'كوكا', nameEn: 'A. Nabil Koka', pos: 'MID', num: 36, ovrOffset: 0 },
    { nameAr: 'رضا سليم', nameEn: 'R. Slim', pos: 'FWD', num: 12, ovrOffset: 0 },
  ],
  zamalek: [
    { nameAr: 'محمد عواد', nameEn: 'M. Awad', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'أحمد فتوح', nameEn: 'A. Fatouh', pos: 'DEF', num: 29, ovrOffset: 1 },
    { nameAr: 'محمود الونش', nameEn: 'M. El-Wensh', pos: 'DEF', num: 28, ovrOffset: 2 },
    { nameAr: 'حسام عبد المجيد', nameEn: 'H. Abdelmaguid', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'عمر جابر', nameEn: 'O. Gaber', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'نبيل دونجا', nameEn: 'N. Dunga', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'عبد الله السعيد', nameEn: 'A. El-Said', pos: 'MID', num: 19, ovrOffset: 2 },
    { nameAr: 'ناصر ماهر', nameEn: 'N. Maher', pos: 'MID', num: 22, ovrOffset: 0 },
    { nameAr: 'مصطفى شلبي', nameEn: 'M. Shalaby', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'سيف الدين الجزيري', nameEn: 'S. Jaziri', pos: 'FWD', num: 30, ovrOffset: 0 },
    { nameAr: 'أحمد زيزو', nameEn: 'A. Zizo', pos: 'FWD', num: 25, ovrOffset: 4 },
    { nameAr: 'محمد صبحي', nameEn: 'M. Sobhi', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'محمود بنتايك', nameEn: 'M. Bentayg', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'محمد شحاتة', nameEn: 'M. Shehata', pos: 'MID', num: 17, ovrOffset: 0 },
    { nameAr: 'زياد طارق', nameEn: 'Z. Tarek', pos: 'MID', num: 14, ovrOffset: -1 },
    { nameAr: 'ناصر منسي', nameEn: 'N. Mansi', pos: 'FWD', num: 9, ovrOffset: 0 },
  ],
  pyramids: [
    { nameAr: 'أحمد الشناوي', nameEn: 'A. El-Shenawy', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'محمد حمدي', nameEn: 'M. Hamdy', pos: 'DEF', num: 21, ovrOffset: 1 },
    { nameAr: 'علي جبر', nameEn: 'A. Gabr', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'أحمد سامي', nameEn: 'A. Samy', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'محمد الشيبي', nameEn: 'M. Chibi', pos: 'DEF', num: 15, ovrOffset: 2 },
    { nameAr: 'بلاتي توريه', nameEn: 'B. Toure', pos: 'MID', num: 24, ovrOffset: 1 },
    { nameAr: 'وليد الكرتي', nameEn: 'W. El-Karti', pos: 'MID', num: 18, ovrOffset: 2 },
    { nameAr: 'مهند لاشين', nameEn: 'M. Lasheen', pos: 'MID', num: 14, ovrOffset: 1 },
    { nameAr: 'رمضان صبحي', nameEn: 'R. Sobhi', pos: 'FWD', num: 10, ovrOffset: 2 },
    { nameAr: 'فيستون ماييلي', nameEn: 'F. Mayele', pos: 'FWD', num: 9, ovrOffset: 3 },
    { nameAr: 'مصطفى فتحي', nameEn: 'M. Fathi', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'شريف إكرامي', nameEn: 'S. Ekramy', pos: 'GK', num: 22, ovrOffset: -3 },
    { nameAr: 'أسامة جلال', nameEn: 'O. Galal', pos: 'DEF', num: 6, ovrOffset: 0 },
    { nameAr: 'إبراهيم عادل', nameEn: 'I. Adel', pos: 'MID', num: 30, ovrOffset: 2 },
    { nameAr: 'محمود صابر', nameEn: 'M. Saber', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'مروان حمدي', nameEn: 'M. Hamdy ST', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  'al-masry': [
    { nameAr: 'محمود جاد', nameEn: 'M. Gad', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'عمرو سعداوي', nameEn: 'A. Saadawy', pos: 'DEF', num: 3, ovrOffset: -1 },
    { nameAr: 'باهر المحمدي', nameEn: 'B. El-Mohamady', pos: 'DEF', num: 6, ovrOffset: 1 },
    { nameAr: 'محمد دبش', nameEn: 'M. Dabash', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'كريم العراقي', nameEn: 'K. El-Eraki', pos: 'DEF', num: 7, ovrOffset: 0 },
    { nameAr: 'محمود حمادة', nameEn: 'M. Hamada', pos: 'MID', num: 8, ovrOffset: 2 },
    { nameAr: 'خالد الغندور', nameEn: 'K. El-Ghandour', pos: 'MID', num: 10, ovrOffset: 1 },
    { nameAr: 'حسن علي', nameEn: 'H. Ali', pos: 'MID', num: 17, ovrOffset: 0 },
    { nameAr: 'ميدو جابر', nameEn: 'M. Gaber', pos: 'FWD', num: 14, ovrOffset: 1 },
    { nameAr: 'صلاح محسن', nameEn: 'S. Mohsen', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'فخر الدين بن يوسف', nameEn: 'F. Ben Youssef', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'عصام ثروت', nameEn: 'E. Tharwat', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'أحمد عيد', nameEn: 'A. Eid', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'حسين فيصل', nameEn: 'H. Faisal', pos: 'MID', num: 20, ovrOffset: 0 },
    { nameAr: 'سمير فكري', nameEn: 'S. Fekry', pos: 'MID', num: 22, ovrOffset: 0 },
    { nameAr: 'كريم بامبو', nameEn: 'K. Bambo', pos: 'FWD', num: 19, ovrOffset: 1 },
  ],
  ismaily: [
    { nameAr: 'أحمد عادل عبد المنعم', nameEn: 'A. Adel', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'محمد دسوقي', nameEn: 'M. Desouky', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'محمد نصر', nameEn: 'M. Nasr', pos: 'DEF', num: 5, ovrOffset: 0 },
    { nameAr: 'محمد عمار', nameEn: 'M. Ammar', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'عبد الكريم مصطفى', nameEn: 'A. Mostafa', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'عماد حمدي', nameEn: 'E. Hamdi', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'محمد بيومي', nameEn: 'M. Bayoumi', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'عبد الرحمن الدح', nameEn: 'A. El-Dah', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'إيريك تراوري', nameEn: 'E. Traore', pos: 'FWD', num: 7, ovrOffset: 1 },
    { nameAr: 'نادر فرج', nameEn: 'N. Farag', pos: 'FWD', num: 11, ovrOffset: 2 },
    { nameAr: 'خالد النبريصي', nameEn: 'K. El-Nebrisi', pos: 'FWD', num: 9, ovrOffset: 1 },
    { nameAr: 'كمال السيد', nameEn: 'K. El-Sayed', pos: 'GK', num: 22, ovrOffset: -2 },
    { nameAr: 'حاتم سكر', nameEn: 'H. Sokar', pos: 'DEF', num: 12, ovrOffset: -1 },
    { nameAr: 'محمد عبد السميع', nameEn: 'M. Abdel-Samie', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'علي الملواني', nameEn: 'A. El-Malawany', pos: 'MID', num: 18, ovrOffset: -1 },
    { nameAr: 'حسن صابر', nameEn: 'H. Saber', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  'ittihad-alex': [
    { nameAr: 'المهدي سليمان', nameEn: 'E. Soliman', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'سيف تقا', nameEn: 'S. Teka', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'محمود شبانة', nameEn: 'M. Shabana', pos: 'DEF', num: 4, ovrOffset: 1 },
    { nameAr: 'عبد الله بكري', nameEn: 'A. Bakry', pos: 'DEF', num: 24, ovrOffset: -1 },
    { nameAr: 'هشام صلاح', nameEn: 'H. Salah', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'مورو ساليفو', nameEn: 'M. Salifu', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'ناصر ناصر', nameEn: 'N. Nasser', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'كريم الديب', nameEn: 'K. El-Deeb', pos: 'MID', num: 7, ovrOffset: 2 },
    { nameAr: 'بنجامين بواتينج', nameEn: 'B. Boateng', pos: 'FWD', num: 17, ovrOffset: 1 },
    { nameAr: 'فادي فريد', nameEn: 'F. Farid', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'إيمانويل أبيه', nameEn: 'E. Apeh', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'عمرو خليل', nameEn: 'A. Khalil', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'إسلام أبو سليمة', nameEn: 'I. Abou Salima', pos: 'DEF', num: 5, ovrOffset: 0 },
    { nameAr: 'عمر الوحش', nameEn: 'O. El-Wahsh', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'عبد الغني محمد', nameEn: 'A. Ghani', pos: 'MID', num: 20, ovrOffset: 0 },
    { nameAr: 'عمرو جمعة', nameEn: 'A. Gomaa', pos: 'FWD', num: 18, ovrOffset: -1 },
  ],
  'modern-sport': [
    { nameAr: 'محمود جنش', nameEn: 'M. Gennesh', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'جوناثان نجويم', nameEn: 'J. Ngwem', pos: 'DEF', num: 3, ovrOffset: 1 },
    { nameAr: 'محمود مرعي', nameEn: 'M. Marei', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'خالد رضا', nameEn: 'K. Reda', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'باسم علي', nameEn: 'B. Ali', pos: 'DEF', num: 2, ovrOffset: -1 },
    { nameAr: 'غنام محمد', nameEn: 'G. Mohamed', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'علي زعزع', nameEn: 'A. Zazaa', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'محمد فاروق', nameEn: 'M. Farouk', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'أرنولد إيبا', nameEn: 'A. Eba', pos: 'FWD', num: 18, ovrOffset: 1 },
    { nameAr: 'أحمد عاطف', nameEn: 'A. Atef', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'عبد الكبير الوادي', nameEn: 'A. El-Ouadi', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'أحمد يحيى', nameEn: 'A. Yehia', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'علي الفيل', nameEn: 'A. El-Fil', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'محمد صادق', nameEn: 'M. Sadek', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'عمرو السيسي', nameEn: 'A. El-Sisi', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'إيبا نجوم', nameEn: 'I. Ngom', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  smouha: [
    { nameAr: 'الهاني سليمان', nameEn: 'H. Soliman', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'شريف رضا', nameEn: 'S. Reda', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'بركات حجاج', nameEn: 'B. Haggag', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'محمد ربيعة', nameEn: 'M. Rabia', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'ميدو مصطفى', nameEn: 'M. Mostafa', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'دوكو دودو', nameEn: 'D. Dodo', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'عمرو قلاوة', nameEn: 'A. Qalawa', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'صامويل أمادي', nameEn: 'S. Amadi', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'إسلام جابر', nameEn: 'I. Gaber', pos: 'FWD', num: 14, ovrOffset: 1 },
    { nameAr: 'حسام حسن', nameEn: 'H. Hassan', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'أبو بكر ليادي', nameEn: 'A. Liadi', pos: 'FWD', num: 17, ovrOffset: 1 },
    { nameAr: 'محمد أشرف', nameEn: 'M. Ashraf', pos: 'GK', num: 22, ovrOffset: -2 },
    { nameAr: 'طارق علاء', nameEn: 'T. Alaa', pos: 'DEF', num: 15, ovrOffset: -1 },
    { nameAr: 'كناريا', nameEn: 'M. Kanarya', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'أحمد خالد', nameEn: 'A. Khaled', pos: 'MID', num: 20, ovrOffset: 0 },
    { nameAr: 'مصطفى البدري', nameEn: 'M. El-Badry', pos: 'FWD', num: 11, ovrOffset: 0 },
  ],
  ceramica: [
    { nameAr: 'محمد بسام', nameEn: 'M. Bassam', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'خالد صبحي', nameEn: 'K. Sobhi', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'رجب نبيل', nameEn: 'R. Nabil', pos: 'DEF', num: 6, ovrOffset: 1 },
    { nameAr: 'أحمد بيكهام', nameEn: 'A. Beckham', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'أحمد هاني', nameEn: 'A. Hany', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'محمد توني', nameEn: 'M. Tony', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'أحمد القندوسي', nameEn: 'A. Kendouci', pos: 'MID', num: 10, ovrOffset: 3 },
    { nameAr: 'محمد إبراهيم', nameEn: 'M. Ibrahim', pos: 'MID', num: 20, ovrOffset: 2 },
    { nameAr: 'محمود زلاكة', nameEn: 'M. Zalaka', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'أحمد ياسر ريان', nameEn: 'A. Yasser Rayyan', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'فخري لاكاي', nameEn: 'F. Lakay', pos: 'FWD', num: 19, ovrOffset: 2 },
    { nameAr: 'علي الجابري', nameEn: 'A. El-Gabry', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'عبد الرحمن بودي', nameEn: 'A. Body', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'محمد عادل', nameEn: 'M. Adel', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'إسلام عيسى', nameEn: 'I. Issa', pos: 'MID', num: 15, ovrOffset: 1 },
    { nameAr: 'جون إيبوكا', nameEn: 'J. Ebuka', pos: 'FWD', num: 29, ovrOffset: 1 },
  ],
  enppi: [
    { nameAr: 'عبد العزيز البلعوطي', nameEn: 'A. El-Balouti', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'محمد حامد', nameEn: 'M. Hamed', pos: 'DEF', num: 3, ovrOffset: -1 },
    { nameAr: 'أحمد صبيحة', nameEn: 'A. Sabeha', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'أحمد كالوشا', nameEn: 'A. Kalosha', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'علي فوزي', nameEn: 'A. Fawzy', pos: 'DEF', num: 2, ovrOffset: 1 },
    { nameAr: 'مؤمن راضي', nameEn: 'M. Rady', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'زياد كمال', nameEn: 'Z. Kamal', pos: 'MID', num: 14, ovrOffset: 1 },
    { nameAr: 'رفيق كابو', nameEn: 'R. Kabou', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'مصطفى شكشك', nameEn: 'M. Shakshak', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'أحمد أمين أوفا', nameEn: 'A. Oufa', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'أحمد نادر حواش', nameEn: 'A. Hawash', pos: 'FWD', num: 17, ovrOffset: 1 },
    { nameAr: 'رضا السيد', nameEn: 'R. El-Sayed', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'سيف الخشاب', nameEn: 'S. El-Khashab', pos: 'DEF', num: 6, ovrOffset: 0 },
    { nameAr: 'مصطفى دويدار', nameEn: 'M. Dewidar', pos: 'MID', num: 12, ovrOffset: 0 },
    { nameAr: 'محمد شريف حتحوت', nameEn: 'M. Hathout', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'حسام غانم', nameEn: 'H. Ghanem', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  petrojet: [
    { nameAr: 'عمر صلاح', nameEn: 'O. Salah', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'محمود شديد', nameEn: 'M. Shedid', pos: 'DEF', num: 3, ovrOffset: -1 },
    { nameAr: 'هادي رياض', nameEn: 'H. Reyad', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'إسلام عبد اللاه', nameEn: 'I. Abdellah', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'أحمد بحبح', nameEn: 'A. Bahbah', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'حامد حمدان', nameEn: 'H. Hamdan', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'مصطفى الجمل', nameEn: 'M. El-Gamal', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'توفيق محمد', nameEn: 'T. Mohamed', pos: 'MID', num: 10, ovrOffset: 1 },
    { nameAr: 'إسلام هشام', nameEn: 'I. Hesham', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'جابرييل شيكودي', nameEn: 'G. Chicodi', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'رشاد المتولي', nameEn: 'R. El-Metwaly', pos: 'FWD', num: 7, ovrOffset: 1 },
    { nameAr: 'محمد خليفة', nameEn: 'M. Khalifa', pos: 'GK', num: 22, ovrOffset: -2 },
    { nameAr: 'أحمد غنيم', nameEn: 'A. Ghoneim', pos: 'DEF', num: 6, ovrOffset: 0 },
    { nameAr: 'محمد دودو', nameEn: 'M. Dodo', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'أدهم حامد', nameEn: 'A. Hamed', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'بدر موسى', nameEn: 'B. Moussa', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  'zed-fc': [
    { nameAr: 'علي لطفي', nameEn: 'A. Lotfi', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'إسلام عبد الله', nameEn: 'I. Abdallah', pos: 'DEF', num: 3, ovrOffset: -1 },
    { nameAr: 'محمد إسماعيل', nameEn: 'M. Ismail', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'أحمد طارق', nameEn: 'A. Tarek', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'علي جمال', nameEn: 'A. Gamal ZED', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'بيتر موتوموسي', nameEn: 'P. Mutumosi', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'أحمد عاطف قطة', nameEn: 'A. Qetta', pos: 'MID', num: 8, ovrOffset: 2 },
    { nameAr: 'مصطفى سعد ميسي', nameEn: 'M. Messi', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'عبد الرحمن البانوبي', nameEn: 'A. El-Banouby', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'شادي حسين', nameEn: 'S. Hussein', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'ديلسون كاموني', nameEn: 'D. Kamoni', pos: 'FWD', num: 19, ovrOffset: 1 },
    { nameAr: 'عمرو حسام', nameEn: 'A. Hossam ZED', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'أحمد سيد عبد النبي', nameEn: 'A. Abdel-Naby', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'مات ماجاسا', nameEn: 'M. Magassa', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'أحمد الصغيري', nameEn: 'A. El-Sagheiry', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'رأفت خليل', nameEn: 'R. Khalil', pos: 'FWD', num: 21, ovrOffset: 0 },
  ],
  'national-bank': [
    { nameAr: 'محمد أبو جبل', nameEn: 'M. Abou Gabal', pos: 'GK', num: 1, ovrOffset: 2 },
    { nameAr: 'إسحاق يعقوبو', nameEn: 'I. Yakubu', pos: 'DEF', num: 3, ovrOffset: 1 },
    { nameAr: 'سعيدو سيمبوري', nameEn: 'S. Simpore', pos: 'DEF', num: 6, ovrOffset: 1 },
    { nameAr: 'أحمد ياسين', nameEn: 'A. Yassin', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'محمد عبد الغني', nameEn: 'M. Abdel-Ghani', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'سيرجي أكا', nameEn: 'S. Aka', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'أحمد النادري', nameEn: 'A. El-Nadry', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'محمد هلال', nameEn: 'M. Helal', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'ياو أنور', nameEn: 'Y. Annor', pos: 'FWD', num: 11, ovrOffset: 2 },
    { nameAr: 'أسامة فيصل', nameEn: 'O. Faisal', pos: 'FWD', num: 9, ovrOffset: 3 },
    { nameAr: 'أحمد مدبولي', nameEn: 'A. Madbouly', pos: 'FWD', num: 7, ovrOffset: 1 },
    { nameAr: 'أحمد صبحي', nameEn: 'A. Sobhi', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'أمير مدحت', nameEn: 'A. Medhat', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'محمد فتحي', nameEn: 'M. Fathy', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'أحمد ربيع', nameEn: 'A. Rabie', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'محمد جريندو', nameEn: 'M. Grendo', pos: 'FWD', num: 19, ovrOffset: 1 },
  ],
  'haras-hodoud': [
    { nameAr: 'محمد فوزي', nameEn: 'M. Fawzi', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'أحمد شديد قناوي', nameEn: 'A. Kenawy', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'إبراهيم القاضي', nameEn: 'I. El-Qady', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'إسلام جمال', nameEn: 'I. Gamal', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'كريم يحيى', nameEn: 'K. Yehia', pos: 'DEF', num: 2, ovrOffset: -1 },
    { nameAr: 'إيزي إيميكا', nameEn: 'E. Emeka', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'مصطفى جمال', nameEn: 'M. Gamal', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'فوزي الحناوي', nameEn: 'F. El-Henawy', pos: 'MID', num: 10, ovrOffset: 1 },
    { nameAr: 'حازم محمد', nameEn: 'H. Mohamed', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'محمود ممدوح', nameEn: 'M. Mamdouh', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'محمود أوكا', nameEn: 'M. Oka', pos: 'FWD', num: 7, ovrOffset: 1 },
    { nameAr: 'محمود الزنفلي', nameEn: 'M. El-Zonfoly', pos: 'GK', num: 22, ovrOffset: -2 },
    { nameAr: 'مؤمن عوض', nameEn: 'M. Awadh', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'محمد روقا', nameEn: 'M. Roqa', pos: 'MID', num: 14, ovrOffset: 1 },
    { nameAr: 'عمر سافيولا', nameEn: 'O. Saviola', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'تريسور موفومبي', nameEn: 'T. Mofombi', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  'talaea-gaish': [
    { nameAr: 'محمد شعبان', nameEn: 'M. Shaaban', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'أحمد متعب', nameEn: 'A. Meteb', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'خالد سطوحي', nameEn: 'K. Sotouhy', pos: 'DEF', num: 4, ovrOffset: 1 },
    { nameAr: 'عمرو طارق', nameEn: 'A. Tarek', pos: 'DEF', num: 5, ovrOffset: 0 },
    { nameAr: 'أحمد زولا', nameEn: 'A. Zola', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'فريد شوقي', nameEn: 'F. Shawky', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'حميد ماو', nameEn: 'H. Mao', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'كريم طارق', nameEn: 'K. Tarek', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'أحمد سمير', nameEn: 'A. Samir', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'يسري وحيد', nameEn: 'Y. Wahid', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'جودوين شيكا', nameEn: 'G. Chika', pos: 'FWD', num: 17, ovrOffset: 1 },
    { nameAr: 'عمر رضوان', nameEn: 'O. Radwan', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'أحمد علاء', nameEn: 'A. Alaa', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'إسلام محارب', nameEn: 'I. Mohareb', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'مصطفى الخواجة', nameEn: 'M. El-Khawaga', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'أحمد الشيخ الصغير', nameEn: 'A. El-Sheikh Jr', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  pharco: [
    { nameAr: 'محمد سعيد شيكا', nameEn: 'M. Shika', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'عزمي غوما', nameEn: 'A. Guma', pos: 'DEF', num: 3, ovrOffset: -1 },
    { nameAr: 'أحمد عوض', nameEn: 'A. Awad', pos: 'DEF', num: 4, ovrOffset: 1 },
    { nameAr: 'ياسين مرعي', nameEn: 'Y. Marei', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'جيفرسون إنكادا', nameEn: 'J. Encada', pos: 'DEF', num: 2, ovrOffset: 1 },
    { nameAr: 'محمود جهاد', nameEn: 'M. Gehad', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'أحمد البحراوي', nameEn: 'A. El-Bahrawy', pos: 'MID', num: 8, ovrOffset: 0 },
    { nameAr: 'أحمد شريف', nameEn: 'A. Sherif', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'شكري نجيب', nameEn: 'S. Naguib', pos: 'FWD', num: 14, ovrOffset: 1 },
    { nameAr: 'عمرو جمال', nameEn: 'A. Gamal', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'وليد فرج', nameEn: 'W. Farag', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'نديم', nameEn: 'Nadeem', pos: 'GK', num: 22, ovrOffset: -2 },
    { nameAr: 'جابر كامل', nameEn: 'G. Kamel', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'محمد فخري', nameEn: 'M. Fakhry', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'كينغسلي سوكاري', nameEn: 'K. Sokari', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'سيف تيري', nameEn: 'S. Terry', pos: 'FWD', num: 19, ovrOffset: 1 },
  ],
  'el-gouna': [
    { nameAr: 'صبحي سليمان', nameEn: 'S. Soliman', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'كمال أبو الفتوح', nameEn: 'K. Abou El-Fotouh', pos: 'DEF', num: 2, ovrOffset: -1 },
    { nameAr: 'أحمد حسام', nameEn: 'A. Hossam', pos: 'DEF', num: 5, ovrOffset: 1 },
    { nameAr: 'أحمد العش', nameEn: 'A. El-Esh', pos: 'DEF', num: 4, ovrOffset: 0 },
    { nameAr: 'أليو جاتا', nameEn: 'A. Jatta', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'نور السيد', nameEn: 'N. El-Sayed', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'رضا صلاح', nameEn: 'R. Salah', pos: 'MID', num: 10, ovrOffset: 1 },
    { nameAr: 'مازن ياسر', nameEn: 'M. Yasser', pos: 'MID', num: 14, ovrOffset: 0 },
    { nameAr: 'أيمن موكا', nameEn: 'A. Moka', pos: 'FWD', num: 11, ovrOffset: 1 },
    { nameAr: 'أرنو راندريانانتيناينا', nameEn: 'Arnaud', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'سيف شيكا', nameEn: 'S. Shika', pos: 'FWD', num: 7, ovrOffset: 1 },
    { nameAr: 'أحمد مسعود', nameEn: 'A. Masoud', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'أحمد رضا', nameEn: 'A. Reda', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'بلال السيد', nameEn: 'B. El-Sayed', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'حافظ إبراهيم', nameEn: 'H. Ibrahim', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'تولولوب أوجو', nameEn: 'T. Ojo', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
  'ghazl-mahalla': [
    { nameAr: 'أحمد النفراوي', nameEn: 'A. El-Nafrawy', pos: 'GK', num: 1, ovrOffset: 1 },
    { nameAr: 'يحيى زكريا', nameEn: 'Y. Zakaria', pos: 'DEF', num: 3, ovrOffset: 0 },
    { nameAr: 'عمرو الجزار', nameEn: 'A. El-Gazzar', pos: 'DEF', num: 4, ovrOffset: 1 },
    { nameAr: 'أحمد حكم', nameEn: 'A. Hakam', pos: 'DEF', num: 5, ovrOffset: 0 },
    { nameAr: 'أسامة النجار', nameEn: 'O. El-Naggar', pos: 'DEF', num: 2, ovrOffset: 0 },
    { nameAr: 'موريس توري', nameEn: 'M. Toure', pos: 'MID', num: 6, ovrOffset: 1 },
    { nameAr: 'حميدو فتاو', nameEn: 'H. Fatawu', pos: 'MID', num: 8, ovrOffset: 1 },
    { nameAr: 'أحمد الشيخ', nameEn: 'A. El-Sheikh', pos: 'MID', num: 10, ovrOffset: 2 },
    { nameAr: 'رجب عمران', nameEn: 'R. Omran', pos: 'FWD', num: 14, ovrOffset: 1 },
    { nameAr: 'عبده يحيى', nameEn: 'A. Yehia', pos: 'FWD', num: 9, ovrOffset: 2 },
    { nameAr: 'محمد بن حمودة', nameEn: 'M. Ben Hammouda', pos: 'FWD', num: 11, ovrOffset: 2 },
    { nameAr: 'عمر شعبان', nameEn: 'O. Shaaban', pos: 'GK', num: 16, ovrOffset: -2 },
    { nameAr: 'محمد أشرف بكري', nameEn: 'M. Bakry', pos: 'DEF', num: 12, ovrOffset: 0 },
    { nameAr: 'خالد الإخميمي', nameEn: 'K. El-Ekhmimy', pos: 'MID', num: 15, ovrOffset: 0 },
    { nameAr: 'إبراهيم حسن', nameEn: 'I. Hassan', pos: 'MID', num: 18, ovrOffset: 0 },
    { nameAr: 'حسام إيفونا', nameEn: 'H. Evouna', pos: 'FWD', num: 19, ovrOffset: 0 },
  ],
};

export function buildQuestionForPlayer(
  p: ManagerPlayer
): NonNullable<ManagerPlayer['pendingQuestion']> {
  if (!p.starter) {
    return {
      id: `q-playtime-${p.id}`,
      type: 'playtime',
      promptAr: 'طب أنا عايز ألعب يا كابتن.. فرصتي إيه في التشكيلة الأساسية؟',
      promptEn: 'Coach, I want minutes on the pitch — when do I start?',
      options: [
        {
          id: 'promise_sub',
          labelAr: 'هتنزل بديل النهاردة وأعتمد عليك في الهجوم',
          labelEn: 'You will come off the bench today as an impact sub',
          moraleDelta: 8,
          sharpnessDelta: 4,
          instruction: 'join_attack',
          replyAr: 'تمام يا كابتن، أنا جاهز على الخط وأول ما تشاورلي هنزل أحسمها.',
          replyEn: 'Got it boss, I will be ready on the touchline to make an impact.',
        },
        {
          id: 'work_training',
          labelAr: 'اثبت نفسك في التقسيمة والأساسي مفتوح للجميع',
          labelEn: 'Prove yourself in today scrimmage and the spot is yours',
          moraleDelta: 4,
          sharpnessDelta: 7,
          replyAr: 'تحدي مقبول يا كابتن، هتشوف مجهودي في التدريب.',
          replyEn: 'Challenge accepted Coach, watch me work in the scrimmage.',
        },
      ],
    };
  }
  if (p.yellowCard) {
    return {
      id: `q-card-${p.id}`,
      type: 'card_caution',
      promptAr: 'معايا إنذار أصفر يا كابتن.. ألعب بحذر ولا أستمر في الضغط؟',
      promptEn: 'I am on a yellow card Coach — ease off tackles or keep pressing?',
      options: [
        {
          id: 'ease_up',
          labelAr: 'هدي اللعب وابتعد عن الالتحامات القوية',
          labelEn: 'Ease tackles and stay disciplined to avoid a red card',
          moraleDelta: 5,
          sharpnessDelta: 3,
          instruction: 'ease_tackles',
          replyAr: 'حاضر يا كابتن، هركز على التمركز ومش هدي الحكم فرصة للطرد.',
          replyEn: 'Understood Coach, smart positioning and no reckless tackles.',
        },
        {
          id: 'stay_fierce',
          labelAr: 'استمر بالضغط العالي واكسب الكرات المشتركة',
          labelEn: 'Keep pressing high and win the second balls',
          moraleDelta: 2,
          sharpnessDelta: 6,
          instruction: 'press_high',
          replyAr: 'تحت أمرك يا كابتن، هضغط بذكاء وبكل حماس.',
          replyEn: 'Yes boss, smart high press with full intensity.',
        },
      ],
    };
  }
  return {
    id: `q-role-${p.id}`,
    type: 'role',
    promptAr:
      p.position === 'DEF'
        ? 'طب أنا أروح فين يا كابتن؟ أثبت ورا ولا أتقدم مع الهجمة؟'
        : p.position === 'MID'
        ? 'طب أنا أروح فين يا كابتن؟ أضغط عالي ولا أغطي نص الملعب؟'
        : 'طب أنا أروح فين يا كابتن؟ أثبت في الصندوق ولا أسقط أستلم؟',
    promptEn:
      'Where should I position myself on the pitch today, Coach?',
    options: [
      {
        id: 'attack_role',
        labelAr: 'تقدم في العمق وشارك في الهجمات والمرتدات',
        labelEn: 'Push forward and join every attacking transition',
        moraleDelta: 6,
        sharpnessDelta: 4,
        instruction: 'join_attack',
        replyAr: 'فهمت يا كابتن، هخترق من المساحات وأزيد هجومياً.',
        replyEn: 'Clear Coach, I will attack the half-spaces right away.',
      },
      {
        id: 'hold_role',
        labelAr: 'التزم بمكانك وراقب مفتاح لعب الخصم',
        labelEn: 'Hold position & tightly mark their playmaker',
        moraleDelta: 5,
        sharpnessDelta: 5,
        instruction: p.position === 'DEF' ? 'stay_back' : 'tight_mark',
        replyAr: 'حاضر يا كابتن، مش هسيب منطقتي ولا مساحة للخصم.',
        replyEn: 'Locked in Coach, zero space behind me.',
      },
    ],
  };
}

export function assignInitialSquadQuestions(squad: ManagerPlayer[]): ManagerPlayer[] {
  let assignedRole = false;
  let assignedBench = false;
  return squad.map((p): ManagerPlayer => {
    if (p.pendingQuestion) return p;
    if (p.starter && (p.position === 'MID' || p.position === 'DEF') && !assignedRole) {
      assignedRole = true;
      return { ...p, pendingQuestion: buildQuestionForPlayer(p) };
    }
    if (!p.starter && !assignedBench) {
      assignedBench = true;
      return { ...p, pendingQuestion: buildQuestionForPlayer(p) };
    }
    return p;
  });
}

export function getSearchableLeaguePlayers(
  excludeClubId?: string
): ManagerTransferTarget[] {
  const list: ManagerTransferTarget[] = [];
  const personalities: ManagerTransferTarget['personality'][] = [
    'ambitious',
    'loyal',
    'mercenary',
  ];

  for (const club of EGYPTIAN_CLUBS) {
    if (excludeClubId && club.id === excludeClubId) continue;
    const roster = AUTHENTIC_CLUB_ROSTERS[club.id];
    if (!roster) continue;
    const baseRating = Math.max(66, Math.min(86, club.rating - 2));
    roster.forEach((seed, idx) => {
      const rating = Math.max(66, Math.min(91, baseRating + seed.ovrOffset));
      const askingPrice = Math.round((rating * 3.15 + (club.tier === 'elite' ? 25 : 0)) * 1000);
      const desiredSalary = Math.max(25_000, Math.round(rating * 620));
      list.push({
        id: `mkt-${club.id}-${idx}`,
        nameAr: seed.nameAr,
        nameEn: seed.nameEn,
        position: seed.pos,
        clubId: club.id,
        clubNameAr: club.nameAr,
        clubNameEn: club.nameEn,
        rating,
        askingPrice,
        desiredSalary,
        currentWage: Math.max(18_000, Math.round(desiredSalary * 0.72)),
        releaseClauseM: Math.max(4, Math.round((rating - 60) * 0.6)),
        personality: personalities[(idx + club.nameEn.length) % personalities.length],
      });
    });
  }
  return list.sort((a, b) => b.rating - a.rating);
}

export const MANAGER_TRANSFER_TARGETS: ManagerTransferTarget[] =
  getSearchableLeaguePlayers().slice(0, 12);

export const MANAGER_PRESS_CHOICES: ManagerPressChoice[] = [
  {
    id: 'praise_team',
    labelAr: 'أشيد بالروح القتالية للاعبين وأعد الجماهير بالأفضل',
    labelEn: 'Praise the squad fighting spirit and promise even more',
    spiritDelta: 7,
    confidenceDelta: 4,
    replyAr: 'ارتفعت الروح المعنوية في غرفة الملابس وزادت ثقة الجماهير.',
    replyEn: 'Dressing room morale lifted and supporters rallied behind you.',
  },
  {
    id: 'tactical_focus',
    labelAr: 'المباراة كشفت نقاطاً تكتيكية سنعالجها في التدريب السري',
    labelEn: 'We spotted tactical details to sharpen in secret training',
    spiritDelta: 2,
    confidenceDelta: 7,
    replyAr: 'مجلس الإدارة رحّب باحترافيتك وتحليلك الواقعي للأداء.',
    replyEn: 'The board praised your composed tactical accountability.',
  },
  {
    id: 'demand_more',
    labelAr: 'لن أقبل بأقل من القمة وعلى الجميع مضاعفة المجهود',
    labelEn: 'Top honors are mandatory — everyone must double their effort',
    spiritDelta: -2,
    confidenceDelta: 8,
    replyAr: 'الإدارة أعجبت بصرامتك لكن بعض اللاعبين شعروا بضغط إضافي.',
    replyEn: 'Board loved the ambition, though a few players felt extra pressure.',
  },
];

export function buildSquadForClub(clubId: string): ManagerPlayer[] {
  const club = EGYPTIAN_CLUBS.find((c) => c.id === clubId) || EGYPTIAN_CLUBS[0];
  const baseRating = Math.max(66, Math.min(86, club.rating - 2));
  const seeds =
    AUTHENTIC_CLUB_ROSTERS[club.id] || AUTHENTIC_CLUB_ROSTERS['al-ahly'];

  const rawSquad: ManagerPlayer[] = seeds.map((tpl, idx): ManagerPlayer => {
    const rating = Math.max(64, Math.min(92, baseRating + tpl.ovrOffset));
    const val = Math.round(rating * 3.4) * 1000;
    const isStarter = idx < 11;
    const slotDef = FORMATION_SLOTS[idx] || FORMATION_SLOTS[0];
    const aptitude = Math.min(
      0.95,
      Math.max(0.55, Number((0.62 + (tpl.ovrOffset + 3) * 0.04 + (idx % 3) * 0.03).toFixed(2)))
    );
    return {
      id: `mgr-${club.id}-${idx}`,
      nameAr: tpl.nameAr,
      nameEn: tpl.nameEn,
      position: tpl.pos,
      number: tpl.num,
      slotIndex: isStarter ? idx : -1,
      pitchX: isStarter ? Math.round(slotDef.nx * 100) : 50,
      pitchY: isStarter ? Math.round(slotDef.ny * 100) : 50,
      rating,
      baseValue: val,
      marketValue: val,
      stamina: 94,
      sharpness: 82,
      morale: 78,
      goals: 0,
      assists: 0,
      formScore: 7,
      injury: 'healthy' as const,
      injuryDaysLeft: 0,
      yellowCard: false,
      redCard: false,
      starter: isStarter,
      kickTaker: idx >= 8 && idx <= 10,
      instruction: 'default',
      aptitude,
      pendingQuestion: null,
    };
  });

  return assignInitialSquadQuestions(rawSquad);
}

export interface ManagerInitialOffer {
  clubId: string;
  offeredBudget: number;
  contractYears: number;
  salaryWeekly: number;
  objectiveAr: string;
  objectiveEn: string;
  pitchAr: string;
  pitchEn: string;
}

export const STARTER_MANAGER_MAX_RATING = 68;

export const MANAGER_INITIAL_OFFERS: ManagerInitialOffer[] = [
  {
    clubId: 'ghazl-mahalla',
    offeredBudget: 440_000,
    contractYears: 2,
    salaryWeekly: 28_000,
    objectiveAr: 'البقاء في الدوري الممتاز وبناء فريق شاب مقاتل',
    objectiveEn: 'Avoid relegation and build a gritty underdog squad',
    pitchAr: 'تحدي البداية من القاع مع جماهير المحلة المتعطشة للانتصارات',
    pitchEn: 'Authentic underdog challenge with passionate Mahalla supporters',
  },
  {
    clubId: 'el-gouna',
    offeredBudget: 460_000,
    contractYears: 2,
    salaryWeekly: 30_000,
    objectiveAr: 'ضمان البقاء مبكراً وتقديم كرة جماعية منظمة',
    objectiveEn: 'Secure survival early with disciplined team football',
    pitchAr: 'نادٍ طموح بميزانية محدودة يبحث عن مدرب يصنع الفارق بالتكتيك',
    pitchEn: 'Modest squad seeking a sharp tactician to upset the giants',
  },
  {
    clubId: 'pharco',
    offeredBudget: 480_000,
    contractYears: 2,
    salaryWeekly: 32_000,
    objectiveAr: 'الابتعاد عن صراع الهبوط والوصول لوسط الجدول',
    objectiveEn: 'Climb away from relegation into comfortable mid-table',
    pitchAr: 'فرصة لإثبات قدراتك التدريبية مع نادٍ يبدأ من الصفر',
    pitchEn: 'Prove your tactical credentials starting from a smaller club',
  },
  {
    clubId: 'talaea-gaish',
    offeredBudget: 490_000,
    contractYears: 2,
    salaryWeekly: 34_000,
    objectiveAr: 'تحقيق مركز آمن والاعتماد على المرتدات السريعة',
    objectiveEn: 'Finish safely in mid-table using disciplined transitions',
    pitchAr: 'تشكيلة منضبطة بدنياً تنتظر توظيفك التكتيكي داخل الملعب',
    pitchEn: 'Disciplined roster waiting for your tactical structure',
  },
  {
    clubId: 'haras-hodoud',
    offeredBudget: 470_000,
    contractYears: 2,
    salaryWeekly: 33_000,
    objectiveAr: 'خطف نقاط الكبار والبقاء بين أندية الممتاز',
    objectiveEn: 'Take points off big clubs and retain top-flight status',
    pitchAr: 'رحلة صعبة ومثيرة في الإسكندرية لإسقاط الأندية الكبرى',
    pitchEn: 'Gritty challenge in Alexandria to outsmart elite clubs',
  },
  {
    clubId: 'national-bank',
    offeredBudget: 510_000,
    contractYears: 2,
    salaryWeekly: 36_000,
    objectiveAr: 'تثبيت الأقدام في منتصف الجدول قبل الصعود للأندية الكبرى',
    objectiveEn: 'Establish mid-table stability before earning bigger offers',
    pitchAr: 'نقطة انطلاق مثالية لمدرب صاعد يريد لفت أنظار الكبار',
    pitchEn: 'Ideal stepping-stone club for an ambitious rising manager',
  },
];

export function createInitialManagerCareer(clubId: string): ManagerCareerState {
  const club = EGYPTIAN_CLUBS.find((c) => c.id === clubId) || EGYPTIAN_CLUBS.find((c) => c.id === 'ghazl-mahalla') || EGYPTIAN_CLUBS[0];
  const squad = buildSquadForClub(club.id);
  const offer = MANAGER_INITIAL_OFFERS.find((o) => o.clubId === club.id);

  return {
    clubId: club.id,
    managerName: '',
    onboardingCompleted: false,
    seasonNumber: 1,
    matchday: 1,
    restDaysRemaining: 0,
    budget: offer?.offeredBudget ?? 460_000,
    teamSpirit: 74,
    boardConfidence: 74,
    playStyle: 'balanced',
    teamMentality: 'balanced',
    defensiveLine: 'normal',
    pressingIntensity: 'medium',
    pitchWidth: 'balanced',
    tempo: 'calm',
    passingStyle: 'mixed',
    activeCompetition: 'league',
    boardObjectiveAr:
      offer?.objectiveAr ??
      'إنهاء الدوري في المربع الذهبي والتأهل لنصف نهائي الكأس',
    boardObjectiveEn:
      offer?.objectiveEn ??
      'Finish Top 4 in the League & reach Cup Semifinals',
    secretTrainingCampActive: false,
    secretTacticsCampActive: false,
    opponentAnalysisActive: false,
    transferWindow: 'closed',
    transfersSignedThisWindow: 0,
    lastWindowClosedMatchday: 0,
    scrimmageFocusType: 'pressing',
    trainingNoteAr: 'ضغط متوازن وتقسيمة تحضيرية بين الأساسيين والبدلاء',
    trainingNoteEn: 'Balanced pressing and squad scrimmage',
    squad,
    competitions: {
      leaguePoints: 0,
      leaguePlayed: 0,
      leagueWon: 0,
      leagueDraw: 0,
      leagueLost: 0,
      leagueRank: 8,
      cupStage: 'qf',
      superCupStage: 'available',
      leagueCupStage: 'qf',
    },
    trophies: [],
    performanceLog: [],
    chatLog: [
      {
        id: 'welcome-assist',
        sender: 'assistant',
        authorNameAr: 'المدرب المساعد',
        authorNameEn: 'Assistant Coach',
        textAr: `أهلاً بك في القيادة الفنية لنادي ${club.nameAr}! اللاعبون في انتظار تعليماتك على خط التماس.`,
        textEn: `Welcome to ${club.nameEn}! The squad is awaiting your tactical orders.`,
        timestamp: Date.now(),
      },
    ],
    pendingClubOffer: null,
    signedMarketPlayerIds: [],
    activeTraining: null,
    seasonEndedOfferUnlocked: false,
    thousandsUnifiedV1: true,
    leagueSchedule: generateManagerDoubleRoundRobinSchedule(),
    leagueStandings: createInitialManagerStandings(),
    leagueScorers: buildInitialManagerLeagueScorers(club.id, squad),
    pendingSeasonAwards: null,
  };
}

export function generateManagerDoubleRoundRobinSchedule(): [string, string][][] {
  // Deterministic 18-club Berger round-robin so every club faces all 17 opponents once in rounds 1..17
  // and once more (reversed home/away) in rounds 18..34 in exact sequential order.
  const ids = EGYPTIAN_CLUBS.map((c) => c.id);
  const n = ids.length; // 18
  const roundsCount = n - 1; // 17
  const half = n / 2; // 9
  const firstLeg: [string, string][][] = [];

  const fixed = ids[0];
  const rotating = ids.slice(1);

  for (let r = 0; r < roundsCount; r++) {
    const roundMatches: [string, string][] = [];
    const firstOpponent = rotating[0];
    roundMatches.push(
      r % 2 === 0 ? [fixed, firstOpponent] : [firstOpponent, fixed]
    );
    for (let i = 1; i < half; i++) {
      const teamA = rotating[i];
      const teamB = rotating[rotating.length - i];
      roundMatches.push((r + i) % 2 === 0 ? [teamA, teamB] : [teamB, teamA]);
    }
    firstLeg.push(roundMatches);
    const last = rotating.pop()!;
    rotating.unshift(last);
  }

  const secondLeg: [string, string][][] = firstLeg.map((round) =>
    round.map(([home, away]): [string, string] => [away, home])
  );

  return [...firstLeg, ...secondLeg];
}

export function createInitialManagerStandings(): ManagerLeagueRow[] {
  return EGYPTIAN_CLUBS.map((c) => ({
    clubId: c.id,
    played: 0,
    won: 0,
    draw: 0,
    lost: 0,
    goalsFor: 0,
    goalsAgainst: 0,
    points: 0,
  }));
}

export function sortManagerStandings(
  rows: ManagerLeagueRow[]
): ManagerLeagueRow[] {
  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  return [...rows].sort((a, b) => {
    if (b.points !== a.points) return b.points - a.points;
    const gdA = a.goalsFor - a.goalsAgainst;
    const gdB = b.goalsFor - b.goalsAgainst;
    if (gdB !== gdA) return gdB - gdA;
    if (b.goalsFor !== a.goalsFor) return b.goalsFor - a.goalsFor;
    const ratA = clubMap.get(a.clubId)?.rating ?? 60;
    const ratB = clubMap.get(b.clubId)?.rating ?? 60;
    return ratB - ratA;
  });
}

export function getScheduledManagerOpponentId(
  schedule: [string, string][][] | undefined,
  matchday: number,
  userClubId: string
): string {
  const safeRoundIdx = Math.max(0, Math.min(33, matchday - 1));
  const round = schedule?.[safeRoundIdx];
  if (round) {
    const match = round.find(([a, b]) => a === userClubId || b === userClubId);
    if (match) {
      return match[0] === userClubId ? match[1] : match[0];
    }
  }
  const others = EGYPTIAN_CLUBS.filter((c) => c.id !== userClubId);
  return others[safeRoundIdx % Math.max(1, others.length)]?.id || EGYPTIAN_CLUBS[0].id;
}

export function buildInitialManagerLeagueScorers(
  userClubId: string,
  userSquad: ManagerPlayer[]
): ManagerLeagueScorer[] {
  const list: ManagerLeagueScorer[] = [];
  for (const club of EGYPTIAN_CLUBS) {
    if (club.id === userClubId) {
      for (const p of userSquad) {
        list.push({
          playerId: p.id,
          nameAr: p.nameAr,
          nameEn: p.nameEn,
          clubId: club.id,
          position: p.position,
          rating: p.rating,
          goals: p.goals || 0,
          assists: p.assists || 0,
          cleanSheets: 0,
        });
      }
      continue;
    }
    const baseRating = Math.max(66, Math.min(86, club.rating - 2));
    const seeds = AUTHENTIC_CLUB_ROSTERS[club.id] || [];
    seeds.forEach((seed, idx) => {
      const rating = Math.max(64, Math.min(92, baseRating + seed.ovrOffset));
      list.push({
        playerId: `ls-${club.id}-${idx}`,
        nameAr: seed.nameAr,
        nameEn: seed.nameEn,
        clubId: club.id,
        position: seed.pos,
        rating,
        goals: 0,
        assists: 0,
        cleanSheets: 0,
      });
    });
  }
  return list;
}

export function syncUserSquadWithLeagueScorers(
  scorers: ManagerLeagueScorer[],
  userClubId: string,
  userSquad: ManagerPlayer[]
): ManagerLeagueScorer[] {
  const cleanSheetMap = new Map(
    scorers
      .filter((s) => s.clubId === userClubId)
      .map((s) => [s.playerId, s.cleanSheets])
  );
  const others = scorers.filter((s) => s.clubId !== userClubId);
  const userEntries: ManagerLeagueScorer[] = userSquad.map((p) => ({
    playerId: p.id,
    nameAr: p.nameAr,
    nameEn: p.nameEn,
    clubId: userClubId,
    position: p.position,
    rating: p.rating,
    goals: p.goals,
    assists: p.assists,
    cleanSheets: cleanSheetMap.get(p.id) || 0,
  }));
  return [...userEntries, ...others];
}

const AI_CLUB_MANAGERS: Record<string, { ar: string; en: string }> = {
  'al-ahly': { ar: 'مارسيل كولر', en: 'M. Koller' },
  zamalek: { ar: 'جوزيه جوميز', en: 'J. Gomes' },
  pyramids: { ar: 'كرونسلاف يورتشيتش', en: 'K. Jurcic' },
  'al-masry': { ar: 'علي ماهر', en: 'Ali Maher' },
  ismaily: { ar: 'حمد إبراهيم', en: 'H. Ibrahim' },
  'ittihad-alex': { ar: 'بابا فاسيليو', en: 'P. Vassiliou' },
  'modern-sport': { ar: 'طلعت يوسف', en: 'T. Youssef' },
  smouha: { ar: 'أحمد سامي', en: 'A. Samy' },
  ceramica: { ar: 'أيمن الرمادي', en: 'A. El-Ramady' },
  enppi: { ar: 'سيد ياسين', en: 'S. Yassin' },
  petrojet: { ar: 'سيد عيد', en: 'S. Eid' },
  'zed-fc': { ar: 'مجدي عبد العاطي', en: 'M. Abdel-Aaty' },
  'national-bank': { ar: 'طارق مصطفى', en: 'T. Mostafa' },
  'haras-hodoud': { ar: 'محمد يوسف', en: 'M. Youssef' },
  'talaea-gaish': { ar: 'عبد الحميد بسيوني', en: 'A. Basyouni' },
  pharco: { ar: 'أحمد خطاب', en: 'A. Khattab' },
  'el-gouna': { ar: 'علاء عبد العال', en: 'A. Abdel-Aal' },
  'ghazl-mahalla': { ar: 'شوقي غريب', en: 'S. Gharib' },
};

export function advanceManagerLeagueRound(params: {
  standings: ManagerLeagueRow[];
  schedule: [string, string][][];
  scorers: ManagerLeagueScorer[];
  matchday: number;
  userClubId: string;
  opponentClubId: string;
  userScore: number;
  oppScore: number;
  userGoalScorerIds: string[];
  userMvpId?: string;
}): {
  nextStandings: ManagerLeagueRow[];
  nextScorers: ManagerLeagueScorer[];
  userRank: number;
} {
  const {
    standings,
    schedule,
    scorers,
    matchday,
    userClubId,
    opponentClubId,
    userScore,
    oppScore,
    userGoalScorerIds,
    userMvpId,
  } = params;

  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));
  const rows = standings.map((r) => ({ ...r }));
  const rowMap = new Map(rows.map((r) => [r.clubId, r]));
  const nextScorers = scorers.map((s) => ({ ...s }));

  const creditClubGoals = (
    clubId: string,
    goalsCount: number,
    concededCount: number,
    explicitIds?: string[]
  ) => {
    const clubPlayers = nextScorers.filter((s) => s.clubId === clubId);
    if (concededCount === 0) {
      const gk =
        clubPlayers.find((p) => p.position === 'GK') ||
        clubPlayers[0];
      if (gk) gk.cleanSheets += 1;
    }
    if (goalsCount <= 0) return;
    const attackers = clubPlayers.filter(
      (p) => p.position === 'FWD' || p.position === 'MID'
    );
    const pool = attackers.length > 0 ? attackers : clubPlayers;
    if (pool.length === 0) return;

    for (let g = 0; g < goalsCount; g++) {
      let picked: ManagerLeagueScorer | undefined;
      const explicitId = explicitIds?.[g];
      if (explicitId) {
        picked = clubPlayers.find((p) => p.playerId === explicitId);
      }
      if (!picked) {
        // Weighted pick favoring top-rated forwards so a realistic Golden Boot race emerges
        const sortedPool = [...pool].sort((a, b) => b.rating - a.rating);
        const topPickRoll = Math.random();
        picked =
          topPickRoll < 0.42
            ? sortedPool[0]
            : topPickRoll < 0.72
            ? sortedPool[Math.min(1, sortedPool.length - 1)]
            : sortedPool[Math.floor(Math.random() * sortedPool.length)];
      }
      if (picked) {
        picked.goals += 1;
        const assisterCandidates = pool.filter((p) => p.playerId !== picked!.playerId);
        if (assisterCandidates.length > 0) {
          const assistPick =
            assisterCandidates[Math.floor(Math.random() * assisterCandidates.length)];
          assistPick.assists += 1;
        }
      }
    }
  };

  // 1. Record User Match Result (Win = 3 pts, Draw = 1 pt, Loss = 0 pts)
  const uRow = rowMap.get(userClubId);
  const oRow = rowMap.get(opponentClubId);
  if (uRow && oRow) {
    uRow.played += 1;
    oRow.played += 1;
    uRow.goalsFor += userScore;
    uRow.goalsAgainst += oppScore;
    oRow.goalsFor += oppScore;
    oRow.goalsAgainst += userScore;

    if (userScore > oppScore) {
      uRow.won += 1;
      uRow.points += 3;
      oRow.lost += 1;
    } else if (userScore === oppScore) {
      uRow.draw += 1;
      uRow.points += 1;
      oRow.draw += 1;
      oRow.points += 1;
    } else {
      oRow.won += 1;
      oRow.points += 3;
      uRow.lost += 1;
    }
  }

  const fallbackExplicit =
    userGoalScorerIds.length > 0
      ? userGoalScorerIds
      : userMvpId && userScore > 0
      ? [userMvpId]
      : undefined;
  creditClubGoals(userClubId, userScore, oppScore, fallbackExplicit);
  creditClubGoals(opponentClubId, oppScore, userScore);

  // 2. Simulate all other 8 fixtures in the exact same matchday round
  const roundIdx = Math.max(0, Math.min(33, matchday - 1));
  const roundFixtures = schedule[roundIdx] || [];
  const otherMatches = roundFixtures.filter(
    ([a, b]) =>
      a !== userClubId &&
      b !== userClubId &&
      a !== opponentClubId &&
      b !== opponentClubId
  );

  const pairsToSim: [string, string][] =
    otherMatches.length > 0
      ? otherMatches
      : (() => {
          const rem = EGYPTIAN_CLUBS.map((c) => c.id).filter(
            (id) => id !== userClubId && id !== opponentClubId
          );
          const list: [string, string][] = [];
          for (let i = 0; i + 1 < rem.length; i += 2) {
            list.push([rem[i], rem[i + 1]]);
          }
          return list;
        })();

  for (const [idA, idB] of pairsToSim) {
    const rowA = rowMap.get(idA);
    const rowB = rowMap.get(idB);
    const clubA = clubMap.get(idA);
    const clubB = clubMap.get(idB);
    if (!rowA || !rowB || !clubA || !clubB) continue;

    const edge = (clubA.rating - clubB.rating) / 10;
    const gA = Math.max(
      0,
      Math.min(4, Math.round(1.15 + edge * 0.45 + (Math.random() - 0.42) * 1.9))
    );
    const gB = Math.max(
      0,
      Math.min(4, Math.round(1.05 - edge * 0.42 + (Math.random() - 0.42) * 1.9))
    );

    rowA.played += 1;
    rowB.played += 1;
    rowA.goalsFor += gA;
    rowA.goalsAgainst += gB;
    rowB.goalsFor += gB;
    rowB.goalsAgainst += gA;

    if (gA > gB) {
      rowA.won += 1;
      rowA.points += 3;
      rowB.lost += 1;
    } else if (gB > gA) {
      rowB.won += 1;
      rowB.points += 3;
      rowA.lost += 1;
    } else {
      rowA.draw += 1;
      rowA.points += 1;
      rowB.draw += 1;
      rowB.points += 1;
    }

    creditClubGoals(idA, gA, gB);
    creditClubGoals(idB, gB, gA);
  }

  const sorted = sortManagerStandings(rows);
  const rankIdx = sorted.findIndex((r) => r.clubId === userClubId);
  return {
    nextStandings: sorted,
    nextScorers,
    userRank: rankIdx >= 0 ? rankIdx + 1 : 18,
  };
}

export function computeManagerSeasonAwards(params: {
  seasonNumber: number;
  standings: ManagerLeagueRow[];
  scorers: ManagerLeagueScorer[];
  userClubId: string;
  managerName: string;
}): ManagerSeasonAwards {
  const { seasonNumber, standings, scorers, userClubId, managerName } = params;
  const sorted = sortManagerStandings(standings);
  const championRow = sorted[0] || standings[0];
  const userRankIdx = sorted.findIndex((r) => r.clubId === userClubId);
  const userRank = userRankIdx >= 0 ? userRankIdx + 1 : 18;
  const userRow = sorted[userRankIdx >= 0 ? userRankIdx : 0];
  const rankMap = new Map(sorted.map((r, i) => [r.clubId, i + 1]));
  const rowMap = new Map(sorted.map((r) => [r.clubId, r]));
  const clubMap = new Map(EGYPTIAN_CLUBS.map((c) => [c.id, c]));

  // 1. Best Goalkeeper (Clean sheets * 4 + rating - conceded impact)
  const gks = scorers.filter((s) => s.position === 'GK');
  const bestGk = [...gks].sort((a, b) => {
    const scoreA = a.cleanSheets * 4 + a.rating * 0.45 - (rowMap.get(a.clubId)?.goalsAgainst || 30) * 0.2;
    const scoreB = b.cleanSheets * 4 + b.rating * 0.45 - (rowMap.get(b.clubId)?.goalsAgainst || 30) * 0.2;
    return scoreB - scoreA;
  })[0] || {
    nameAr: 'محمد الشناوي',
    nameEn: 'M. El-Shenawy',
    clubId: championRow.clubId,
    cleanSheets: 14,
    rating: 86,
  };

  // 2. Top Scorer (Golden Boot)
  const topScorerEntry = [...scorers].sort((a, b) => {
    if (b.goals !== a.goals) return b.goals - a.goals;
    if (b.assists !== a.assists) return b.assists - a.assists;
    return b.rating - a.rating;
  })[0] || {
    nameAr: 'وسام أبو علي',
    nameEn: 'W. Abou Ali',
    clubId: championRow.clubId,
    goals: 18,
  };

  // 3. Best Player of the Season (MVP: goals, assists, team rank & rating)
  const outfield = scorers.filter((s) => s.position !== 'GK');
  const bestPlayerEntry = [...outfield].sort((a, b) => {
    const teamBonusA = Math.max(0, 19 - (rankMap.get(a.clubId) || 18)) * 1.4;
    const teamBonusB = Math.max(0, 19 - (rankMap.get(b.clubId) || 18)) * 1.4;
    const mvpA = a.goals * 2.4 + a.assists * 1.4 + a.rating * 0.55 + teamBonusA;
    const mvpB = b.goals * 2.4 + b.assists * 1.4 + b.rating * 0.55 + teamBonusB;
    return mvpB - mvpA;
  })[0] || {
    nameAr: 'إمام عاشور',
    nameEn: 'E. Ashour',
    clubId: championRow.clubId,
    rating: 87,
    goals: 12,
  };

  // 4. Best Manager (Points + rank + overachievement relative to club OVR)
  const managerScores = sorted.map((row, idx) => {
    const club = clubMap.get(row.clubId);
    const expectedRank = Math.max(1, Math.min(18, Math.round((86 - (club?.rating || 72)) * 0.85) + 1));
    const overachieveBonus = Math.max(0, expectedRank - (idx + 1)) * 2.2;
    const champBonus = idx === 0 ? 18 : idx <= 2 ? 7 : 0;
    const score = row.points + overachieveBonus + champBonus;
    return { row, score };
  });
  const topManagerEntry = [...managerScores].sort((a, b) => b.score - a.score)[0] || managerScores[0];
  const isUserBestManager = topManagerEntry.row.clubId === userClubId;
  const mgrMeta = AI_CLUB_MANAGERS[topManagerEntry.row.clubId] || {
    ar: 'المدير الفني البطل',
    en: 'Champion Manager',
  };

  const userWonLeague = championRow.clubId === userClubId;
  const prizeCoins =
    userRank === 1
      ? 900_000
      : userRank === 2
      ? 600_000
      : userRank === 3
      ? 450_000
      : userRank <= 6
      ? 300_000
      : 150_000;

  return {
    seasonNumber,
    championClubId: championRow.clubId,
    userRank,
    userPoints: userRow?.points ?? 0,
    userWonLeague,
    prizeCoins,
    bestGoalkeeper: {
      nameAr: bestGk.nameAr,
      nameEn: bestGk.nameEn,
      clubId: bestGk.clubId,
      cleanSheets: bestGk.cleanSheets,
      rating: bestGk.rating,
    },
    bestPlayer: {
      nameAr: bestPlayerEntry.nameAr,
      nameEn: bestPlayerEntry.nameEn,
      clubId: bestPlayerEntry.clubId,
      rating: bestPlayerEntry.rating,
      goals: bestPlayerEntry.goals,
    },
    topScorer: {
      nameAr: topScorerEntry.nameAr,
      nameEn: topScorerEntry.nameEn,
      clubId: topScorerEntry.clubId,
      goals: topScorerEntry.goals,
    },
    bestManager: {
      managerNameAr: isUserBestManager ? managerName || 'النبراوي' : mgrMeta.ar,
      managerNameEn: isUserBestManager ? managerName || 'El-Nabraawy' : mgrMeta.en,
      clubId: topManagerEntry.row.clubId,
      points: topManagerEntry.row.points,
      isUser: isUserBestManager,
    },
  };
}

export function computeTransferWindowForMatchday(
  matchday: number
): 'closed' | 'summer' | 'winter' {
  const cycle = ((matchday - 1) % 6) + 1;
  if (cycle === 2 || cycle === 3) return 'summer';
  if (cycle === 5 || cycle === 6) return 'winter';
  return 'closed';
}

export function pickHarderClubOffer(
  currentClubId: string,
  boardConfidence: number,
  teamSpirit: number
): ManagerClubOffer | null {
  if (boardConfidence < 78 || teamSpirit < 72) return null;
  const currentClub =
    EGYPTIAN_CLUBS.find((c) => c.id === currentClubId) || EGYPTIAN_CLUBS[0];
  const harder = EGYPTIAN_CLUBS.filter(
    (c) => c.id !== currentClubId && c.rating >= currentClub.rating + 2
  ).sort((a, b) => a.rating - b.rating);
  const pick = harder[0] || EGYPTIAN_CLUBS.find((c) => c.id !== currentClubId);
  if (!pick) return null;
  return {
    id: `offer-${pick.id}-${Date.now()}`,
    clubId: pick.id,
    difficultyLabelAr: `عرض رسمي من ${pick.nameAr} (قوة ${pick.rating})`,
    difficultyLabelEn: `Official Offer: ${pick.nameEn} (OVR ${pick.rating})`,
    budgetBonus: 350_000,
    minConfidence: 78,
  };
}
