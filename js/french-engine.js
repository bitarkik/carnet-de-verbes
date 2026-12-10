// ==========================================================================
// Validated Offline French Verb Engine (~75 Core Duolingo Verbs + Strict Check)
// ==========================================================================

const PRONOUNS = ["je", "tu", "il/elle", "nous", "vous", "ils/elles"];
const REFL_PRONOUNS = ["me", "te", "se", "nous", "vous", "se"];
const VOWEL_RE = /^[aeiouhàâéèêëîïôùûœ]/i;
const IMP_ENDINGS = ["ais", "ais", "ait", "ions", "iez", "aient"];
const FUT_ENDINGS = ["ai", "as", "a", "ons", "ez", "ont"];

// Dr. & Mrs. Vandertramp verbs that take être in Passé Composé
const ETRE_VERBS = new Set([
  "aller", "venir", "devenir", "revenir", "arriver", "partir", "sortir",
  "entrer", "rentrer", "monter", "descendre", "tomber", "rester",
  "naître", "mourir", "retourner", "passer"
]);

function formatPronounVerb(index, form, isReflexive, markIrreg = false) {
  const p = PRONOUNS[index];
  const suffix = markIrreg ? "*" : "";
  if (!isReflexive) {
    if (p === "je" && VOWEL_RE.test(form)) {
      return `j'${form}${suffix}`;
    }
    return `${p} ${form}${suffix}`;
  }
  const rp = REFL_PRONOUNS[index];
  const elide = (rp === "me" || rp === "te" || rp === "se") && VOWEL_RE.test(form);
  return elide ? `${p} ${rp[0]}'${form}${suffix}` : `${p} ${rp} ${form}${suffix}`;
}

function buildFromSpec(infinitive, spec) {
  let raw = infinitive.toLowerCase().trim();
  let isReflexive = false;
  let base = raw;
  if (raw.startsWith("se ")) {
    isReflexive = true;
    base = raw.slice(3);
  } else if (raw.startsWith("s'")) {
    isReflexive = true;
    base = raw.slice(2);
  }

  const aux = isReflexive || spec.aux === "être" || ETRE_VERBS.has(base) ? "être" : "avoir";
  const auxPres = aux === "être"
    ? ["suis", "es", "est", "sommes", "êtes", "sont"]
    : ["ai", "as", "a", "avons", "avez", "ont"];

  let presForms = spec.pres;
  let impStem = spec.impStem;
  let futStem = spec.futStem;
  let pp = spec.pp;
  let group = spec.group;
  let isIrregular = !!spec.irreg;
  let irregPresMask = spec.presMark || [false, false, false, false, false, false];
  let irregFut = !!spec.futMark;

  if (!presForms) {
    if (base.endsWith("er")) {
      const stem = base.slice(0, -2);
      let nousStem = stem;
      if (stem.endsWith("g")) nousStem = stem + "e";
      else if (stem.endsWith("c")) nousStem = stem.slice(0, -1) + "ç";
      presForms = [stem + "e", stem + "es", stem + "e", nousStem + "ons", stem + "ez", stem + "ent"];
      irregPresMask = [false, false, false, nousStem !== stem, false, false];
      impStem = nousStem;
      futStem = base;
      pp = stem + "é";
      group = group || (isReflexive ? "1st group · Reflexive -er" : "1st group · Regular -er");
    } else if (base.endsWith("ir")) {
      const stem = base.slice(0, -2);
      presForms = [stem + "is", stem + "is", stem + "it", stem + "issons", stem + "issez", stem + "issent"];
      irregPresMask = [false, false, false, true, true, true];
      impStem = stem + "iss";
      futStem = base;
      pp = stem + "i";
      group = group || (isReflexive ? "2nd group · Reflexive -ir" : "2nd group · Regular -ir");
    } else if (base.endsWith("re")) {
      const stem = base.slice(0, -2);
      presForms = [stem + "s", stem + "s", stem, stem + "ons", stem + "ez", stem + "ent"];
      impStem = stem;
      futStem = base.slice(0, -1);
      pp = stem + "u";
      group = group || (isReflexive ? "3rd group · Reflexive -re" : "3rd group · Regular -re");
    }
  }

  // Impersonal verbs (falloir, pleuvoir, neiger)
  if (spec.impersonal) {
    return {
      infinitive: raw,
      meaning: spec.m,
      group: spec.group || "Impersonal Verb",
      isIrregular: true,
      isReflexive: false,
      isImpersonal: true,
      auxiliary: "avoir",
      pastParticiple: pp,
      duolingoContext: { fr: spec.ex[0], en: spec.ex[1] },
      duolingoTips: {
        auxiliaryNote: spec.tipAux || `Impersonal verb: only conjugates with 'il' (il a ${pp}).`,
        preposition: spec.tipPrep || "Followed directly by an infinitive or 'que' + Subjonctif.",
        homophone: spec.tipHomo || "Spoken smoothly as a two-syllable impersonal expression.",
        extra: spec.tipExtra || "Never used with je, tu, nous, vous, or ils."
      },
      tenses: {
        present: ["—", "—", `il ${presForms[2]}*`, "—", "—", "—"],
        passeCompose: ["—", "—", `il a ${pp}*`, "—", "—", "—"],
        imparfait: ["—", "—", `il ${impStem}ait*`, "—", "—", "—"],
        futur: ["—", "—", `il ${futStem}a*`, "—", "—", "—"],
        conditionnel: ["—", "—", `il ${futStem}ait*`, "—", "—", "—"]
      },
      examples: [
        { fr: spec.ex[0], en: spec.ex[1] },
        { fr: spec.ex2 ? spec.ex2[0] : `Il ${futStem}ait le faire bientôt.`, en: spec.ex2 ? spec.ex2[1] : "Conditional everyday usage." }
      ],
      quiz: spec.quiz || {
        tense: "Présent",
        sentence: `Il ____ (${raw}) faire attention.`,
        en: `Practice impersonal '${raw}'.`,
        answer: presForms[2],
        altAnswers: [`il ${presForms[2]}`],
        explanation: `${raw} only conjugates with 'il': il ${presForms[2]}.`
      }
    };
  }

  const present = presForms.map((f, i) => formatPronounVerb(i, f, isReflexive, isIrregular || irregPresMask[i]));
  const imparfait = IMP_ENDINGS.map((end, i) => {
    let s = impStem;
    if (end.startsWith("i")) {
      if (s.endsWith("ge")) s = s.slice(0, -1);
      else if (s.endsWith("ç")) s = s.slice(0, -1) + "c";
    }
    return formatPronounVerb(i, s + end, isReflexive, false);
  });
  const futur = FUT_ENDINGS.map((end, i) => formatPronounVerb(i, futStem + end, isReflexive, irregFut));
  const conditionnel = IMP_ENDINGS.map((end, i) => formatPronounVerb(i, futStem + end, isReflexive, irregFut));

  const agreesWithSubject = aux === "être" && spec.agreeWithSubject !== false;
  const agreeSuffix = agreesWithSubject
    ? ["(e)", "(e)", "(e)", "(e)s", "(e)(s)", "(e)s"]
    : ["", "", "", "", "", ""];

  const passeCompose = auxPres.map((af, i) => {
    const left = formatPronounVerb(i, af, isReflexive, false);
    const mark = (aux === "être" || isIrregular) ? "*" : "";
    const participle = agreesWithSubject && spec.agreementForms ? spec.agreementForms[i] : `${pp}${agreeSuffix[i]}`;
    return `${left} ${participle}${mark}`;
  });

  const defaultQuizForm = presForms[3]; // nous form in présent
  const cleanNous = formatPronounVerb(3, defaultQuizForm, isReflexive, false).replace(/^nous\s+/, "");

  return {
    infinitive: raw,
    meaning: spec.m,
    group: group || (isIrregular ? "3rd group · Irregular" : "Regular"),
    isIrregular,
    isReflexive,
    auxiliary: aux,
    pastParticiple: pp,
    duolingoContext: { fr: spec.ex[0], en: spec.ex[1] },
    duolingoTips: {
      auxiliaryNote: spec.tipAux || (aux === "être"
        ? `Uses être in Passé Composé! Add -e (feminine) and -s (plural) to ${pp}.`
        : `Uses avoir in Passé Composé with past participle '${pp}' (j'ai ${pp}).`),
      preposition: spec.tipPrep || "Takes a direct object or check context for à / de before an infinitive.",
      homophone: spec.tipHomo || (base.endsWith("er")
        ? `je -e, tu -es, il -e, and ils -ent all sound 100% identical out loud!`
        : `Singular endings (-s, -t, -d) are silent in spoken French.`),
      extra: spec.tipExtra || (isReflexive
        ? `Reflexive verb: keep the reflexive pronoun (me, te, se, nous, vous, se) in every tense.`
        : `Imparfait stem comes from nous (${impStem}-); future stem is ${futStem}-.`)
    },
    tenses: { present, passeCompose, imparfait, futur, conditionnel },
    examples: spec.examples || [
      { fr: spec.ex[0], en: spec.ex[1] },
      spec.ex2
        ? { fr: spec.ex2[0], en: spec.ex2[1] }
        : { fr: `Hier, ${passeCompose[3].replace(/\*/g, "").replace(/\(e\)/g, "")}.`, en: `Past tense example (${raw}).` }
    ],
    quiz: spec.quiz || {
      tense: "Présent",
      sentence: `Aujourd'hui, nous ____ (${raw}) ensemble.`,
      en: `Conjugate '${raw}' (${spec.m}) for 'nous' in Présent.`,
      answer: cleanNous,
      altAnswers: [`nous ${cleanNous}`],
      explanation: `In Présent, '${raw}' with 'nous' is 'nous ${cleanNous}'.`
    }
  };
}

