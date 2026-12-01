import {
  ManagerPlayer,
  ManagerPlayerInstruction,
  ManagerScrimmageFocus,
  ManagerTransferTarget,
} from '../types/manager';

export function normalizeTextForNlu(raw: string): string {
  return raw
    .trim()
    .toLowerCase()
    .replace(/[أإآ]/g, 'ا')
    .replace(/ى/g, 'ي')
    .replace(/ة/g, 'ه')
    .replace(/[\u064B-\u065F]/g, '')
    .replace(/\s+/g, ' ');
}

function includesAny(text: string, terms: string[]): boolean {
  return terms.some((t) => text.includes(t));
}

export function analyzePlayerDialogue(
  rawInput: string,
  player: ManagerPlayer
): {
  replyAr: string;
  replyEn: string;
  moraleDelta: number;
  sharpnessDelta: number;
  instruction?: ManagerPlayerInstruction;
  resolveQuestion: boolean;
} {
  const norm = normalizeTextForNlu(rawInput);
  const pAr = player.nameAr;
  const pEn = player.nameEn;
  const roleTagAr =
    player.position === 'GK'
      ? 'كحارس مرمى'
      : player.position === 'DEF'
      ? 'في خط الدفاع'
      : player.position === 'MID'
      ? 'في وسط الملعب'
      : 'في الهجوم';
  const benchTagAr = !player.starter
    ? ' حتى لو بدأت من الدكة، أول ما تنزلني هتشوف فرقتي'
    : '';
  const benchTagEn = !player.starter
    ? ' Even from the bench, I am ready whenever you call my number.'
    : '';

  if (!norm) {
    return {
      replyAr: `${pAr}: معاك يا كابتن ${roleTagAr}، منتظر توجيهك الواضح للمباراة.${benchTagAr}`,
      replyEn: `${pEn}: Listening Coach (${player.position}), ready for your tactical brief.${benchTagEn}`,
      moraleDelta: 1,
      sharpnessDelta: 1,
      resolveQuestion: false,
    };
  }

  // Harsh criticism / threat / bench threat
  if (
    includesAny(norm, [
      'سيء',
      'ضعيف',
      'بره',
      'دكه',
      'مستبعد',
      'مخصوم',
      'فاشل',
      'متقاعس',
      'غبي',
      'bad',
      'bench',
      'drop',
      'terrible',
      'lazy',
    ])
  ) {
    return {
      replyAr: `${pAr}: الكلام صعب شوية يا كابتن، بس أنا (${player.position}) وهرد في الملعب بإثبات نفسي.${benchTagAr}`,
      replyEn: `${pEn}: Tough words Coach, but as a ${player.position} I will answer on the pitch.${benchTagEn}`,
      moraleDelta: -6,
      sharpnessDelta: 4,
      resolveQuestion: true,
    };
  }

  // Playtime promise / attacking freedom
  if (
    includesAny(norm, [
      'هجوم',
      'هاجم',
      'اتقدم',
      'تقدم',
      'سجل',
      'شوط',
      'مهاجم',
      'عمق',
      'مرتده',
      'جناح',
      'اساسي',
      'هتلعب',
      'انزل',
      'فرصه',
      'attack',
      'forward',
      'score',
      'shoot',
      'start',
      'play',
      'wing',
    ])
  ) {
    return {
      replyAr:
        player.position === 'GK'
          ? `${pAr}: حاضر يا كابتن، هبدأ الهجمة السريعة بتمريرات طولية دقيقة للمهاجمين!`
          : `${pAr}: حماس عالي يا كابتن! هزيد مع كل هجمة ${roleTagAr} وأدور على الشباك.${benchTagAr}`,
      replyEn:
        player.position === 'GK'
          ? `${pEn}: Understood Coach — I will launch fast counter distribution from the back!`
          : `${pEn}: Fired up Coach! I will push forward from ${player.position} and attack the box.${benchTagEn}`,
      moraleDelta: 8,
      sharpnessDelta: 4,
      instruction: 'join_attack',
      resolveQuestion: true,
    };
  }

  // Defense / hold position / caution
  if (
    includesAny(norm, [
      'دافع',
      'دفاع',
      'ارجع',
      'اثبت',
      'ثابت',
      'تغطيه',
      'رقابه',
      'راقب',
      'امان',
      'وراء',
      'ورا',
      'تحفظ',
      'تسرع',
      'انذار',
      'حذر',
      'اهدي',
      'هدي',
      'defend',
      'stay',
      'hold',
      'back',
      'mark',
      'calm',
      'ease',
      'caution',
    ])
  ) {
    const instr: ManagerPlayerInstruction = includesAny(norm, ['انذار', 'حذر', 'اهدي', 'هدي', 'calm', 'ease', 'caution'])
      ? 'ease_tackles'
      : includesAny(norm, ['راقب', 'رقابه', 'mark'])
      ? 'tight_mark'
      : 'stay_back';
    const cardNoteAr = player.yellowCard
      ? ' خصوصاً وإني واخد كارت أصفر'
      : '';
    return {
      replyAr: `${pAr}: تمام يا كابتن، هلتزم بالانضباط ${roleTagAr}${cardNoteAr} وأقفل المساحات من غير مجازفة.`,
      replyEn: `${pEn}: Copy that Coach (${player.position}) — I will stay disciplined and avoid reckless tackles.`,
      moraleDelta: 6,
      sharpnessDelta: 5,
      instruction: instr,
      resolveQuestion: true,
    };
  }

  // Pressing
  if (
    includesAny(norm, [
      'اضغط',
      'ضغط',
      'عالي',
      'اقطع',
      'روح',
      'جري',
      'حماس',
      'press',
      'high',
      'sprint',
      'intense',
    ])
  ) {
    return {
      replyAr: `${pAr}: تحت أمرك يا كابتن! هضغط على حامل الكرة من أول لمسة ${roleTagAr}.${benchTagAr}`,
      replyEn: `${pEn}: On it Boss! High pressing from ${player.position} — zero space for them.${benchTagEn}`,
      moraleDelta: 6,
      sharpnessDelta: 6,
      instruction: 'press_high',
      resolveQuestion: true,
    };
  }

  // Motivation / confidence boost
  if (
    includesAny(norm, [
      'بطل',
      'وحش',
      'عاش',
      'ثقه',
      'واثق',
      'ممتاز',
      'كويس',
      'برافو',
      'نجم',
      'كبير',
      'شاطر',
      'trust',
      'great',
      'star',
      'bravo',
      'leader',
      'believe',
    ])
  ) {
    return {
      replyAr: `${pAr}: شكراً على ثقتك فيّ يا كابتن! ${
        player.position === 'GK'
          ? 'هحمي العرين بكل تركيز'
          : `روحي المعنوية وصلت ${Math.min(100, player.morale + 10)}% وهقاتل للشعار`
      }.${benchTagAr}`,
      replyEn: `${pEn}: Appreciate the backing Coach — ${
        player.position === 'GK'
          ? 'I will guard the net with everything I have'
          : 'morale is sky-high and I will fight for the badge'
      }!`,
      moraleDelta: 10,
      sharpnessDelta: 4,
      resolveQuestion: true,
    };
  }

  return {
    replyAr: `${pAr}: وصلت رسالتك يا كابتن، هطبق الدور المطلوب مني ${roleTagAr} حرفياً.${benchTagAr}`,
    replyEn: `${pEn}: Message received Coach — I will execute my ${player.position} role precisely.${benchTagEn}`,
    moraleDelta: 4,
    sharpnessDelta: 3,
    resolveQuestion: true,
  };
}