// Curated specs for ~75 high-frequency Duolingo French verbs
const SPECS = {
  // Core Irregulars
  "être": {
    m: "to be", irreg: true, group: "Irregular Auxiliary", pp: "été",
    pres: ["suis", "es", "est", "sommes", "êtes", "sont"], impStem: "ét", futStem: "ser", futMark: true,
    tipAux: "Surprisingly uses avoir in Passé Composé: j'ai été (I was / have been)!",
    tipPrep: "être à + person = to belong to (Ce livre est à moi).",
    tipHomo: "tu es and il est both sound like /ɛ/ in everyday French.",
    tipExtra: "Only French verb with an irregular Imparfait stem: ét- (j'étais).",
    ex: ["Nous sommes prêts pour la leçon.", "We are ready for the lesson."],
    ex2: ["J'étais très fatigué hier soir.", "I was very tired last night."]
  },
  "avoir": {
    m: "to have", irreg: true, group: "Irregular Auxiliary", pp: "eu",
    pres: ["ai", "as", "a", "avons", "avez", "ont"], impStem: "av", futStem: "aur", futMark: true,
    tipAux: "Uses avoir + tiny past participle eu — pronounced /y/ (like French 'u')!",
    tipPrep: "avoir besoin de (need) · avoir envie de (feel like) · avoir peur de (be afraid of).",
    tipHomo: "tu as and il a both sound like /a/; ils ont (/ilzɔ̃/) vs. ils sont (/ilsɔ̃/) — listen for the z/s!",
    tipExtra: "Used for age, hunger, thirst, and heat/cold in French: j'ai faim, j'ai vingt ans!",
    ex: ["J'ai deux chats et un chien.", "I have two cats and a dog."],
    ex2: ["Est-ce que tu as eu le temps ?", "Did you have time?"]
  },
  "aller": {
    m: "to go", irreg: true, aux: "être", group: "Irregular (3rd group)", pp: "allé",
    pres: ["vais", "vas", "va", "allons", "allez", "vont"], impStem: "all", futStem: "ir", futMark: true,
    tipPrep: "aller à + place (au / à la / aux) · aller chez + person/business.",
    tipHomo: "tu vas and il va sound identical (/va/).",
    tipExtra: "aller + infinitive builds Futur Proche: Je vais étudier = I'm going to study.",
    ex: ["Nous allons au supermarché ce soir.", "We are going to the supermarket tonight."],
    ex2: ["Elle est allée à Lyon le mois dernier.", "She went to Lyon last month."]
  },
  "faire": {
    m: "to do / to make", irreg: true, pp: "fait",
    pres: ["fais", "fais", "fait", "faisons", "faites", "font"], impStem: "fais", futStem: "fer", futMark: true,
    tipPrep: "faire du / de la + sport or activity (faire du vélo, faire la cuisine).",
    tipHomo: "faisons is pronounced /fəzɔ̃/ (like 'feuzon'), NOT 'fai-zons'! And vous faites (not faisez).",
    tipExtra: "Also used for weather: Il fait beau (It's nice out), Il fait froid (It's cold).",
    ex: ["Qu'est-ce que vous faites ce week-end ?", "What are you doing this weekend?"],
    ex2: ["Il fait très beau aujourd'hui.", "The weather is very nice today."]
  },
  "pouvoir": {
    m: "can / to be able to", irreg: true, group: "Irregular -oir", pp: "pu",
    pres: ["peux", "peux", "peut", "pouvons", "pouvez", "peuvent"], impStem: "pouv", futStem: "pourr", futMark: true,
    tipPrep: "Followed directly by an infinitive with NO preposition: Je peux venir.",
    tipHomo: "peux and peut sound identical (/pø/).",
    tipExtra: "In polite questions with inversion, je peux becomes puis-je (Puis-je vous aider ?).",
    ex: ["Tu peux m'aider une minute ?", "Can you help me for a minute?"],
    ex2: ["Je pourrais avoir l'addition, s'il vous plaît ?", "Could I have the check, please?"]
  },
  "vouloir": {
    m: "to want", irreg: true, group: "Irregular -oir", pp: "voulu",
    pres: ["veux", "veux", "veut", "voulons", "voulez", "veulent"], impStem: "voul", futStem: "voudr", futMark: true,
    tipPrep: "Direct infinitive (Je veux partir) — no 'à' or 'de'!",
    tipHomo: "veux and veut sound identical (/vø/).",
    tipExtra: "Use Conditionnel 'je voudrais' ('I would like') when ordering politely instead of 'je veux'!",
    ex: ["Je voudrais un café et un croissant.", "I would like a coffee and a croissant."],
    ex2: ["Ils veulent apprendre le français.", "They want to learn French."]
  },
  "devoir": {
    m: "must / to have to / to owe", irreg: true, group: "Irregular -oir", pp: "dû",
    pres: ["dois", "dois", "doit", "devons", "devez", "doivent"], impStem: "dev", futStem: "devr", futMark: true,
    tipAux: "Past participle dû keeps a circumflex accent (masculine singular) to distinguish it from 'du'!",
    tipPrep: "Direct infinitive with no preposition: Je dois travailler.",
    tipExtra: "In Conditionnel (je devrais, tu devrais), devoir means 'should'!",
    ex: ["Je dois partir avant huit heures.", "I have to leave before eight o'clock."],
    ex2: ["Tu devrais te reposer un peu.", "You should rest a bit."]
  },
  "savoir": {
    m: "to know (a fact / how to)", irreg: true, group: "Irregular -oir", pp: "su",
    pres: ["sais", "sais", "sait", "savons", "savez", "savent"], impStem: "sav", futStem: "saur", futMark: true,
    tipPrep: "savoir + infinitive = to know HOW to do something (Je sais nager — never add 'comment'!).",
    tipHomo: "je sais, tu sais, il sait all sound like /sɛ/.",
    tipExtra: "Savoir = facts & skills; Connaître = people & places!",
    ex: ["Elle sait très bien cuisiner.", "She knows how to cook very well."],
    ex2: ["Je ne sais pas où sont mes clés.", "I don't know where my keys are."]
  },
  "connaître": {
    m: "to know (a person or place)", irreg: true, group: "Irregular -re", pp: "connu",
    pres: ["connais", "connais", "connaît", "connaissons", "connaissez", "connaissent"], impStem: "connaiss", futStem: "connaîtr", futMark: true,
    tipPrep: "Always takes a noun directly (connaître Paris, connaître Marie) — never followed by a verb or 'que'!",
    ex: ["Tu connais un bon restaurant ici ?", "Do you know a good restaurant here?"]
  },
  "prendre": {
    m: "to take (also 'to have' food/drink)", irreg: true, group: "Irregular -re", pp: "pris",
    pres: ["prends", "prends", "prend", "prenons", "prenez", "prennent"], impStem: "pren", futStem: "prendr",
    tipPrep: "prendre le train/bus (transport) · prendre un café / le petit-déjeuner (food & drink).",
    tipExtra: "Never say 'j'ai un café' when ordering — French always uses 'je prends'!",
    ex: ["Nous avons pris le métro ce matin.", "We took the subway this morning."]
  },
  "apprendre": {
    m: "to learn", irreg: true, group: "Irregular -re (prendre family)", pp: "appris",
    pres: ["apprends", "apprends", "apprend", "apprenons", "apprenez", "apprennent"], impStem: "appren", futStem: "apprendr",
    tipPrep: "Takes À before a verb: apprendre à parler français.",
    ex: ["J'apprends à parler français tous les jours.", "I learn to speak French every day."]
  },
  "comprendre": {
    m: "to understand", irreg: true, group: "Irregular -re (prendre family)", pp: "compris",
    pres: ["comprends", "comprends", "comprend", "comprenons", "comprenez", "comprennent"], impStem: "compren", futStem: "comprendr",
    ex: ["Est-ce que vous comprenez la question ?", "Do you understand the question?"]
  },
  "boire": {
    m: "to drink", irreg: true, group: "Irregular -re", pp: "bu",
    pres: ["bois", "bois", "boit", "buvons", "buvez", "boivent"], impStem: "buv", futStem: "boir",
    tipPrep: "boire du / de la / de l' (partitive) or boire un verre de...",
    tipExtra: "Watch the 3 stems in Présent: boi- (singular), buv- (nous/vous), boiv- (ils/elles).",
    ex: ["Nous buvons du thé vert le matin.", "We drink green tea in the morning."]
  },
  "voir": {
    m: "to see", irreg: true, group: "Irregular -oir", pp: "vu",
    pres: ["vois", "vois", "voit", "voyons", "voyez", "voient"], impStem: "voy", futStem: "verr", futMark: true,
    tipExtra: "Double 'r' in Future & Conditional: je verrai, nous verrons!",
    ex: ["On se voit demain soir ?", "Shall we see each other tomorrow evening?"]
  },
  "venir": {
    m: "to come", irreg: true, aux: "être", group: "Irregular -ir", pp: "venu",
    pres: ["viens", "viens", "vient", "venons", "venez", "viennent"], impStem: "ven", futStem: "viendr", futMark: true,
    tipPrep: "venir de + place (from) · venir de + verb = 'to have JUST done' (Je viens de finir)!",
    ex: ["Je viens de terminer ma leçon.", "I just finished my lesson."]
  },
  "devenir": {
    m: "to become", irreg: true, aux: "être", group: "Irregular -ir (venir family)", pp: "devenu",
    pres: ["deviens", "deviens", "devient", "devenons", "devenez", "deviennent"], impStem: "deven", futStem: "deviendr", futMark: true,
    ex: ["C'est devenu beaucoup plus facile.", "It became much easier."]
  },
  "revenir": {
    m: "to come back", irreg: true, aux: "être", group: "Irregular -ir (venir family)", pp: "revenu",
    pres: ["reviens", "reviens", "revient", "revenons", "revenez", "reviennent"], impStem: "reven", futStem: "reviendr", futMark: true,
    ex: ["Je reviens dans cinq minutes.", "I'll be back in five minutes."]
  },
  "se souvenir": {
    m: "to remember", irreg: true, aux: "être", group: "Reflexive Irregular -ir", pp: "souvenu",
    pres: ["souviens", "souviens", "souvient", "souvenons", "souvenez", "souviennent"], impStem: "souven", futStem: "souviendr", futMark: true,
    tipPrep: "Always takes DE: se souvenir de quelque chose / quelqu'un!",
    ex: ["Je me souviens très bien de ce voyage.", "I remember that trip very well."]
  },
  "tenir": {
    m: "to hold", irreg: true, group: "Irregular -ir (venir family)", pp: "tenu",
    pres: ["tiens", "tiens", "tient", "tenons", "tenez", "tiennent"], impStem: "ten", futStem: "tiendr", futMark: true,
    tipPrep: "tenir à + noun/verb = to care deeply about / insist on.",
    ex: ["Tiens, voilà ton café !", "Here, here's your coffee!"]
  },
  // Tricky 3rd-group -ir verbs (NOT -issons!)
  "dormir": {
    m: "to sleep", irreg: true, group: "3rd group -ir (NOT -issons!)", pp: "dormi",
    pres: ["dors", "dors", "dort", "dormons", "dormez", "dorment"], impStem: "dorm", futStem: "dormir",
    tipExtra: "Trap alert: NO '-iss-'! Drops 'm' in singular (je dors) and keeps 'm' in plural (nous dormons).",
    ex: ["Tu as bien dormi cette nuit ?", "Did you sleep well last night?"]
  },
  "partir": {
    m: "to leave / depart", irreg: true, aux: "être", group: "3rd group -ir", pp: "parti",
    pres: ["pars", "pars", "part", "partons", "partez", "partent"], impStem: "part", futStem: "partir",
    tipPrep: "partir pour + destination (leave for) · partir en vacances.",
    ex: ["Le train part dans dix minutes.", "The train leaves in ten minutes."]
  },
  "sortir": {
    m: "to go out / exit", irreg: true, aux: "être", group: "3rd group -ir", pp: "sorti",
    pres: ["sors", "sors", "sort", "sortons", "sortez", "sortent"], impStem: "sort", futStem: "sortir",
    tipAux: "Uses être when going out (je suis sorti), but avoir if taking an object out (j'ai sorti le chien)!",
    ex: ["On sort dîner vendredi soir ?", "Shall we go out for dinner Friday night?"]
  },
  "sentir": {
    m: "to feel / to smell", irreg: true, group: "3rd group -ir", pp: "senti",
    pres: ["sens", "sens", "sent", "sentons", "sentez", "sentent"], impStem: "sent", futStem: "sentir",
    ex: ["Ça sent vraiment bon dans la cuisine !", "It smells really good in the kitchen!"]
  },
  "servir": {
    m: "to serve", irreg: true, group: "3rd group -ir", pp: "servi",
    pres: ["sers", "sers", "sert", "servons", "servez", "servent"], impStem: "serv", futStem: "servir",
    ex: ["Le petit-déjeuner est servi jusqu'à dix heures.", "Breakfast is served until 10 AM."]
  },
  "ouvrir": {
    m: "to open", irreg: true, group: "3rd group -ir (-er endings!)", pp: "ouvert",
    pres: ["ouvre", "ouvres", "ouvre", "ouvrons", "ouvrez", "ouvrent"], impStem: "ouvr", futStem: "ouvrir",
    tipExtra: "Ends in -ir, but conjugates just like an -er verb in Présent (j'ouvre, tu ouvres) + past participle ouvert!",
    ex: ["Le magasin ouvre à neuf heures.", "The shop opens at nine o'clock."]
  },
  "découvrir": {
    m: "to discover / to uncover", irreg: true, group: "3rd group -ir (-er endings!)", pp: "découvert",
    pres: ["découvre", "découvres", "découvre", "découvrons", "découvrez", "découvrent"],
    impStem: "découvr", futStem: "découvrir",
    tipPrep: "découvrir quelque chose takes a direct object: découvrir une nouvelle ville.",
    tipExtra: "Conjugates like ouvrir: je découvre, tu découvres, il découvre.",
    ex: ["Nous découvrons une nouvelle ville à vélo.", "We're discovering a new city by bike."]
  },
  "offrir": {
    m: "to offer / give (a gift)", irreg: true, group: "3rd group -ir (-er endings!)", pp: "offert",
    pres: ["offre", "offres", "offre", "offrons", "offrez", "offrent"], impStem: "offr", futStem: "offrir",
    tipExtra: "Conjugates like ouvrir: j'offre (present) and j'ai offert (past participle).",
    ex: ["Elle m'a offert un beau livre.", "She gave me a lovely book."]
  },
  "courir": {
    m: "to run", irreg: true, group: "Irregular -ir", pp: "couru",
    pres: ["cours", "cours", "court", "courons", "courez", "courent"], impStem: "cour", futStem: "courr", futMark: true,
    tipExtra: "Double 'r' in Future/Conditional (je courrai) and past participle couru!",
    ex: ["Je cours dans le parc tous les matins.", "I run in the park every morning."]
  },
  "mourir": {
    m: "to die", irreg: true, aux: "être", group: "Irregular -ir", pp: "mort",
    pres: ["meurs", "meurs", "meurt", "mourons", "mourez", "meurent"], impStem: "mour", futStem: "mourr", futMark: true,
    ex: ["Je meurs de faim !", "I'm starving (dying of hunger)!"]
  },
  // More Essential Irregulars
  "mettre": {
    m: "to put / to put on (clothes)", irreg: true, group: "Irregular -re", pp: "mis",
    pres: ["mets", "mets", "met", "mettons", "mettez", "mettent"], impStem: "mett", futStem: "mettr",
    tipExtra: "Single 't' in singular (je mets, il met), double 'tt' in plural (nous mettons).",
    ex: ["Mets ton manteau, il fait froid.", "Put on your coat, it's cold."]
  },
  "promettre": {
    m: "to promise", irreg: true, group: "Irregular -re (mettre family)", pp: "promis",
    pres: ["promets", "promets", "promet", "promettons", "promettez", "promettent"], impStem: "promett", futStem: "promettr",
    tipPrep: "promettre de + infinitive (Je promets de venir).",
    ex: ["Je te promets d'être à l'heure.", "I promise you to be on time."]
  },
  "dire": {
    m: "to say / to tell", irreg: true, group: "Irregular -re", pp: "dit",
    pres: ["dis", "dis", "dit", "disons", "dites", "disent"], impStem: "dis", futStem: "dir",
    tipPrep: "dire à qqn de faire qqch (tell someone to do something).",
    tipExtra: "Watch out for 'vous dites' (NOT 'disez' — just like vous faites)!",
    ex: ["Comment dit-on cela en français ?", "How do you say that in French?"]
  },
  "lire": {
    m: "to read", irreg: true, group: "Irregular -re", pp: "lu",
    pres: ["lis", "lis", "lit", "lisons", "lisez", "lisent"], impStem: "lis", futStem: "lir",
    ex: ["Je lis un roman français avant de dormir.", "I read a French novel before sleeping."]
  },
  "écrire": {
    m: "to write", irreg: true, group: "Irregular -re", pp: "écrit",
    pres: ["écris", "écris", "écrit", "écrivons", "écrivez", "écrivent"], impStem: "écriv", futStem: "écrir",
    tipPrep: "écrire quelque chose à quelqu'un: j'écris une lettre à mon ami.",
    tipExtra: "Adds a 'v' in plural forms: nous écrivons, vous écrivez, ils écrivent.",
    ex: ["J'écris les nouveaux verbes dans mon carnet.", "I write new verbs in my notebook."]
  },
  "croire": {
    m: "to believe / think", irreg: true, group: "Irregular -re", pp: "cru",
    pres: ["crois", "crois", "croit", "croyons", "croyez", "croient"], impStem: "croy", futStem: "croir",
    ex: ["Je crois qu'il va pleuvoir.", "I think it's going to rain."]
  },
  "suivre": {
    m: "to follow / to take (a course)", irreg: true, group: "Irregular -re", pp: "suivi",
    pres: ["suis", "suis", "suit", "suivons", "suivez", "suivent"], impStem: "suiv", futStem: "suivr",
    tipHomo: "'je suis' means BOTH 'I am' (être) AND 'I follow' (suivre) — context tells them apart!",
    ex: ["Je suis un cours de français en ligne.", "I am taking an online French course."]
  },
  "vivre": {
    m: "to live (be alive / experience)", irreg: true, group: "Irregular -re", pp: "vécu",
    pres: ["vis", "vis", "vit", "vivons", "vivez", "vivent"], impStem: "viv", futStem: "vivr",
    ex: ["Elle a vécu trois ans à Montréal.", "She lived in Montreal for three years."]
  },
  "rire": {
    m: "to laugh", irreg: true, group: "Irregular -re", pp: "ri",
    pres: ["ris", "ris", "rit", "rions", "riez", "rient"], impStem: "ri", futStem: "rir",
    ex: ["Ce film nous a fait beaucoup rire.", "That movie made us laugh a lot."]
  },
  "recevoir": {
    m: "to receive", irreg: true, group: "Irregular -oir", pp: "reçu",
    pres: ["reçois", "reçois", "reçoit", "recevons", "recevez", "reçoivent"], impStem: "recev", futStem: "recevr", futMark: true,
    ex: ["J'ai reçu ton message ce matin.", "I received your message this morning."]
  },
  "s'asseoir": {
    m: "to sit down", irreg: true, aux: "être", group: "Reflexive Irregular -oir", pp: "assis",
    pres: ["assieds", "assieds", "assied", "asseyons", "asseyez", "asseyent"], impStem: "assey", futStem: "assiér", futMark: true,
    ex: ["Asseyez-vous, je vous en prie.", "Have a seat, please."]
  },
  "falloir": {
    m: "to be necessary / must ('il faut')", impersonal: true, pp: "fallu",
    pres: ["", "", "faut", "", "", ""], impStem: "fall", futStem: "faudr",
    tipPrep: "il faut + infinitive (Il faut partir) OR il faut que + Subjonctif.",
    tipExtra: "'Il faudrait' (Conditionnel) softens 'must' into a polite 'we should / ought to'.",
    ex: ["Il faut réserver une table à l'avance.", "You have to book a table in advance."],
    ex2: ["Il faudrait partir bientôt.", "We ought to leave soon."]
  },
  "pleuvoir": {
    m: "to rain ('il pleut')", impersonal: true, pp: "plu",
    pres: ["", "", "pleut", "", "", ""], impStem: "pleuv", futStem: "pleuvr",
    ex: ["Il pleut beaucoup cet automne.", "It is raining a lot this autumn."],
    ex2: ["Il a plu toute la nuit.", "It rained all night."]
  },
  "neiger": {
    m: "to snow ('il neige')", impersonal: true, pp: "neigé",
    pres: ["", "", "neige", "", "", ""], impStem: "neige", futStem: "neiger",
    ex: ["Il neige souvent en janvier dans les Alpes.", "It often snows in January in the Alps."],
    ex2: ["Il a neigé toute la matinée.", "It snowed all morning."]
  },
  "asseoir": {
    m: "to sit / seat", irreg: true, group: "Irregular -oir", pp: "assis",
    pres: ["assieds", "assieds", "assied", "asseyons", "asseyez", "asseyent"], impStem: "assey", futStem: "assiér", futMark: true,
    tipExtra: "Usually used reflexively in everyday French: s'asseoir (Je m'assieds / Asseyez-vous).",
    ex: ["Asseyez-vous, je vous en prie.", "Have a seat, please."]
  },
  "conduire": {
    m: "to drive", irreg: true, group: "Irregular -uire (3rd group)", pp: "conduit",
    pres: ["conduis", "conduis", "conduit", "conduisons", "conduisez", "conduisent"], impStem: "conduis", futStem: "conduir",
    tipExtra: "All -uire verbs (conduire, traduire, construire, produire) follow this exact pattern!",
    ex: ["Elle conduit prudemment sous la pluie.", "She drives carefully in the rain."],
    ex2: ["J'ai conduit pendant trois heures.", "I drove for three hours."]
  },
  "peindre": {
    m: "to paint", irreg: true, group: "Irregular -eindre (3rd group)", pp: "peint",
    pres: ["peins", "peins", "peint", "peignons", "peignez", "peignent"], impStem: "peign", futStem: "peindr",
    tipExtra: "Like éteindre and craindre: singular drops 'd' (-s, -s, -t) and plural uses -gn- (nous peignons)!",
    ex: ["Il peint un paysage à l'aquarelle.", "He is painting a watercolor landscape."],
    ex2: ["Elle a peint les murs en blanc.", "She painted the walls white."]
  },
  // NOTE: no bare "souvenir" entry — it only exists as "se souvenir" above.
  // A bare entry with pronouns baked into its present forms ("me souviens"...)
  // produced wrong forms in every other tense ("je suis souvenu", "je souvenais").
  // Stem specs must always list bare forms; the engine adds me/te/se.
  // Stem-changing -er & Reflexive Duolingo Favorites
  "lever": {
    m: "to lift / to raise / get up", irreg: false, group: "Stem-changing -er", pp: "levé",
    pres: ["lève", "lèves", "lève", "levons", "levez", "lèvent"],
    presMark: [true, true, true, false, false, true], impStem: "lev", futStem: "lèver", futMark: true,
    ex: ["Lève la main si tu as une question.", "Raise your hand if you have a question."]
  },
  "se lever": {
    m: "to get up / stand up", irreg: false, aux: "être", group: "Reflexive stem-changing -er", pp: "levé",
    pres: ["lève", "lèves", "lève", "levons", "levez", "lèvent"],
    presMark: [true, true, true, false, false, true], impStem: "lev", futStem: "lèver", futMark: true,
    ex: ["Je me lève à sept heures tous les jours.", "I get up at seven o'clock every day."]
  },
  "promener": {
    m: "to walk (a dog) / take for a walk", irreg: false, group: "Stem-changing -er (e → è)", pp: "promené",
    pres: ["promène", "promènes", "promène", "promenons", "promenez", "promènent"],
    presMark: [true, true, true, false, false, true], impStem: "promen", futStem: "promèner", futMark: true,
    tipExtra: "With 'se' (se promener), it means 'to go for a walk/stroll'!",
    ex: ["Je promène le chien tous les matins.", "I walk the dog every morning."]
  },
  "acheter": {
    m: "to buy", irreg: false, group: "Stem-changing -er", pp: "acheté",
    pres: ["achète", "achètes", "achète", "achetons", "achetez", "achètent"],
    presMark: [true, true, true, false, false, true], impStem: "achet", futStem: "achèter", futMark: true,
    ex: ["Nous achetons du pain frais à la boulangerie.", "We buy fresh bread at the bakery."]
  },
  "appeler": {
    m: "to call", irreg: false, group: "Stem-changing -er (ll)", pp: "appelé",
    pres: ["appelle", "appelles", "appelle", "appelons", "appelez", "appellent"],
    presMark: [true, true, true, false, false, true], impStem: "appel", futStem: "appeller", futMark: true,
    ex: ["Je t'appelle dès que j'arrive.", "I'll call you as soon as I arrive."]
  },
  "s'appeler": {
    m: "to be named / called", irreg: false, aux: "être", group: "Reflexive stem-changing -er", pp: "appelé",
    pres: ["appelle", "appelles", "appelle", "appelons", "appelez", "appellent"],
    presMark: [true, true, true, false, false, true], impStem: "appel", futStem: "appeller", futMark: true,
    ex: ["Comment vous appelez-vous ?", "What is your name?"]
  },
  "rappeler": {
    m: "to call back / remind", irreg: false, group: "Stem-changing -er", pp: "rappelé",
    pres: ["rappelle", "rappelles", "rappelle", "rappelons", "rappelez", "rappellent"],
    presMark: [true, true, true, false, false, true], impStem: "rappel", futStem: "rappeller", futMark: true,
    tipExtra: "With 'se' (se rappeler), it means 'to remember' and takes NO 'de': Je me rappelle son nom!",
    ex: ["Je vous rappelle cet après-midi.", "I'll call you back this afternoon."]
  },
  "préférer": {
    m: "to prefer", irreg: false, group: "Stem-changing -er (é → è)", pp: "préféré",
    pres: ["préfère", "préfères", "préfère", "préférons", "préférez", "préfèrent"],
    presMark: [true, true, true, false, false, true], impStem: "préfér", futStem: "préférer",
    ex: ["Je préfère le thé au café.", "I prefer tea to coffee."]
  },
  "espérer": {
    m: "to hope", irreg: false, group: "Stem-changing -er (é → è)", pp: "espéré",
    pres: ["espère", "espères", "espère", "espérons", "espérez", "espèrent"],
    presMark: [true, true, true, false, false, true], impStem: "espér", futStem: "espérer",
    ex: ["J'espère que tout va bien !", "I hope everything is going well!"]
  },
  "essayer": {
    m: "to try / to try on", irreg: false, group: "Stem-changing -ayer", pp: "essayé",
    pres: ["essaie", "essaies", "essaie", "essayons", "essayez", "essaient"],
    presMark: [true, true, true, false, false, true], impStem: "essay", futStem: "essaier", futMark: true,
    tipPrep: "essayer DE + infinitive (J'essaie de comprendre).",
    ex: ["J'essaie de pratiquer un peu chaque soir.", "I try to practice a bit each evening."]
  },
  "payer": {
    m: "to pay (for)", irreg: false, group: "Stem-changing -ayer", pp: "payé",
    pres: ["paie", "paies", "paie", "payons", "payez", "paient"],
    presMark: [true, true, true, false, false, true], impStem: "pay", futStem: "paier", futMark: true,
    tipPrep: "No 'pour' needed! 'Je paie le café' already means 'I pay FOR the coffee'.",
    ex: ["On peut payer par carte ici ?", "Can we pay by card here?"]
  },
  "nettoyer": {
    m: "to clean", irreg: false, group: "Stem-changing -oyer (y → i)", pp: "nettoyé",
    pres: ["nettoie", "nettoies", "nettoie", "nettoyons", "nettoyez", "nettoient"],
    presMark: [true, true, true, false, false, true], impStem: "nettoy", futStem: "nettoier", futMark: true,
    tipExtra: "Stem rule: 'y' changes to 'i' before a silent 'e' (je nettoie, ils nettoient, je nettoierai)!",
    ex: ["Je nettoie la cuisine après le dîner.", "I clean the kitchen after dinner."],
    ex2: ["Nous avons nettoyé tout l'appartement.", "We cleaned the whole apartment."]
  },
  "envoyer": {
    m: "to send", irreg: true, group: "Irregular -oyer", pp: "envoyé",
    pres: ["envoie", "envoies", "envoie", "envoyons", "envoyez", "envoient"],
    presMark: [true, true, true, false, false, true], impStem: "envoy", futStem: "enverr", futMark: true,
    tipPrep: "envoyer qqch À qqn (J'envoie un message à mon ami).",
    tipExtra: "Watch out! Irregular Futur & Conditionnel stem: enverr- (j'enverrai, j'enverrais) — just like voir → verrai!",
    ex: ["Je t'envoie l'adresse par message.", "I'm sending you the address by text."],
    ex2: ["Elle m'a envoyé une carte postale.", "She sent me a postcard."]
  },
  "employer": {
    m: "to use / to employ", irreg: false, group: "Stem-changing -oyer (y → i)", pp: "employé",
    pres: ["emploie", "emploies", "emploie", "employons", "employez", "emploient"],
    presMark: [true, true, true, false, false, true], impStem: "employ", futStem: "emploier", futMark: true,
    ex: ["Quel mot est-ce que tu emploies ici ?", "Which word do you use here?"]
  },
  "ennuyer": {
    m: "to bore / to annoy", irreg: false, group: "Stem-changing -uyer (y → i)", pp: "ennuyé",
    pres: ["ennuie", "ennuies", "ennuie", "ennuyons", "ennuyez", "ennuient"],
    presMark: [true, true, true, false, false, true], impStem: "ennuy", futStem: "ennuier", futMark: true,
    tipExtra: "Reflexive 's'ennuyer' means 'to be bored' (Je m'ennuie = I'm bored).",
    ex: ["Ce long discours m'ennuie un peu.", "This long speech bores me a little."]
  },
  "jeter": {
    m: "to throw (away)", irreg: false, group: "Stem-changing -er (tt)", pp: "jeté",
    pres: ["jette", "jettes", "jette", "jetons", "jetez", "jettent"],
    presMark: [true, true, true, false, false, true], impStem: "jet", futStem: "jetter", futMark: true,
    ex: ["Ne jette pas ce papier, s'il te plaît.", "Don't throw away that paper, please."]
  },
  "répéter": {
    m: "to repeat / to rehearse", irreg: false, group: "Stem-changing -er (é → è)", pp: "répété",
    pres: ["répète", "répètes", "répète", "répétons", "répétez", "répètent"],
    presMark: [true, true, true, false, false, true], impStem: "répét", futStem: "répéter",
    ex: ["Pouvez-vous répéter plus lentement ?", "Can you repeat more slowly?"]
  },
  "célébrer": {
    m: "to celebrate", irreg: false, group: "Stem-changing -er (é → è)", pp: "célébré",
    pres: ["célèbre", "célèbres", "célèbre", "célébrons", "célébrez", "célèbrent"],
    presMark: [true, true, true, false, false, true], impStem: "célébr", futStem: "célébrer",
    ex: ["Nous célébrons son anniversaire ce soir.", "We are celebrating his birthday tonight."]
  },
  "se promener": {
    m: "to take a walk / stroll", irreg: false, aux: "être", group: "Reflexive stem-changing -er", pp: "promené",
    pres: ["promène", "promènes", "promène", "promenons", "promenez", "promènent"],
    presMark: [true, true, true, false, false, true], impStem: "promen", futStem: "promèner", futMark: true,
    ex: ["Nous nous promenons dans le parc.", "We are taking a walk in the park."]
  },
  "se reposer": {
    m: "to rest", ex: ["Je me repose un peu le dimanche.", "I rest a bit on Sundays."]
  },
  "se dépêcher": {
    m: "to hurry up", tipPrep: "se dépêcher DE + verb (Dépêche-toi de finir !).", ex: ["Je me dépêche pour ne pas rater le train.", "I'm hurrying so I don't miss the train."]
  },
  "se coucher": {
    m: "to go to bed", ex: ["Je me couche vers minuit.", "I go to bed around midnight."]
  },
  "coucher": {
    m: "to go to bed / put to bed", tipExtra: "Usually reflexive 'se coucher' when meaning 'to go to bed' (Je me couche tôt).", ex: ["Nous couchons les enfants à vingt heures.", "We put the children to bed at 8 PM."]
  },
  "s'habiller": {
    m: "to get dressed", ex: ["Les enfants s'habillent vite.", "The kids get dressed quickly."]
  },
  "se réveiller": {
    m: "to wake up", ex: ["Elle se réveille sans réveil.", "She wakes up without an alarm."]
  },
  "réveiller": {
    m: "to wake (someone) up", tipExtra: "With 'se' (se réveiller), it means to wake up on your own!", ex: ["Le bruit a réveillé tout le monde.", "The noise woke everyone up."]
  },
  "se brosser": {
    m: "to brush (one's teeth / hair)", tipExtra: "Agreement: Elle s'est brossée (alone) but Elle s'est brossé les dents — no agreement when a body part follows.", ex: ["Je me brosse les dents matin et soir.", "I brush my teeth morning and night."]
  },
  "brosser": {
    m: "to brush (one's teeth / hair)", tipExtra: "With body parts in French, use reflexive se brosser + definite article (Je me brosse les dents)!", ex: ["Elle se brosse les cheveux devant le miroir.", "She brushes her hair in front of the mirror."]
  },
  "se laver": {
    m: "to wash up / wash oneself", tipExtra: "Agreement: Elle s'est lavée (alone) but Elle s'est lavé les mains — no agreement when a body part follows.", ex: ["Il se lave les mains avant le repas.", "He washes his hands before the meal."]
  },
  "laver": {
    m: "to wash", ex: ["Nous lavons la voiture le samedi.", "We wash the car on Saturdays."]
  },
  "se préparer": {
    m: "to get ready / prepare oneself", ex: ["Je me prépare pour la fête.", "I'm getting ready for the party."]
  },
  "préparer": {
    m: "to prepare", ex: ["Il prépare le dîner pour toute la famille.", "He is preparing dinner for the whole family."]
  },
  // High-Frequency Regular -er, -ir, -re Verbs
  "parler": { m: "to speak / talk", tipPrep: "parler à qqn (to someone) · parler de qqch (about something).", ex: ["Vous parlez très bien français !", "You speak French very well!"] },
  "manger": { m: "to eat", tipExtra: "Spelling rule: keeps 'e' in nous mangeons so the 'g' stays soft!", ex: ["Nous mangeons ensemble à midi.", "We eat together at noon."] },
  "nager": { m: "to swim", tipExtra: "Spelling rule: keeps 'e' in nous nageons and je nageais so the 'g' stays soft!", ex: ["Nous nageons dans la mer chaque été.", "We swim in the sea every summer."] },
  "changer": { m: "to change", tipPrep: "changer DE + noun (sans article) = to change/switch (changer de train)!", tipExtra: "Keeps 'e' in nous changeons so the 'g' stays soft.", ex: ["Nous changeons de train à Lyon.", "We change trains in Lyon."] },
  "commencer": { m: "to start / begin", tipPrep: "commencer à + verb (Il commence à neiger).", tipExtra: "Spelling rule: 'c' becomes 'ç' in nous commençons!", ex: ["Le film commence à vingt heures.", "The movie starts at 8 PM."] },
  "voyager": { m: "to travel", tipExtra: "Keeps 'e' in nous voyageons so the 'g' stays soft.", ex: ["Nous voyageons souvent en train.", "We often travel by train."] },
  "dessiner": { m: "to draw", ex: ["Les enfants dessinent des animaux.", "The children are drawing animals."] },
  "attraper": { m: "to catch", ex: ["Dépêche-toi pour attraper le bus !", "Hurry up to catch the bus!"] },
  "arrêter": { m: "to stop / arrest", tipPrep: "arrêter DE + verb (Il a arrêté de fumer).", ex: ["La pluie s'est enfin arrêtée.", "The rain finally stopped."] },
  "rencontrer": { m: "to meet (by chance / for the first time)", tipExtra: "Use rencontrer for meeting someone new; use retrouver for meeting up as planned!", ex: ["J'ai rencontré un vieil ami au café.", "I ran into an old friend at the café."] },
  "coûter": { m: "to cost", ex: ["Combien coûte ce billet de train ?", "How much does this train ticket cost?"] },
  "inviter": { m: "to invite", tipPrep: "inviter qqn À + infinitive/noun (Je t'invite à dîner).", ex: ["Nous invitons nos voisins ce soir.", "We are inviting our neighbors tonight."] },
  "apporter": { m: "to bring (an object)", tipExtra: "apporter = bring a thing you carry · amener = bring a person/pet!", ex: ["J'apporte un dessert pour la soirée.", "I'm bringing a dessert for the party."] },
  "chanter": { m: "to sing", ex: ["Elle chante une chanson française.", "She is singing a French song."] },
  "danser": { m: "to dance", ex: ["Nous dansons toute la nuit.", "We dance all night."] },
  "passer": { m: "to spend (time) / to pass", aux: "être", tipAux: "Uses être for movement (je suis passé chez toi) and avoir for spending time or taking an exam (j'ai passé un bon week-end / j'ai passé un examen)!", ex: ["Nous passons nos vacances en Bretagne.", "We spend our vacation in Brittany."] },
  "réserver": { m: "to reserve / to book", ex: ["J'ai réservé une table pour deux personnes.", "I booked a table for two people."] },
  "voler": { m: "to fly / to steal", ex: ["L'avion vole au-dessus des nuages.", "The plane flies above the clouds."] },
  "pêcher": { m: "to fish", tipExtra: "Don't confuse pêcher (to fish, circumflex ê) with pécher (to sin) or la pêche (peach/fishing)!", ex: ["Mon grand-père aime pêcher au bord du lac.", "My grandfather likes to fish by the lake."] },
  "visiter": { m: "to visit (a place)", tipExtra: "Watch out! visiter is ONLY for places/museums/cities — for people, say 'rendre visite à'!", ex: ["Nous visitons le musée du Louvre.", "We are visiting the Louvre museum."] },
  "tourner": { m: "to turn", ex: ["Tournez à gauche après le pont.", "Turn left after the bridge."] },
  "ressembler": { m: "to resemble / to look like", tipPrep: "Always takes À: ressembler à qqn (Il ressemble à son père)!", ex: ["Tu ressembles beaucoup à ta mère.", "You look a lot like your mother."] },
  "utiliser": { m: "to use", ex: ["J'utilise cette application tous les jours.", "I use this app every day."] },
  "porter": { m: "to wear / to carry", ex: ["Elle porte un manteau vert aujourd'hui.", "She is wearing a green coat today."] },
  "vérifier": { m: "to check / to verify", ex: ["Je vérifie les horaires du train.", "I'm checking the train schedule."] },
  "montrer": { m: "to show", tipPrep: "montrer qqch À qqn (Montre-moi ta photo).", ex: ["Il nous montre le chemin sur la carte.", "He shows us the way on the map."] },
  "fumer": { m: "to smoke", ex: ["Il est interdit de fumer ici.", "Smoking is prohibited here."] },
  "aimer": { m: "to like / to love", tipExtra: "Alone with a person = love (Je t'aime); with bien = like (J'aime bien Paul)!", ex: ["J'aime écouter de la musique française.", "I like listening to French music."] },
  "adorer": { m: "to love / adore", ex: ["Elle adore le chocolat noir.", "She loves dark chocolate."] },
  "détester": { m: "to hate", ex: ["Il déteste être en retard.", "He hates being late."] },
  "habiter": { m: "to live (reside in)", tipPrep: "habiter à + city · habiter en/au + country.", ex: ["J'habite dans un quartier calme.", "I live in a quiet neighborhood."] },
  "travailler": { m: "to work", ex: ["Elle travaille de la maison le vendredi.", "She works from home on Fridays."] },
  "étudier": { m: "to study", ex: ["Nous étudions la grammaire française.", "We are studying French grammar."] },
  "chercher": { m: "to look for", tipPrep: "No 'pour'! 'Je cherche mes clés' = I'm looking FOR my keys.", ex: ["Qu'est-ce que tu cherches ?", "What are you looking for?"] },
  "penser": { m: "to think", tipPrep: "penser À (think about/have in mind) vs. penser DE (have an opinion about)!", ex: ["Qu'est-ce que tu penses de ce film ?", "What do you think of this movie?"] },
  "jouer": { m: "to play", tipPrep: "jouer À + sport/game (jouer au foot) vs. jouer DE + instrument (jouer du piano)!", ex: ["Il joue de la guitare depuis cinq ans.", "He has played guitar for five years."] },
  "regarder": { m: "to watch / look at", tipPrep: "No 'at'! 'Regarde la photo' = Look AT the photo.", ex: ["Nous regardons une série française.", "We are watching a French series."] },
  "écouter": { m: "to listen to", tipPrep: "No 'à'! 'J'écoute un podcast' = I listen TO a podcast.", ex: ["J'écoute la radio dans la voiture.", "I listen to the radio in the car."] },
  "marcher": { m: "to walk / to work (function)", tipExtra: "'Ça marche !' is super common in French for 'That works / Sounds good!'", ex: ["Nous marchons le long de la rivière.", "We walk along the river."] },
  "cuisiner": { m: "to cook", ex: ["J'aime cuisiner pour mes amis.", "I love cooking for my friends."] },
  "déranger": {
    m: "to disturb / to bother",
    ex: ["Excusez-moi de vous déranger.", "Sorry to bother you."]
  },
  "prêter": {
    m: "to lend",
    tipPrep: "prêter quelque chose à quelqu'un = to lend something to someone.",
    ex: ["Je peux te prêter mon livre.", "I can lend you my book."]
  },
  "casser": { m: "to break", ex: ["Il casse une branche sèche.", "He breaks a dry branch."] },
  "couper": { m: "to cut", ex: ["Elle coupe le pain en tranches.", "She slices the bread."] },
  "décider": { m: "to decide", tipPrep: "décider de + infinitive", ex: ["Nous décidons de partir tôt.", "We decide to leave early."] },
  "expliquer": { m: "to explain", ex: ["Il explique la règle aux élèves.", "He explains the rule to the students."] },
  "laisser": { m: "to leave / to let", ex: ["Je laisse les clés sur la table.", "I leave the keys on the table."] },
  "mouiller": { m: "to wet / to get something wet", ex: ["La pluie mouille nos chaussures.", "The rain gets our shoes wet."] },
  "poser": { m: "to put down / to ask (a question)", ex: ["Elle pose son sac par terre.", "She sets her bag down on the floor."] },
  "présenter": { m: "to introduce / to present", ex: ["Je présente mon frère à mes amis.", "I introduce my brother to my friends."] },
  "ranger": { m: "to put away / to tidy", ex: ["Nous rangeons les livres sur l'étagère.", "We put the books away on the shelf."] },
  "retourner": {
    m: "to go back / to turn something over", aux: "être",
    tipAux: "Use être when going back (elle est retournée au travail) and avoir with a direct object (elle a retourné la crêpe).",
    ex: ["Elle retourne au travail après le déjeuner.", "She goes back to work after lunch."]
  },
  "revoir": {
    m: "to see again / to review", irreg: true, pp: "revu",
    pres: ["revois", "revois", "revoit", "revoyons", "revoyez", "revoient"], impStem: "revoy", futStem: "reverr", futMark: true,
    ex: ["Je revois mes amis demain.", "I see my friends again tomorrow."]
  },
  "disputer": {
    m: "to contest / to scold (informal)",
    ex: ["Les deux équipes disputent la finale.", "The two teams are playing in the final."]
  },
  "occuper": {
    m: "to occupy / to take up / to keep busy",
    ex: ["Ce meuble occupe trop de place.", "This piece of furniture takes up too much space."]
  },
  "demander": { m: "to ask (for)", tipPrep: "demander À qqn DE faire qqch.", ex: ["Je vais demander l'addition.", "I'm going to ask for the bill."] },
  "donner": { m: "to give", ex: ["Peux-tu me donner un coup de main ?", "Can you give me a hand?"] },
  "trouver": { m: "to find", ex: ["J'ai enfin trouvé mon passeport !", "I finally found my passport!"] },
  "aider": { m: "to help", tipPrep: "aider qqn À faire qqch (Elle m'aide à réviser).", ex: ["Merci de m'avoir aidé !", "Thank you for helping me!"] },
  "oublier": { m: "to forget", tipPrep: "oublier DE + verb (N'oublie pas d'appeler).", ex: ["J'ai oublié mon parapluie.", "I forgot my umbrella."] },
  "arriver": { m: "to arrive / to happen", aux: "être", tipPrep: "arriver à + verb = to manage to do something!", ex: ["Nous sommes arrivés à l'heure.", "We arrived on time."] },
  "rester": { m: "to stay", aux: "être", tipExtra: "False friend: rester means TO STAY, never 'to rest' (that's se reposer)!", ex: ["On est restés à la maison dimanche.", "We stayed home on Sunday."] },
  "entrer": { m: "to enter", aux: "être", ex: ["Elle est entrée dans la salle.", "She entered the room."] },
  "rentrer": { m: "to return home", aux: "être", ex: ["À quelle heure tu rentres ce soir ?", "What time are you coming home tonight?"] },
  "monter": { m: "to go up / get on", aux: "être", ex: ["Nous sommes montés au dernier étage.", "We went up to the top floor."] },
  "descendre": { m: "to go down / get off", aux: "être", ex: ["Je descends à la prochaine station.", "I get off at the next station."] },
  "tomber": { m: "to fall", aux: "être", ex: ["La neige est tombée toute la matinée.", "Snow fell all morning."] },
  "finir": { m: "to finish", tipPrep: "finir DE + verb (J'ai fini de lire).", ex: ["Ils finissent leurs devoirs avant le dîner.", "They finish their homework before dinner."] },
  "choisir": { m: "to choose", tipPrep: "choisir DE + verb.", ex: ["Elle a choisi la table près de la fenêtre.", "She chose the table by the window."] },
  "réussir": { m: "to succeed / pass (an exam)", tipPrep: "réussir un examen (no 'à'!) · réussir À faire qqch.", ex: ["Il a réussi son examen de français !", "He passed his French exam!"] },
  "remplir": { m: "to fill (out)", ex: ["Veuillez remplir ce formulaire.", "Please fill out this form."] },
  "attendre": { m: "to wait (for)", tipPrep: "False friend: attendre = to WAIT for (to attend = assister à)! No 'pour' needed.", ex: ["J'attends le bus depuis dix minutes.", "I've been waiting for the bus for ten minutes."] },
  "vendre": { m: "to sell", ex: ["Ils vendent des fruits frais au marché.", "They sell fresh fruit at the market."] },
  "répondre": { m: "to answer / reply", tipPrep: "Always takes À: répondre à une question / répondre à Marie!", ex: ["Elle n'a pas encore répondu à mon e-mail.", "She hasn't replied to my email yet."] },
  "entendre": { m: "to hear", ex: ["Tu entends cette musique ?", "Do you hear that music?"] },
  "perdre": { m: "to lose / waste (time)", ex: ["Ne perdons pas de temps !", "Let's not waste time!"] },
  "rendre": { m: "to give back / return (an object)", tipExtra: "rendre visite à qqn = to visit a person (visiter is only for places!).", ex: ["Nous rendons visite à nos grands-parents.", "We are visiting our grandparents."] }
};