export function analyzeTrainingDirective(rawInput: string): {
  focusType: ManagerScrimmageFocus;
  focusLabelAr: string;
  focusLabelEn: string;
  assistantReplyAr: string;
  assistantReplyEn: string;
  spiritDelta: number;
} {
  const norm = normalizeTextForNlu(rawInput);

  if (
    includesAny(norm, [
      'تسديد',
      'شوط',
      'هجوم',
      'تهديف',
      'مهاجمين',
      'فنش',
      'اهداف',
      'جول',
      'shoot',
      'finish',
      'attack',
      'goal',
      'striker',
    ])
  ) {
    return {
      focusType: 'shooting',
      focusLabelAr: 'تدريب الإنهاء والتسديد تحت الضغط',
      focusLabelEn: 'Finishing & Shooting Under Pressure',
      assistantReplyAr:
        'المدرب المساعد: تم تقسيم اللاعبين لمجموعتين.. التركيز الكامل على التحرك الهجومي وإنهاء الهجمات في المرمى!',
      assistantReplyEn:
        'Assistant: Two teams lined up — scrimmage focused on sharp attacking runs & clinical finishing!',
      spiritDelta: 5,
    };
  }

  if (
    includesAny(norm, [
      'دفاع',
      'تنظيم',
      'تكتل',
      'رقابه',
      'مدافعين',
      'مرتدات',
      'مصيده',
      'حارس',
      'defend',
      'defense',
      'compact',
      'keeper',
      'shape',
    ])
  ) {
    return {
      focusType: 'defense',
      focusLabelAr: 'تدريب التنظيم الدفاعي والتغطية العكسية',
      focusLabelEn: 'Defensive Organization & Tracking Runs',
      assistantReplyAr:
        'المدرب المساعد: جاهزون يا كابتن! تقسيمة 2-فريق للضبط الدفاعي وغلق العمق أمام المرمى.',
      assistantReplyEn:
        'Assistant: Pitch ready Coach! Two-team scrimmage drilling compact defending and cover.',
      spiritDelta: 5,
    };
  }

  if (
    includesAny(norm, [
      'تمرير',
      'باص',
      'لمسه',
      'واحده',
      'منطقتهم',
      'منطقه',
      'استحواذ',
      'تيكي',
      'تكتيك',
      'بناء',
      'انتشار',
      'مثلثات',
      'pass',
      'one touch',
      'one-touch',
      'zone',
      'tactic',
      'possession',
      'build',
    ])
  ) {
    return {
      focusType: 'passing',
      focusLabelAr: 'التمرير من لمسة واحدة في منطقتهم',
      focusLabelEn: 'One-Touch Passing in Assigned Zones',
      assistantReplyAr:
        'المدرب المساعد: ممتاز يا كابتن! تقسيمة تمرير من لمسة واحدة داخل كل منطقة لرفع دقة الترابط بين الخطوط.',
      assistantReplyEn:
        'Assistant: Sharp choice Coach! One-touch zone passing scrimmage underway.',
      spiritDelta: 6,
    };
  }

  if (
    includesAny(norm, [
      'لياقه',
      'بدني',
      'جري',
      'استشفاء',
      'سبرنت',
      'تعب',
      'خفيف',
      'fitness',
      'stamina',
      'recovery',
      'run',
      'sprint',
    ])
  ) {
    return {
      focusType: 'fitness',
      focusLabelAr: 'تدريب اللياقة البدنية والسرعات',
      focusLabelEn: 'High-Tempo Fitness & Sprint Recovery',
      assistantReplyAr:
        'المدرب المساعد: مخطط الأحمال بدأ الحصة.. تقسيمة حماسية لرفع المعدل البدني والجاهزية.',
      assistantReplyEn:
        'Assistant: Fitness drill active — players building stamina and sprint sharpness!',
      spiritDelta: 4,
    };
  }

  return {
    focusType: 'pressing',
    focusLabelAr: 'تقسيمة الضغط العالي والالتحامات',
    focusLabelEn: 'High-Press Scrimmage & Transitions',
    assistantReplyAr:
      'المدرب المساعد: الكل على أرض الملعب! تقسيمة حقيقية فريق ضد فريق على الضغط السريع واسترجاع الكرة.',
    assistantReplyEn:
      'Assistant: Teams are set! Live 2-team scrimmage focusing on counter-pressing.',
    spiritDelta: 5,
  };
}

export function analyzeHalftimeSpeech(
  rawInput: string,
  homeScore: number,
  awayScore: number
): {
  spiritDelta: number;
  mentalityHint?: 'attacking' | 'balanced' | 'cautious';
  squadReactionAr: string;
  squadReactionEn: string;
} {
  const norm = normalizeTextForNlu(rawInput);
  const losing = homeScore < awayScore;
  const winning = homeScore > awayScore;

  if (
    includesAny(norm, [
      'هجوم',
      'هاجم',
      'اقلب',
      'فوز',
      'رجاله',
      'لازم',
      'اضغط',
      'انتصار',
      'attack',
      'comeback',
      'win',
      'push',
    ])
  ) {
    return {
      spiritDelta: 7,
      mentalityHint: 'attacking',
      squadReactionAr: losing
        ? 'اللاعبون صفقوا بحماس: هننزل الشوط التاني نضغط ونقلب النتيجة يا كابتن!'
        : 'غرفة الملابس اشتعلت حماساً والكل متفق على حسم المباراة بهدف تاني!',
      squadReactionEn: losing
        ? 'Squad rallied fiercely: We will turn this around in the second half!'
        : 'Dressing room is electric — players pushing for more goals!',
    };
  }

  if (
    includesAny(norm, [
      'هدوء',
      'تركيز',
      'دافع',
      'قفل',
      'حافظ',
      'استحواذ',
      'calm',
      'focus',
      'defend',
      'hold',
      'control',
    ])
  ) {
    return {
      spiritDelta: 5,
      mentalityHint: winning ? 'cautious' : 'balanced',
      squadReactionAr:
        'الفريق التقط أنفاسه: هنقفل المساحات ونلعب بتركيز عالي الـ45 دقيقة الجاية.',
      squadReactionEn:
        'Team took a deep breath: disciplined shape and calm control next 45 minutes.',
    };
  }

  if (
    includesAny(norm, [
      'عيب',
      'سيء',
      'نايمين',
      'زفت',
      'غضب',
      'bad',
      'wake',
      'awful',
      'angry',
    ])
  ) {
    return {
      spiritDelta: losing ? 4 : -4,
      mentalityHint: 'attacking',
      squadReactionAr: losing
        ? 'الرسالة القوية وصلت.. القائد جمع الفريق للتعهد برد فعل قوي فوراً.'
        : 'بعض اللاعبين توتروا لكن القائد طالبهم بالرد في أرض الملعب.',
      squadReactionEn: losing
        ? 'Hairdryer worked — captain rallied everyone for an urgent response!'
        : 'A tense dressing room, though intensity picked up before kick-off.',
    };
  }

  return {
    spiritDelta: 6,
    squadReactionAr:
      'الروح المعنوية ارتفعت بعد تعليماتك بين الشوطين، واللاعبون جاهزون لنزول الملعب.',
    squadReactionEn:
      'Team spirit boosted after your halftime talk — players heading back out sharp!',
  };
}