export function stripAccents(str) {
  return String(str || "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .replace(/œ/g, "oe")
    .replace(/æ/g, "ae")
    .trim();
}

// Build full offline dictionary + automatic reverse conjugated lookup index
export const OFFLINE_DICTIONARY = Object.create(null);
export const CONJUGATED_INDEX = Object.create(null);
export const UNACCENTED_INDEX = Object.create(null);

for (const [inf, spec] of Object.entries(SPECS)) {
  const entry = buildFromSpec(inf, spec);
  OFFLINE_DICTIONARY[inf] = entry;

  const unaccentedInf = stripAccents(inf);
  if (!UNACCENTED_INDEX[unaccentedInf]) {
    UNACCENTED_INDEX[unaccentedInf] = inf;
  }

  for (const forms of Object.values(entry.tenses)) {
    for (const rawForm of forms) {
      if (rawForm.startsWith("—")) continue;
      const cleanFull = rawForm.replace(/\*/g, "").replace(/\(e\)|\(s\)/g, "").toLowerCase().trim();
      // First-wins ensures higher-priority core verbs (like être) take precedence over verbs like suivre
      if (!CONJUGATED_INDEX[cleanFull]) {
        CONJUGATED_INDEX[cleanFull] = inf;
      }
      const unaccentedFull = stripAccents(cleanFull);
      if (!UNACCENTED_INDEX[unaccentedFull]) {
        UNACCENTED_INDEX[unaccentedFull] = inf;
      }

      // Also index bare verb token(s) without subject pronoun
      const withoutSubj = cleanFull
        .replace(/^(il\/elle|ils\/elles|nous|vous|tu|je)\s+/, "")
        .replace(/^j'/, "")
        .trim();
      if (withoutSubj && withoutSubj.length >= 2) {
        if (!CONJUGATED_INDEX[withoutSubj]) {
          CONJUGATED_INDEX[withoutSubj] = inf;
        }
        const unaccentedWithout = stripAccents(withoutSubj);
        if (!UNACCENTED_INDEX[unaccentedWithout]) {
          UNACCENTED_INDEX[unaccentedWithout] = inf;
        }
      }
    }
  }
  if (entry.pastParticiple) {
    for (const suffix of ["", "e", "s", "es"]) {
      const ppForm = entry.pastParticiple + suffix;
      if (!CONJUGATED_INDEX[ppForm]) {
        CONJUGATED_INDEX[ppForm] = inf;
      }
      const unaccentedPp = stripAccents(ppForm);
      if (!UNACCENTED_INDEX[unaccentedPp]) {
        UNACCENTED_INDEX[unaccentedPp] = inf;
      }
    }
  }
}

// English meanings (and examples) for reflexive twins whose reflexive form is
// NOT itself in the offline pack. The base verb's meaning is often different
// ("passer" = to spend/pass, but "se passer" = to happen), so a reflexive
// entry built from the base verb must NOT inherit the base meaning.
// A real example gives each audited form a practice question with the right construction.
function reflexiveStudy(meaning, [subject, form, complement, en], details = {}) {
  const fr = `${subject} ${form} ${complement}.`;
  return {
    m: meaning,
    ex: [fr, en],
    examples: [{fr, en}],
    quiz: {tense: "Présent", sentence: `${subject} ____ ${complement}.`, en, answer: form, explanation: fr},
    ...details
  };
}

function participleVariants(masculine, feminine, masculinePlural, femininePlural) {
  const combine = (...forms) => [...new Set(forms)].join(" / ");
  const singular = combine(masculine, feminine);
  const plural = combine(masculinePlural, femininePlural);
  return [singular, singular, singular, plural, combine(masculine, feminine, masculinePlural, femininePlural), plural];
}

const AUDITED_REFLEXIVES = {
  "s'aider": reflexiveStudy("to use something as an aid", ["Elle", "s'aide", "d'une carte", "She uses a map to help her find her way."], {
    tipPrep: "s'aider de + noun: use something to help oneself."
  }),
  "s'attendre": reflexiveStudy("to expect", ["Nous", "nous attendons", "à un retard", "We expect a delay."], {
    tipPrep: "s'attendre à + noun or infinitive."
  }),
  "se casser": reflexiveStudy("to break a part of one's body", ["Elle", "se casse", "le bras en tombant", "She breaks her arm in a fall."], {
    agreeWithSubject: false, tipPrep: "se casser + a body part: se casser le bras.",
    tipAux: "Use être. Cassé does not agree with the subject when the body part follows: elle s'est cassé le bras."
  }),
  "se connaître": reflexiveStudy("to know each other / to know oneself", ["Elles", "se connaissent", "depuis l'école", "They've known each other since school."]),
  "se couper": reflexiveStudy("to cut oneself", ["Il", "se coupe", "en se rasant", "He cuts himself while shaving."], {
    tipAux: "Use être. Compare elle s'est coupée (herself) and elle s'est coupé le doigt (her finger)."
  }),
  "se croire": reflexiveStudy("to think oneself to be", ["Il", "se croit", "invincible", "He thinks he's invincible."]),
  "se décider": reflexiveStudy("to make up one's mind", ["Elle", "se décide", "à partir", "She makes up her mind to leave."], {
    tipPrep: "se décider à + infinitive."
  }),
  "se devoir": reflexiveStudy("to feel obliged", ["Nous", "nous devons", "d'agir", "We feel obliged to act."], {
    tipPrep: "se devoir de + infinitive.",
    agreementForms: participleVariants("dû", "due", "dus", "dues"),
    tipAux: "Use être. Dû has a circumflex only in the masculine singular: dû, due, dus, dues."
  }),
  "se dire": reflexiveStudy("to say to oneself / to say to each other", ["Elle", "se dit", "que tout ira bien", "She tells herself that everything will be fine."], {
    agreeWithSubject: false,
    tipAux: "Use être. In the sense of saying something to oneself or each other, there is no subject agreement: elles se sont dit bonjour."
  }),
  "se donner": reflexiveStudy("to give oneself something", ["Je", "me donne", "du temps pour réfléchir", "I give myself time to think."], {
    agreeWithSubject: false,
    tipAux: "Use être. The thing given is the direct object: elles se sont donné du temps."
  }),
  "s'essayer": reflexiveStudy("to try one's hand at something", ["Elle", "s'essaie", "au dessin", "She tries her hand at drawing."], {
    tipPrep: "s'essayer à + activity."
  }),
  "s'expliquer": reflexiveStudy("to explain oneself / to talk things through", ["Ils", "s'expliquent", "après le malentendu", "They talk things through after the misunderstanding."]),
  "se laisser": reflexiveStudy("to let oneself be affected / to let something happen to oneself", ["Elle", "se laisse", "convaincre par ses amis", "She lets her friends persuade her."], {
    agreeWithSubject: false, tipPrep: "se laisser + infinitive.",
    tipAux: "Use être. Under the 1990 spelling recommendations, laissé stays invariable before an infinitive: elle s'est laissé convaincre."
  }),
  "se montrer": reflexiveStudy("to show oneself / to behave in a certain way", ["Il", "se montre", "patient avec les enfants", "He is patient with the children."]),
  "se mouiller": reflexiveStudy("to get oneself wet", ["Elle", "se mouille", "sous la pluie", "She gets wet in the rain."]),
  "s'offrir": reflexiveStudy("to treat oneself to something", ["Nous", "nous offrons", "un café", "We treat ourselves to a coffee."], {
    agreeWithSubject: false,
    tipAux: "Use être. The thing offered is the direct object: elles se sont offert un café."
  }),
  "s'ouvrir": reflexiveStudy("to open up / to come open", ["La porte", "s'ouvre", "automatiquement", "The door opens automatically."]),
  "se parler": reflexiveStudy("to talk to each other", ["Ils", "se parlent", "tous les jours", "They talk to each other every day."], {
    agreeWithSubject: false, tipPrep: "parler à quelqu'un is indirect, so se means 'to each other' here.",
    tipAux: "Use être. Parlé does not agree with the subject: elles se sont parlé."
  }),
  "se porter": reflexiveStudy("to fare / to be in a condition", ["Elle", "se porte", "bien", "She's doing well."], {
    tipPrep: "se porter bien or mal: to be doing well or poorly."
  }),
  "se poser": reflexiveStudy("to land / to come to rest", ["L'avion", "se pose", "sans problème", "The plane lands without a problem."]),
  "se prendre": reflexiveStudy("to think of oneself as", ["Il", "se prend", "pour un expert", "He thinks he's an expert."], {
    tipPrep: "se prendre pour + noun.",
    agreementForms: participleVariants("pris", "prise", "pris", "prises"),
    tipAux: "Use être. Pris is used for both masculine singular and masculine plural; the feminine forms are prise and prises."
  }),
  "se présenter": reflexiveStudy("to introduce oneself / to show up", ["Elle", "se présente", "à ses nouveaux collègues", "She introduces herself to her new colleagues."]),
  "se ranger": reflexiveStudy("to move to one side / to side with someone", ["Nous", "nous rangeons", "sur le côté", "We move to the side."]),
  "se rencontrer": reflexiveStudy("to meet each other", ["Nous", "nous rencontrons", "parfois au marché", "We sometimes meet at the market."]),
  "se réserver": reflexiveStudy("to set something aside for oneself", ["Je", "me réserve", "une heure pour lire", "I set aside an hour for myself to read."], {
    agreeWithSubject: false,
    tipAux: "Use être. The thing reserved is the direct object: elles se sont réservé une heure."
  }),
  "se retourner": reflexiveStudy("to turn around", ["Elle", "se retourne", "en entendant son nom", "She turns around when she hears her name."]),
  "se revoir": reflexiveStudy("to see each other again", ["Ils", "se revoient", "chaque été", "They see each other again every summer."]),
  "se tourner": reflexiveStudy("to turn toward / to turn to someone", ["Elle", "se tourne", "vers son frère pour demander conseil", "She turns to her brother for advice."], {
    tipPrep: "se tourner vers + person, place, or option."
  })
};

const REFLEXIVE_INFO = {
  ...AUDITED_REFLEXIVES,
  "se découvrir": reflexiveStudy("to uncover oneself / to discover a talent or interest in oneself",
    ["Il", "se découvre", "en entrant dans l'église", "He takes off his hat as he enters the church."], {
      tipPrep: "se découvrir + noun can mean discovering something about oneself: elle se découvre une passion pour le dessin.",
      tipAux: "Use être. Compare elle s'est découverte (she uncovered herself) and elle s'est découvert une passion (she discovered a passion of her own)."
    }),
  "s'écrire": reflexiveStudy("to write to each other / to be written or spelled",
    ["Nous", "nous écrivons", "souvent", "We write to each other often."], {
      agreeWithSubject: false,
      tipPrep: "s'écrire means to write to each other. It also describes spelling: ce mot s'écrit avec deux p.",
      tipAux: "Use être. The table shows the reciprocal meaning, in which écrit stays the same: elles se sont écrit."
    }),
  "se passer": { m: "to happen / to do without", tipPrep: "se passer de qqch = to do without something.", ex: ["Ça s'est bien passé.", "It went well."] },
  "se rendre": { m: "to go (to a place) / to surrender", tipPrep: "se rendre à + place (Je me rends au travail).", ex: ["Je me rends au travail à huit heures.", "I go to work at eight o'clock."] },
  "se demander": { m: "to wonder", ex: ["Je me demande pourquoi.", "I wonder why."] },
  "se trouver": { m: "to be located / to find oneself", ex: ["Où se trouve la gare ?", "Where is the train station?"] },
  "s'entendre": { m: "to get along (with each other)", ex: ["Ils s'entendent très bien.", "They get along very well."] },
  "se sentir": { m: "to feel (well / ill)", ex: ["Je me sens fatigué.", "I feel tired."] },
  "se tromper": { m: "to be mistaken", ex: ["Je me suis trompé de numéro.", "I dialled the wrong number."] },
  "se rappeler": { m: "to remember", tipPrep: "No 'de': Je me rappelle son nom.", ex: ["Je me rappelle son nom.", "I remember his name."] },
  "se faire": { m: "to get (something) done", ex: ["Je me fais couper les cheveux.", "I'm getting my hair cut."] },
  "se voir": { m: "to see each other / to meet", ex: ["On se voit demain ?", "Shall we see each other tomorrow?"] },
  "se servir": { m: "to help oneself / to use", ex: ["Servez-vous, je vous en prie.", "Help yourself, please."] },
  "se mettre": { m: "to put oneself / to start", tipPrep: "se mettre à + infinitive = to start doing something.", ex: ["Je me mets au travail.", "I'm getting down to work."] },
  "se perdre": { m: "to get lost", ex: ["Je me suis perdu dans la ville.", "I got lost in the city."] },
  "se plaindre": { m: "to complain", tipPrep: "se plaindre de qqch.", ex: ["Il se plaint du bruit.", "He complains about the noise."] },
  "se retrouver": { m: "to meet up / to find oneself", ex: ["On se retrouve au café ?", "Shall we meet at the café?"] },
  "se marier": { m: "to get married", ex: ["Ils se marient en juin.", "They're getting married in June."] },
  "s'inquiéter": {
    m: "to worry",
    ex: ["Ne t'inquiète pas.", "Don't worry."],
    conjugation: {
      pres: ["inquiète", "inquiètes", "inquiète", "inquiétons", "inquiétez", "inquiètent"],
      presMark: [true, true, true, false, false, true],
      impStem: "inquiét", futStem: "inquiéter", pp: "inquiété", group: "1st group · Reflexive stem-changing -er"
    }
  },
  "se méfier": { m: "to distrust / to be wary of", tipPrep: "se méfier de quelque chose ou de quelqu’un.", ex: ["Elle se méfie des promesses trop belles.", "She is wary of promises that sound too good."] },
  "se déranger": {
    m: "to go out of one's way / to take the trouble",
    ex: ["Merci de vous être dérangé pour moi.", "Thank you for going out of your way for me."]
  },
  "se prêter": {
    m: "to lend itself to / to agree to take part in",
    tipPrep: "se prêter à quelque chose = to lend itself to something or to go along with it.",
    ex: ["Ce sujet se prête bien à la discussion.", "This topic lends itself well to discussion."]
  },
  "se disputer": {
    m: "to argue / to quarrel",
    tipPrep: "se disputer avec quelqu'un = to argue with someone.",
    ex: ["Elle se dispute souvent avec son frère.", "She often argues with her brother."]
  },
  "s'occuper": { m: "to take care of / to look after", tipPrep: "s'occuper de qqch / qqn.", ex: ["Je m'occupe des enfants.", "I'm looking after the children."] },
  "se baigner": { m: "to go swimming / to bathe", ex: ["On se baigne dans le lac.", "We swim in the lake."] },
  "se blesser": { m: "to hurt oneself", ex: ["Il s'est blessé au genou.", "He hurt his knee."] },
  "se calmer": { m: "to calm down", ex: ["Calme-toi !", "Calm down!"] },
  "se changer": { m: "to get changed", ex: ["Je me change avant de sortir.", "I get changed before going out."] },
  "se coiffer": { m: "to do one's hair", ex: ["Elle se coiffe devant le miroir.", "She does her hair in front of the mirror."] },
  "se conduire": { m: "to behave", ex: ["Conduis-toi bien.", "Behave yourself."] },
  "se connecter": { m: "to log in / connect", ex: ["Je me connecte à mon compte.", "I log in to my account."] },
  "se déplacer": { m: "to move around / to travel", ex: ["Je me déplace en vélo.", "I get around by bike."] },
  "se détendre": { m: "to relax", ex: ["Je me détends après le travail.", "I relax after work."] },
  "s'endormir": { m: "to fall asleep", ex: ["Je m'endors vite.", "I fall asleep quickly."] },
  "s'énerver": { m: "to get angry / annoyed", ex: ["Il s'énerve facilement.", "He gets annoyed easily."] },
  "s'excuser": { m: "to apologise", ex: ["Excusez-moi.", "Excuse me. / I'm sorry."] },
  "se fâcher": { m: "to get angry", ex: ["Ne te fâche pas.", "Don't get angry."] },
  "s'installer": { m: "to settle in / to sit down", ex: ["Installez-vous.", "Make yourselves comfortable."] },
  "se maquiller": { m: "to put on makeup", ex: ["Elle se maquille le matin.", "She puts on makeup in the morning."] },
  "s'ennuyer": { m: "to be bored", ex: ["Je m'ennuie.", "I'm bored."] },
  "s'arrêter": { m: "to stop (oneself)", ex: ["Arrêtez-vous ici.", "Stop here."] }
};

// Build a correct reflexive entry from a base verb already in the offline pack.
// Uses the base verb's stems / past participle, but adds the reflexive
// pronouns in every tense, forces être, and uses the reflexive meaning above
// (never the base verb's meaning). Returns null if the base isn't offline.
function buildReflexiveFromBase(reflexiveInf) {
  const inf = String(reflexiveInf || "").toLowerCase().replace(/’/g, "'").trim();
  const base = inf.startsWith("se ") ? inf.slice(3).trim() : inf.startsWith("s'") ? inf.slice(2).trim() : null;
  if (!base) return null;
  const info = REFLEXIVE_INFO[inf] || {};
  if (!info.m && REFLEXIVE_TWINS[base] !== inf) return null;
  // Base verb not in the offline pack (e.g. "tromper", "baigner"): if we know
  // the reflexive meaning AND the base is a regular -er verb, the engine can
  // generate it safely from scratch. Never do this for -ir / -re bases —
  // their "regular" patterns are often wrong (e.g. "s'endormir" is NOT
  // -issons like a regular -ir verb), so those still need Gemini.
  if (!SPECS[base]) {
    if (!info.m || !base.endsWith("er")) return null;
    return buildFromSpec(inf, {
      ...info.conjugation,
      m: info.m,
      ex: info.ex || [`Je pratique le verbe « ${inf} ».`, `Meaning: ${info.m}.`],
      tipPrep: info.tipPrep,
      tipExtra: info.tipExtra
    });
  }
  const baseSpec = SPECS[base];
  const spec = {
    ...baseSpec,
    ...info,
    m: info.m || baseSpec.m,
    ex: info.ex || baseSpec.ex,
    ex2: info.ex2 || baseSpec.ex2,
    // Base-verb tips are about the non-reflexive verb (e.g. "faire du sport",
    // "rendre visite à qqn", dual-aux notes for passer/sortir). Drop them so
    // buildFromSpec falls back to the reflexive defaults (être + pronoun note),
    // unless this reflexive form has its own preposition tip.
    tipPrep: info.tipPrep,
    tipAux: info.tipAux,
    tipExtra: info.tipExtra,
    tipHomo: baseSpec.tipHomo
  };
  return buildFromSpec(inf, spec);
}

export function lookupOfflineVerb(rawInput) {
  const cleaned = rawInput
    .toLowerCase()
    .trim()
    .replace(/[.,!?«»"“”()]/g, "")
    .replace(/’/g, "'")
    .replace(/\s+/g, " ");

  if (!cleaned) return { ok: false, reason: "Please type a French verb first." };

  // 1. Direct infinitive match
  if (OFFLINE_DICTIONARY[cleaned]) {
    return {
      ok: true,
      verb: structuredClone(OFFLINE_DICTIONARY[cleaned]),
      detectedFrom: null
    };
  }

  // Expand combined subject labels used by the display dictionary.
  const indexedInput = cleaned.replace(/^(il|elle|on) /, "il/elle ")
    .replace(/^(ils|elles) /, "ils/elles ");
  if (CONJUGATED_INDEX[indexedInput]) {
    return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[CONJUGATED_INDEX[indexedInput]]), detectedFrom: rawInput.trim() };
  }

  // 2. Direct conjugated phrase match
  if (CONJUGATED_INDEX[cleaned]) {
    const inf = CONJUGATED_INDEX[cleaned];
    return {
      ok: true,
      verb: structuredClone(OFFLINE_DICTIONARY[inf]),
      detectedFrom: rawInput.trim()
    };
  }

  // 2b. Unaccented match (e.g. typing "etre" matches "être", "detester" matches "détester")
  const unaccented = stripAccents(cleaned);
  if (UNACCENTED_INDEX[unaccented]) {
    const inf = UNACCENTED_INDEX[unaccented];
    return {
      ok: true,
      verb: structuredClone(OFFLINE_DICTIONARY[inf]),
      detectedFrom: inf !== rawInput.trim() ? rawInput.trim() : null
    };
  }

  // A few well-established pronominal-only verbs can be entered without se/s'.
  const onlyReflexive = [...ALWAYS_REFLEXIVE_VERBS].find(inf =>
    stripAccents(inf) === unaccented || stripAccents(verbFamilyKey(inf)) === unaccented
  );
  if (onlyReflexive) {
    const entry = OFFLINE_DICTIONARY[onlyReflexive] || buildReflexiveFromBase(onlyReflexive);
    if (entry) return { ok: true, verb: structuredClone(entry), detectedFrom: rawInput.trim() };
  }

  // 2c. Reflexive infinitive ("se passer", "se rendre", "s'entendre").
  // These are usually NOT in the offline pack, so the scan below would find
  // the bare base verb ("passer", "rendre") and silently drop the "se" —
  // returning a non-reflexive card with avoir and no pronouns. Build the
  // reflexive entry instead; if the base isn't offline either, do NOT fall
  // through to it — let the AI fallback handle it (or say so honestly).
  if (cleaned.startsWith("se ") || cleaned.startsWith("s'")) {
    const infinitive = Object.keys(REFLEXIVE_INFO).find(inf => stripAccents(inf) === unaccented) ||
      Object.keys(AUDITED_REFLEXIVES).find(inf => unaccented.startsWith(`${stripAccents(inf)} `)) || cleaned;
    const built = buildReflexiveFromBase(infinitive);
    if (built) {
      return { ok: true, verb: built, detectedFrom: null };
    }
    return {
      ok: false,
      needsAI: true,
      reason: `“${rawInput.trim()}” isn't in the offline starter pack yet — connect Gemini or Groq in Settings to look it up.`
    };
  }

  // 2d. Reflexive conjugated phrase ("je me rends", "tu te sens",
  // "il s'est passé", "je me suis rendu"). Resolve the bare verb form,
  // then build the reflexive entry from it.
  const reflMatch = cleaned.match(/^(je|tu|il|elle|on|nous|vous|ils|elles)\s+(me|te|se|nous|vous|m'|t'|s')\s*(.*)$/);
  const reflexivePronounsBySubject = {
    je: ["me", "m'"], tu: ["te", "t'"], il: ["se", "s'"], elle: ["se", "s'"],
    on: ["se", "s'"], nous: ["nous"], vous: ["vous"], ils: ["se", "s'"], elles: ["se", "s'"]
  };
  if (reflMatch && reflexivePronounsBySubject[reflMatch[1]].includes(reflMatch[2])) {
    const restWords = reflMatch[3].trim().split(" ").filter(Boolean);
    const AUX_FORMS = new Set(["suis", "es", "est", "sommes", "êtes", "sont"]);
    let verbToken = restWords[0] || "";
    if (AUX_FORMS.has(verbToken) && restWords[1]) verbToken = restWords[1];
    let baseInf = null;
    if (verbToken && OFFLINE_DICTIONARY[verbToken]) baseInf = verbToken;
    else if (verbToken && CONJUGATED_INDEX[verbToken]) baseInf = CONJUGATED_INDEX[verbToken];
    else if (verbToken && UNACCENTED_INDEX[stripAccents(verbToken)]) baseInf = UNACCENTED_INDEX[stripAccents(verbToken)];
    if (baseInf) {
      const reflInf = VOWEL_RE.test(baseInf) ? `s'${baseInf}` : `se ${baseInf}`;
      if (OFFLINE_DICTIONARY[reflInf]) {
        return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[reflInf]), detectedFrom: rawInput.trim() };
      }
      const built = buildReflexiveFromBase(reflInf);
      if (built) {
        return { ok: true, verb: built, detectedFrom: rawInput.trim() };
      }
    }
    // Preserve an explicit reflexive construction for the AI lookup.
    return { ok: false, needsAI: true, reason: `Connect Gemini or Groq to look up “${rawInput.trim()}” as a reflexive verb.` };
  }

  // 3. Scan 3-word, 2-word, and 1-word tokens inside a Duolingo phrase (e.g. "nous avons pris le train")
  const words = cleaned.split(" ");
  const STOP_AUX = new Set(["ai", "as", "a", "avons", "avez", "ont", "suis", "es", "est", "sommes", "êtes", "sont"]);

  for (let i = 0; i < words.length - 2; i++) {
    const triple = `${words[i]} ${words[i + 1]} ${words[i + 2]}`;
    if (CONJUGATED_INDEX[triple]) {
      const inf = CONJUGATED_INDEX[triple];
      return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: rawInput.trim() };
    }
    const unaccTriple = stripAccents(triple);
    if (UNACCENTED_INDEX[unaccTriple]) {
      const inf = UNACCENTED_INDEX[unaccTriple];
      return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: rawInput.trim() };
    }
  }

  for (let i = 0; i < words.length - 1; i++) {
    const pair = `${words[i]} ${words[i + 1]}`;
    if (OFFLINE_DICTIONARY[pair]) {
      return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[pair]), detectedFrom: pair !== cleaned ? rawInput.trim() : null };
    }
    if (CONJUGATED_INDEX[pair]) {
      const inf = CONJUGATED_INDEX[pair];
      return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: rawInput.trim() };
    }
    const unaccPair = stripAccents(pair);
    if (UNACCENTED_INDEX[unaccPair]) {
      const inf = UNACCENTED_INDEX[unaccPair];
      return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: rawInput.trim() };
    }
  }

  for (const w of words) {
    const stripped = w.replace(/^(j'|m'|t'|s'|n'|l'|qu')/, "").replace(/^(j|m|t|s|n|l|qu)\s+/, "");
    for (const candidate of [w, stripped]) {
      if (!candidate || (words.length > 1 && STOP_AUX.has(candidate))) continue;
      if (OFFLINE_DICTIONARY[candidate]) {
        return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[candidate]), detectedFrom: words.length > 1 ? rawInput.trim() : null };
      }
      if (CONJUGATED_INDEX[candidate]) {
        const inf = CONJUGATED_INDEX[candidate];
        return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: rawInput.trim() };
      }
      const unaccCand = stripAccents(candidate);
      if (UNACCENTED_INDEX[unaccCand]) {
        const inf = UNACCENTED_INDEX[unaccCand];
        return { ok: true, verb: structuredClone(OFFLINE_DICTIONARY[inf]), detectedFrom: words.length > 1 ? rawInput.trim() : null };
      }
    }
  }

  // Strictly reject unknown / fake words offline rather than fabricating conjugations!
  const looksVerbish = /^[a-zàâäéèêëîïôöùûüçœ' -]+$/.test(cleaned) && /(er|ir|re|oir)$/.test(cleaned);
  return {
    ok: false,
    needsAI: looksVerbish,
    reason: looksVerbish
      ? `“${rawInput.trim()}” isn't in the offline dictionary. Connect Gemini or Groq in Settings to look it up.`
      : `“${rawInput.trim()}” wasn't recognized offline. Connect Gemini or Groq in Settings to check this form.`
  };
}