export function analyzeNegotiationChat(
  rawInput: string,
  target: ManagerTransferTarget,
  roleOffer: 'key' | 'rotation'
): {
  scoreDelta: number;
  moodShift: number;
  replyAr: string;
  replyEn: string;
  instantWalkout: boolean;
} {
  const norm = normalizeTextForNlu(rawInput);
  if (!norm) {
    return {
      scoreDelta: 0,
      moodShift: 0,
      replyAr: 'الوكيل: سمعناك.. وضح عرضك أكثر بخصوص الدور والراتب.',
      replyEn: 'Agent: We are listening — clarify your pitch on role and wages.',
      instantWalkout: false,
    };
  }

  if (
    includesAny(norm, [
      'غالي',
      'مبالغ',
      'مستحيل',
      'اقل',
      'انصرف',
      'ارفض',
      'مش هدفع',
      'overpriced',
      'never',
      'way too much',
    ])
  ) {
    return {
      scoreDelta: -18,
      moodShift: -24,
      replyAr:
        'الوكيل بغضب: إذا كانت هذه نظرتكم لقيمة اللاعب فالمفاوضات في طريقها للإغلاق!',
      replyEn:
        'Agent frowns: If that is how you value my client, these talks will end fast!',
      instantWalkout: includesAny(norm, ['انصرف', 'امشي', 'بره', 'leave']),
    };
  }

  if (
    includesAny(norm, [
      'نجم',
      'اساسي',
      'بطولات',
      'كاس',
      'دوري',
      'قائد',
      'ثقه',
      'مشروع',
      'جماهير',
      'مكافاه',
      'star',
      'key',
      'trophy',
      'title',
      'project',
      'fans',
      'bonus',
    ])
  ) {
    const isAmbitious = target.personality === 'ambitious';
    const boost = isAmbitious ? 16 : 11;
    const mood = roleOffer === 'key' ? 14 : 9;
    return {
      scoreDelta: boost,
      moodShift: mood,
      replyAr: `${target.nameAr} ابتسم بحماس: مشروع البطولات والدور القيادي هو ما أبحث عنه بالضبط!`,
      replyEn: `${target.nameEn} nods warmly: Winning silverware in a key role excites me!`,
      instantWalkout: false,
    };
  }

  if (
    includesAny(norm, [
      'فلوس',
      'راتب',
      'عقد',
      'مقابل',
      'مميز',
      'اكبر',
      'عرض',
      'salary',
      'money',
      'contract',
      'offer',
      'deal',
    ])
  ) {
    const boost = target.personality === 'mercenary' ? 15 : 8;
    return {
      scoreDelta: boost,
      moodShift: 8,
      replyAr:
        'الوكيل أومأ بالموافقة: كلام احترافي ومقنع مالياً، قدم العرض الرسمي على الشاشة الآن.',
      replyEn:
        'Agent nods: That financial commitment is persuasive — send the official terms now.',
      instantWalkout: false,
    };
  }

  return {
    scoreDelta: 7,
    moodShift: 6,
    replyAr: `${target.nameAr}: أقدّر احترامك لي وزيارتك الشخصية.. أكمِل العرض ولنرَ الاتفاق.`,
    replyEn: `${target.nameEn}: I appreciate the personal visit Boss — let us review the numbers.`,
    instantWalkout: false,
  };
}

export function analyzePressStatement(rawInput: string): {
  spiritDelta: number;
  confidenceDelta: number;
  replyAr: string;
  replyEn: string;
} {
  const norm = normalizeTextForNlu(rawInput);
  if (
    includesAny(norm, [
      'جمهور',
      'لاعبين',
      'ابطال',
      'فخور',
      'روح',
      'شكراً',
      'شكرا',
      'fans',
      'proud',
      'players',
      'spirit',
    ])
  ) {
    return {
      spiritDelta: 8,
      confidenceDelta: 5,
      replyAr: 'الجماهير هتفت لتصريحك واللاعبون شعروا بدفعة ثقة كبيرة.',
      replyEn: 'Supporters applauded your statement and squad morale jumped.',
    };
  }
  if (
    includesAny(norm, [
      'تكتيك',
      'تحكيم',
      'عمل',
      'تركيز',
      'بطوله',
      'تعديل',
      'tactic',
      'work',
      'focus',
      'title',
    ])
  ) {
    return {
      spiritDelta: 4,
      confidenceDelta: 8,
      replyAr: 'الإدارة أشادت برؤيتك الفنية الرزينة في المؤتمر الصحفي.',
      replyEn: 'Board commended your composed tactical message to the media.',
    };
  }
  return {
    spiritDelta: 5,
    confidenceDelta: 5,
    replyAr: 'تم نشر تصريحك في المؤتمر الصحفي وسط تفاعل إيجابي.',
    replyEn: 'Your press conference statement drew positive coverage.',
  };
}

export interface LiveTouchlineDirectiveResult {
  playStyle?: 'balanced' | 'defensive' | 'pressing' | 'counter';
  teamMentality?: 'cautious' | 'balanced' | 'attacking';
  defensiveLine?: 'deep' | 'normal' | 'high';
  pressingIntensity?: 'low' | 'medium' | 'gegenpress';
  passingStyle?: 'mixed' | 'one_touch';
  pitchWidth?: 'narrow' | 'balanced' | 'wider';
  tempo?: 'calm' | 'balanced' | 'fast';
  squadInstructionOverride?: ManagerPlayerInstruction;
  ackAr: string;
  ackEn: string;
}