export function extractOfflineVerbsFromText(text) {
  const found = [];
  const seen = new Set();

  const addIfKnown = (inf) => {
    if (OFFLINE_DICTIONARY[inf] && !seen.has(inf)) {
      seen.add(inf);
      found.push(structuredClone(OFFLINE_DICTIONARY[inf]));
      return true;
    }
    return false;
  };

  const lines = String(text || "").split(/[\n\r]+/);
  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;
    // Skip boilerplate metadata lines from exported Carnet de Verbes .docx files
    if (/^(Total saved verbs:|Grammar Tips:|Examples:|My Note:|Présent\s*\||Futur Simple\s*\||.*\|\s*Auxiliary:\s*(avoir|être))/i.test(line)) {
      continue;
    }

    // Explicit verb headings are accepted only when the dictionary knows them.
    const explicitMatch = line.match(/^(?:\d+[.)]\s*)?([A-Za-zÀ-ÿ'’ -]{3,28}?)\s*\((to\s+[^)]+)\)/i);
    if (explicitMatch) {
      const candidateInf = explicitMatch[1].trim().toLowerCase().replace(/’/g, "'");
      addIfKnown(candidateInf);
      continue; // Unknown verbs require a verified dictionary or AI lookup; never guess a class.
    }

    const segments = line.split(/[,:;•|—–=()/\[\]\t]+/);
    for (const seg of segments) {
      const cleaned = seg
        .trim()
        .toLowerCase()
        .replace(/’/g, "'")
        .replace(/^\d+[.)]\s*/, "")
        .replace(/^[-*•]+\s*/, "")
        .replace(/[.,!?«»"“”]/g, "")
        .replace(/\s+/g, " ")
        .trim();

      if (!cleaned || cleaned.length > 40) continue;

      // 1. Direct segment match (e.g. "prendre" or "se lever" or "s'appeler")
      if (addIfKnown(cleaned)) continue;

      // 1b. Reflexive twin not in the pack (e.g. "se passer", "se rendre"):
      // build it from the base verb instead of dropping the "se".
      if ((cleaned.startsWith("se ") || cleaned.startsWith("s'")) && !seen.has(cleaned)) {
        const built = buildReflexiveFromBase(cleaned);
        if (built) {
          seen.add(cleaned);
          found.push(built);
          continue;
        }
      }

      const words = cleaned.split(" ");
      // 2. Reflexive 2-word prefix (e.g. "se lever to get up")
      if (words.length >= 2) {
        const firstTwo = `${words[0]} ${words[1]}`;
        if (addIfKnown(firstTwo)) continue;
        if ((firstTwo.startsWith("se ") || firstTwo.startsWith("s'")) && !seen.has(firstTwo)) {
          const built = buildReflexiveFromBase(firstTwo);
          if (built) {
            seen.add(firstTwo);
            found.push(built);
            continue;
          }
        }
      }

      // 3. First word match (e.g. "prendre to take" or "s'appeler")
      if (addIfKnown(words[0])) continue;
    }
  }
  return found;
}

// ==========================================================================
// Grammatical Guardrails & Reflexive / Chameleon Counterpart Detection
// ==========================================================================

export const PURE_ETRE_VERBS = new Set([
  "aller", "venir", "devenir", "revenir", "parvenir", "intervenir", "survenir",
  "arriver", "partir", "repartir", "entrer", "naître", "mourir", "décéder",
  "tomber", "retomber", "rester"
]);

export const DUAL_AUX_VERBS = new Set([
  "passer", "monter", "descendre", "sortir", "rentrer", "retourner"
]);

export const IMPERSONAL_VERBS = new Set([
  "falloir", "pleuvoir", "neiger", "grêler", "geler", "venter", "tonner",
  "s'agir", "y avoir"
]);

const ALWAYS_REFLEXIVE_VERBS = new Set(["se souvenir", "se méfier", "s'enfuir", "s'agir"]);

function canonicalInfinitive(infinitive) {
  return String(infinitive || "").normalize("NFC").toLowerCase().replace(/’/g, "'").trim().replace(/\s+/g, " ");
}

export function verbFamilyKey(infinitive) {
  return canonicalInfinitive(infinitive).replace(/^(?:se |s')/, "");
}

export function isReflexiveOnly(infinitive) {
  return ALWAYS_REFLEXIVE_VERBS.has(canonicalInfinitive(infinitive));
}

export function areVerbCounterparts(first, second) {
  if (!first || !second) return false;
  const a = canonicalInfinitive(first);
  const b = canonicalInfinitive(second);
  const base = verbFamilyKey(a);
  return Boolean(base && a !== b && base === verbFamilyKey(b) && (a === base || b === base) &&
    !isReflexiveOnly(a) && !isReflexiveOnly(b));
}

const REFLEXIVE_TWINS = {
  ...Object.fromEntries(Object.keys(AUDITED_REFLEXIVES).map(form => [verbFamilyKey(form), form])),
  "découvrir": "se découvrir",
  "écrire": "s'écrire",
  "réveiller": "se réveiller",
  "coucher": "se coucher",
  "habiller": "s'habiller",
  "laver": "se laver",
  "brosser": "se brosser",
  "préparer": "se préparer",
  "promener": "se promener",
  "lever": "se lever",
  "appeler": "s'appeler",
  "reposer": "se reposer",
  "dépêcher": "se dépêcher",
  "tromper": "se tromper",
  "rappeler": "se rappeler",
  "passer": "se passer",
  "demander": "se demander",
  "trouver": "se trouver",
  "entendre": "s'entendre",
  "ennuyer": "s'ennuyer",
  "arrêter": "s'arrêter",
  "sentir": "se sentir",
  "asseoir": "s'asseoir",
  "baigner": "se baigner",
  "blesser": "se blesser",
  "calmer": "se calmer",
  "changer": "se changer",
  "coiffer": "se coiffer",
  "conduire": "se conduire",
  "connecter": "se connecter",
  "déplacer": "se déplacer",
  "détendre": "se détendre",
  "endormir": "s'endormir",
  "énerver": "s'énerver",
  "excuser": "s'excuser",
  "fâcher": "se fâcher",
  "faire": "se faire",
  "inquiéter": "s'inquiéter",
  "installer": "s'installer",
  "marier": "se marier",
  "maquiller": "se maquiller",
  "mettre": "se mettre",
  "déranger": "se déranger",
  "prêter": "se prêter",
  "disputer": "se disputer",
  "occuper": "s'occuper",
  "perdre": "se perdre",
  "plaindre": "se plaindre",
  "rendre": "se rendre",
  "retrouver": "se retrouver",
  "servir": "se servir",
  "voir": "se voir"
};

export function getReflexiveCounterpart(infinitive) {
  const inf = canonicalInfinitive(infinitive);
  if (!inf) return null;

  // If currently reflexive -> suggest non-reflexive base (unless always-reflexive)
  if (inf.startsWith("se ") || inf.startsWith("s'")) {
    if (ALWAYS_REFLEXIVE_VERBS.has(inf)) return null;
    const base = inf.startsWith("se ") ? inf.slice(3).trim() : inf.slice(2).trim();
    if (!base || IMPERSONAL_VERBS.has(inf)) return null;
    // Only offer a twin we actually know: a listed twin, or a base verb already
    // in the offline pack. Otherwise an AI-added verb like "se téléphoner"
    // would offer a twin we have never verified, and the switch would either
    // invent it via Gemini or fail offline. To add a new twin, add it to
    // REFLEXIVE_TWINS above.
    if (!Object.hasOwn(REFLEXIVE_TWINS, base) && !OFFLINE_DICTIONARY[base]) return null;
    return base;
  }

  // If non-reflexive -> return known reflexive twin if one exists
  if (Object.hasOwn(REFLEXIVE_TWINS, inf)) {
    return REFLEXIVE_TWINS[inf];
  }
  return null;
}

const GROUP_LABEL_MAP = {
  "Regular -er (1st group)": "1st group · Regular -er",
  "Reflexive -er (1st group)": "1st group · Reflexive -er",
  "Regular -ir (2nd group)": "2nd group · Regular -ir",
  "Regular -re (3rd group)": "3rd group · Regular -re"
};

export function normalizeVerbEntry(rawVerb) {
  if (!rawVerb || typeof rawVerb !== "object") return rawVerb;
  const v = { ...rawVerb };

  let inf = canonicalInfinitive(v.infinitive);
  const startsWithRefl = inf.startsWith("se ") || inf.startsWith("s'");

  // 1. Reflexive guardrail: any verb starting with se/s' (or flagged isReflexive) MUST be reflexive + aux. être
  v.isReflexive = Boolean(v.isReflexive || startsWithRefl);
  if (v.isReflexive && !startsWithRefl && inf) {
    inf = VOWEL_RE.test(inf) ? `s'${inf}` : `se ${inf}`;
  }
  v.infinitive = inf;

  // 2. Impersonal guardrail: known impersonals OR 5-dash conjugation pattern (only il form filled)
  const pres = Array.isArray(v.tenses?.present) ? v.tenses.present : null;
  const hasOnlyIlForm = Boolean(
    pres &&
    pres.length === 6 &&
    [0, 1, 3, 4, 5].every((idx) => !pres[idx] || String(pres[idx]).trim().startsWith("—")) &&
    pres[2] && !String(pres[2]).trim().startsWith("—")
  );
  v.isImpersonal = Boolean(v.isImpersonal || IMPERSONAL_VERBS.has(inf) || hasOnlyIlForm);

  // 3. Auxiliary guardrail:
  //    - All reflexive verbs strictly take "être"
  //    - Pure Vandertramp verbs strictly take "être"
  //    - Otherwise normalize to "être" or "avoir"
  if (v.isReflexive || PURE_ETRE_VERBS.has(inf)) {
    v.auxiliary = "être";
  } else {
    const auxLower = String(v.auxiliary || "").toLowerCase().trim();
    v.auxiliary = auxLower === "être" || auxLower === "etre" ? "être" : "avoir";
  }

  // 4. Dual-auxiliary ("chameleon") guardrail: ensure learner is warned if verb can take both être and avoir
  if (!v.isReflexive && DUAL_AUX_VERBS.has(inf)) {
    v.isDualAux = true;
    const note = String(v.duolingoTips?.auxiliaryNote || "");
    if (!note.toLowerCase().includes("avoir") || !note.toLowerCase().includes("être")) {
      v.duolingoTips = {
        ...v.duolingoTips,
        auxiliaryNote: note
          ? `${note} (Note: uses être for movement, avoir with a direct object.)`
          : "Dual-auxiliary verb: uses être for movement/intransitive use, and avoir when followed by a direct object."
      };
    }
  }

  // 5. Irregular boolean & uniform group badge formatting
  v.isIrregular = Boolean(v.isIrregular);
  if (v.group && GROUP_LABEL_MAP[v.group]) {
    v.group = GROUP_LABEL_MAP[v.group];
  }

  return v;
}