export function analyzeLiveTouchlineCommand(
  rawInput: string
): LiveTouchlineDirectiveResult {
  const norm = normalizeTextForNlu(rawInput);

  if (
    includesAny(norm, [
      'هنفتح الملعب',
      'افتح الملعب',
      'وسع',
      'وسعوا',
      'مفتوح',
      'اطراف',
      'عرض',
      'wider',
      'wide',
      'stretch',
      'flanks',
    ])
  ) {
    return {
      pitchWidth: 'wider',
      ackAr: 'تم تنفيذ الأمر: فتح الملعب والانتشار على الأطراف!',
      ackEn: 'Order obeyed: Stretching pitch width (Much Wider)!',
    };
  }

  if (
    includesAny(norm, [
      'ضيق',
      'ضيقوا',
      'قفلوا العمق',
      'تضييق',
      'narrow',
      'compact',
    ])
  ) {
    return {
      pitchWidth: 'narrow',
      defensiveLine: 'deep',
      ackAr: 'تم تنفيذ الأمر: تضييق المساحات وإغلاق العمق!',
      ackEn: 'Order obeyed: Compact narrow shape & closed central lanes!',
    };
  }

  if (
    includesAny(norm, [
      'لمسه',
      'واحده',
      'منطقتهم',
      'باص',
      'تمرير',
      'تيكي',
      'one touch',
      'one-touch',
      'pass',
    ])
  ) {
    return {
      passingStyle: 'one_touch',
      ackAr: 'تم تنفيذ الأمر: التمرير من لمسة واحدة داخل كل منطقة!',
      ackEn: 'Order obeyed: One-touch zone passing activated!',
    };
  }

  if (
    includesAny(norm, [
      'اثبت',
      'اثبتوا',
      'التزم',
      'التزموا',
      'مكانك',
      'مكانكم',
      'مراكزكم',
      'stay',
      'hold',
      'position',
    ])
  ) {
    return {
      playStyle: 'balanced',
      pressingIntensity: 'low',
      squadInstructionOverride: 'stay_back',
      ackAr: 'تم تنفيذ الأمر: التزام تام بالمراكز والثبات في التشكيل!',
      ackEn: 'Order obeyed: Players holding exact formation positions!',
    };
  }

  if (
    includesAny(norm, [
      'هدي',
      'هدوا',
      'هادئ',
      'ريتم',
      'اهدا',
      'calm',
      'slow',
      'tempo',
      'control',
    ])
  ) {
    return {
      tempo: 'calm',
      teamMentality: 'balanced',
      pressingIntensity: 'low',
      squadInstructionOverride: 'ease_tackles',
      ackAr: 'تم تنفيذ الأمر: تهدئة الريتم واللعب بتمرير هادئ ومنظم!',
      ackEn: 'Order obeyed: Calming match tempo & composed buildup!',
    };
  }

  if (
    includesAny(norm, [
      'اضغط',
      'اضغطوا',
      'ضغط',
      'عالي',
      'press',
      'gegen',
      'high',
    ])
  ) {
    return {
      playStyle: 'pressing',
      pressingIntensity: 'gegenpress',
      defensiveLine: 'high',
      squadInstructionOverride: 'press_high',
      ackAr: 'تم تنفيذ الأمر: ضغط عالٍ فوري لاستخلاص الكرة!',
      ackEn: 'Order obeyed: High pressing engaged across all zones!',
    };
  }

  if (
    includesAny(norm, [
      'مرتده',
      'مرتدات',
      'تحول',
      'counter',
      'fast break',
    ])
  ) {
    return {
      playStyle: 'counter',
      teamMentality: 'attacking',
      passingStyle: 'mixed',
      tempo: 'fast',
      ackAr: 'تم تنفيذ الأمر: التحول للمرتدات السريعة!',
      ackEn: 'Order obeyed: Fast counter-attacking transitions!',
    };
  }

  if (
    includesAny(norm, [
      'هجوم',
      'هاجم',
      'هاجموا',
      'اتقدموا',
      'تقدموا',
      'attack',
      'forward',
      'score',
    ])
  ) {
    return {
      teamMentality: 'attacking',
      defensiveLine: 'high',
      squadInstructionOverride: 'join_attack',
      ackAr: 'تم تنفيذ الأمر: اندفاع هجومي ودعم الهجمات في الصندوق!',
      ackEn: 'Order obeyed: Pushing forward into attacking mentality!',
    };
  }

  if (
    includesAny(norm, [
      'دافع',
      'دافعوا',
      'دفاع',
      'ارجعوا',
      'قفلوا',
      'defend',
      'deep',
      'lock',
    ])
  ) {
    return {
      playStyle: 'defensive',
      teamMentality: 'cautious',
      defensiveLine: 'deep',
      pitchWidth: 'narrow',
      squadInstructionOverride: 'stay_back',
      ackAr: 'تم تنفيذ الأمر: تأمين دفاعي محكم وعودة للخلف!',
      ackEn: 'Order obeyed: Compact deep block defense active!',
    };
  }

  return {
    playStyle: 'balanced',
    teamMentality: 'balanced',
    defensiveLine: 'normal',
    pressingIntensity: 'medium',
    pitchWidth: 'balanced',
    passingStyle: 'mixed',
    squadInstructionOverride: 'default',
    ackAr: 'تم تنفيذ الأمر: عودة للتوازن التكتيكي والالتزام بالخطة!',
    ackEn: 'Order obeyed: Balanced tactical shape restored!',
  };
}

