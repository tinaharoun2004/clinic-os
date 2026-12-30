/* Clinic OS v2.3 Offline IndexedDB Egyptian Drug Market Engine (27,617 Products, 14 Families, Sub-Group & Active Links) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Search = ClinicOS.Search;

  const DB_NAME = "clinic_os_market_v2";
  const DB_VERSION = 1;
  const STORE_NAME = "kv";
  const PAYLOAD_KEY = "eg_market_payload";

  const FAMILY_CATALOG = [
    { id: "analgesics", icon: "💊", en: "Analgesics & Anti-Inflammatory", ar: "المسكنات ومضادات الالتهاب والحرارة", desc: "Paracetamol, NSAIDs, COX-2, Antispasmodics, Muscle Relaxants, Anti-Gout", clinical: true },
    { id: "antibiotics", icon: "🦠", en: "Antibiotics & Anti-Infectives", ar: "المضادات الحيوية ومضادات العدوى", desc: "Broad-Spectrum, Strong ER, Antifungals, Antiparasitics, Topical", clinical: true },
    { id: "cardio", icon: "❤️", en: "Heart, BP & Heme", ar: "القلب والضغط والسيولة والدهون", desc: "Hypertension, Combinations, Angina, Heart Failure, Arrhythmia, Anticoagulants", clinical: true },
    { id: "gi", icon: "🍽️", en: "GIT & Hepatic", ar: "الجهاز الهضمي والكبد", desc: "PPIs, Antacids, Peptic Ulcer, Antiemetics, Prokinetics, Diarrhea, Constipation, IBD", clinical: true },
    { id: "respiratory", icon: "🫁", en: "Respiratory, Cold & Allergy", ar: "الصدر والحساسية والبرد", desc: "Asthma Inhalers, Nebulizers, Bronchodilators, Cough, Antihistamines", clinical: true },
    { id: "cns", icon: "🧠", en: "CNS, Neuro & Psychiatry", ar: "المخ والأعصاب والدوخة والنفسية", desc: "Vertigo, Antiepileptics, Migraine, Sleep, Antidepressants, Psych", clinical: true },
    { id: "urology", icon: "🫘", en: "Urology, Prostate & OB/GYN", ar: "المسالك والحصوات والبروستاتا والنساء", desc: "UTI, Stones, Urine Alkalinizers, Prostate/ED, OB/GYN", clinical: true },
    { id: "endocrine", icon: "🩸", en: "Endocrine, Diabetes & Steroids", ar: "السكر والغدد والكورتيزون", desc: "Metformin, SGLT2i, DPP4i, Insulin, Thyroid, Systemic Steroids, Obesity", clinical: true },
    { id: "ophthalmology_ent", icon: "👁️", en: "Eye & ENT", ar: "العيون والأنف والأذن والحنجرة", desc: "Glaucoma, Eye Drops, Conjunctivitis, Rhinitis, Nasal Sprays, Throat", clinical: true },
    { id: "dermatology", icon: "🧴", en: "Dermatology & Creams", ar: "الجلدية والكريمات والمراهم", desc: "Acne, Burns, Eczema, Diaper Rash, Topical Steroids & Antifungals", clinical: true },
    { id: "iv_fluids", icon: "💧", en: "IV Fluids & Electrolytes", ar: "المحاليل الوريدية والأملاح", desc: "Normal Saline, Ringer, Dextrose, Albumin, Electrolytes", clinical: true },
    { id: "oncology", icon: "🧬", en: "Oncology & Immunology", ar: "الأورام والمناعة واللقاحات", desc: "Chemotherapy, Immunosuppressants, Biologics, Vaccines", clinical: true },
    { id: "vitamins", icon: "🌿", en: "Vitamins & Supplements", ar: "الفيتامينات والمكملات الغذائية", desc: "Multivitamins, Iron, Calcium, Vitamin D3, B12, Zinc, Tonics", clinical: false },
    { id: "cosmetics", icon: "✨", en: "Cosmetics & Personal Care", ar: "التجميل والعناية الشخصية", desc: "Sunblock, Hair/Skin Care, Shampoos, Baby Milk Formulas", clinical: false }
  ];

  const FORM_MATCHERS = {
    tablet: /tablet|capsule/i,
    syrup: /syrup|oral\s*solution/i,
    sachet: /sachet|effervescent|فوار|اكياس|أكياس/i,
    injection: /^injection$/i,
    iv_fluid: /iv\s*solution|infusion/i,
    inhaler: /nebulizer|inhaler|spray/i,
    topical: /topical/i,
    suppository: /suppository|enema/i,
    drops: /drops/i
  };

  // Precision Sub-Group -> Egyptian 27k Market Matcher Rules (tested against all 27,617 records)
  const SUBGROUP_MATCHERS = [
    // GIT & Hepatic
    [/constipation/i, /laxative|constipat|bisacodyl|lactulose|senna|sennoside|glycerin|lubiprostone|picosulfate|macrogol|polyethylene glycol|docusate|psyllium|ispaghula|bran/i],
    [/p-cab|potassium-competitive/i, /potassium-competitive|vonoprazan|vonaspire|vonseca|vonacidan|vonopep/i],
    [/antacids|gerd/i, /antacid|proton pump|potassium-competitive|gerd|reflux|omeprazole|esomeprazole|pantoprazole|lansoprazole|rabeprazole|dexlansoprazole|vonoprazan|famotidine|alginate|magaldrate|simethicone/i],
    [/peptic ulcer/i, /proton pump|peptic ulcer|potassium-competitive|sucralfate|bismuth|misoprostol|omeprazole|esomeprazole|pantoprazole|lansoprazole|vonoprazan|famotidine/i],
    [/diarrh/i, /antidiarrheal|diarrh|loperamide|nifuroxazide|racecadotril|diosmectite|smecta|rehydration|saccharomyces|lactobacillus|streptoquin|antinal|kaolin/i],
    [/anti-?emetic/i, /antiemetic|anti-emetic|ondansetron|granisetron|metoclopramide|domperidone|meclizine|dimenhydrinate/i],
    [/prokinetic/i, /motility|prokinetic|5ht4|itopride|mosapride|domperidone|metoclopramide|prucalopride|trimebutine/i],
    [/gi motility|anti-?spasmodic/i, /irritable bowel|antispasmodic|spasmo|trimebutine|mebeverine|hyoscine|tiemonium|pinaverium|otilonium|alverine|drotaverine|pipenzolate|coloverin|spasmofree|visceralgine|buscopan/i],
    [/hepatic|hbv|hav/i, /jaundice|hepatitis|liver|hepatic|silymarin|ursodeoxycholic|entecavir|tenofovir|sofosbuvir|ornithine|ademetionine|lecithin/i],
    [/\bibd\b/i, /ulcerative colitis|crohn|ibd|mesalazine|mesalamine|sulfasalazine|budesonide|azathioprine/i],

    // Cardiology & Heme
    [/beta-?blocker/i, /selective b1|unselective|beta.?block|bisoprolol|nebivolol|atenolol|metoprolol|carvedilol|propranolol|labetalol|sotalol|esmolol/i],
    [/ccb \+ arb|arb \+ ccb/i, /angiotensin blocker with calcium|amlodipine\+valsartan|valsartan\+amlodipine|amlodipine\+olmesartan|amlodipine\+telmisartan|amlodipine\+irbesartan|amlodipine\+candesartan|exforge/i],
    [/calcium channel|\bccb\b/i, /calcium channel|amlodipine|nifedipine|felodipine|lercanidipine|diltiazem|verapamil|nimodipine/i],
    [/loop diuretic/i, /\bloop\b|furosemide|torsemide|bumetanide/i],
    [/\bmra\b|sparing diuretic/i, /aldosterone|spironolactone|eplerenone|potassium.?sparing|amiloride/i],
    [/anti-?hypertension/i, /antihypertensive|angiotensin|\bace\b|calcium channel|selective b1|alpha 1|thiazide|amlodipine|valsartan|losartan|candesartan|telmisartan|irbesartan|olmesartan|ramipril|perindopril|enalapril|captopril|bisoprolol|nebivolol|indapamide|hydrochlorothiazide|methyldopa/i],
    [/cholesterol|lipids|statin/i, /statin|lipid|cholesterol|atorvastatin|rosuvastatin|simvastatin|fluvastatin|pitavastatin|ezetimibe|fenofibrate|gemfibrozil/i],
    [/heme|anticoagulant/i, /anticoagulant|factor xa|adp receptor|antiplatelet|thrombolytic|hemostatic|erythropoiesis|warfarin|rivaroxaban|apixaban|dabigatran|enoxaparin|heparin|clopidogrel|ticagrelor|aspirin|tranexamic|etamsylate/i],
    [/heart failure/i, /\bloop\b|aldosterone|sacubitril|digoxin|ivabradine|furosemide|torsemide|bumetanide|spironolactone|eplerenone|carvedilol|bisoprolol|valsartan|ramipril/i],
    [/arrhythm/i, /arrhythm|amiodarone|flecainide|propafenone|digoxin|adenosine|verapamil|diltiazem|sotalol|lidocaine/i],
    [/anti-?angina/i, /anti-ischemic|nitrate|angina|nitroglycerin|glyceryl trinitrate|isosorbide|trimetazidine|ranolazine|ivabradine|nicorandil/i],
    [/vasopressor/i, /norepinephrine|noradrenaline|epinephrine|adrenaline|dopamine|dobutamine|phenylephrine|vasopressin/i],

    // Analgesics & Anti-Inflammatory
    [/non-nsaid|paracetamol|antipyretic/i, /antipyretic|paracetamol|acetaminophen|metamizole|dipyrone/i],
    [/pyrazolone/i, /metamizole|dipyrone|novalgin/i],
    [/nsaid|anti-?inflammatory|bones & joints/i, /nsaid|acetic acid|propionic acid|oxicam|cox-2|salicylates|anti-inflammatory|diclofenac|ibuprofen|ketoprofen|naproxen|ketorolac|meloxicam|piroxicam|tenoxicam|lornoxicam|celecoxib|etoricoxib|indomethacin|diacerein|glucosamine|chondroitin/i],
    [/anti-?gout/i, /antigout|gout|colchicine|allopurinol|febuxostat|benzbromarone/i],
    [/muscle relaxant/i, /muscle relaxant|tizanidine|baclofen|thiocolchicoside|orphenadrine|methocarbamol|chlorzoxazone|cyclobenzaprine|tolperisone|eperisone/i],
    [/general analgesics/i, /analgesic|opioid|tramadol|paracetamol|ibuprofen|diclofenac|ketoprofen|ketorolac|celecoxib|etoricoxib/i],

    // Respiratory, Cold & Allergy
    [/cough/i, /cough|mucolytic|antitussive|expectorant|ambroxol|bromhexine|acetylcysteine|carbocisteine|guaifenesin|dextromethorphan|butamirate|ivy|oxomemazine|pentoxyverine/i],
    [/bronchodilator|saba/i, /bronchodilator|salbutamol|albuterol|terbutaline|formoterol|salmeterol|ipratropium|tiotropium|theophylline|aminophylline/i],
    [/inhaled corticosteroid|\bics\b|asthma.*corticosteroid/i, /inhaled|budesonide|fluticasone|beclometasone|beclomethasone|mometasone|ciclesonide/i],
    [/asthma|nebulizer/i, /bronchodilator|leukotriene|inhaled|salbutamol|albuterol|formoterol|salmeterol|ipratropium|tiotropium|theophylline|montelukast|budesonide|fluticasone|beclometasone/i],
    [/allergy & cold/i, /antiallergy|anti-allergy|cold |decongestant|second-generation|third-generation|cetirizine|levocetirizine|loratadine|desloratadine|fexofenadine|bilastine|rupatadine|chlorpheniramine|pseudoephedrine|phenylephrine/i],

    // Antibiotics & Anti-Infectives
    [/macrolide/i, /macrolide|azithromycin|clarithromycin|erythromycin|roxithromycin|spiramycin/i],
    [/cephalosporin/i, /first-generation|second-generation|third-generation|fourth-generation|ceftriaxone|cefotaxime|cefixime|cefuroxime|cefdinir|cefpodoxime|cephalexin|cefalexin|cefadroxil|cefepime|ceftazidime|cefoperazone/i],
    [/nitroimidazole|parasitic/i, /nitroimidazole|anthelmintic|antiprotozoal|metronidazole|ornidazole|tinidazole|secnidazole|nitazoxanide|albendazole|mebendazole|flubendazole|praziquantel|ivermectin/i],
    [/anti-?fungal/i, /imidazole|triazole|allylamine|antifungal|fluconazole|itraconazole|ketoconazole|terbinafine|nystatin|clotrimazole|miconazole|voriconazole|amphotericin/i],
    [/broad spectrum/i, /penicillin|clavulan|amoxicillin|ampicillin|sultamicillin|quinolone|ciprofloxacin|levofloxacin|moxifloxacin|cephalosporin|first-generation|second-generation|third-generation|macrolide|azithromycin|doxycycline/i],
    [/strong/i, /carbapenem|meropenem|imipenem|vancomycin|linezolid|piperacillin|tazobactam|cefepime|ceftazidime|amikacin|colistin|tigecycline|teicoplanin/i],
    [/vaginal infection/i, /vaginal|clotrimazole|miconazole|terconazole|butoconazole|metronidazole|ornidazole|tinidazole|clindamycin/i],

    // Endocrine, Diabetes & Steroids
    [/dpp-?4|gliptin/i, /dpp-4|linagliptin|sitagliptin|vildagliptin|saxagliptin|alogliptin/i],
    [/diabetes/i, /sglt2|dpp-4|sulfonylurea|secretagogue|insulin|biguanide|glinide|glp-1|glitazone|anti-diabetic|metformin|glimepiride|gliclazide|glibenclamide|sitagliptin|vildagliptin|linagliptin|empagliflozin|dapagliflozin|pioglitazone|semaglutide|liraglutide/i],
    [/corticosteroid/i, /corticosteroid|prednisolone|prednisone|dexamethasone|methylprednisolone|hydrocortisone|betamethasone|triamcinolone/i],
    [/obesity|appetite/i, /weight|orlistat|liraglutide|semaglutide|chromium|cyproheptadine|garcinia|appetite/i],
    [/thyroid/i, /thyroid|levothyroxine|carbimazole|methimazole|propylthiouracil/i],

    // Urology & OB/GYN
    [/urinary alkalinizer|stones|uti & urinary/i, /alkalinizer|citrate|fosfomycin|nitrofurantoin|rowatinex|kellagon|proximol|urivin|epimag|cystone|pipemidic|phenazopyridine|cranberry/i],
    [/premature ejaculation/i, /delay action|premature ejaculation|dapoxetine|lidocaine/i],
    [/prostate & ed/i, /prostate|alpha blocker|5 alpha-reductase|delay action|premature ejaculation|tamsulosin|alfuzosin|silodosin|doxazosin|finasteride|dutasteride|sildenafil|tadalafil|vardenafil|dapoxetine|saw palmetto/i],
    [/ob\/gyn/i, /vaginal|uterine|oxytocin|misoprostol|progesterone|dydrogesterone|ergometrine|methylergometrine|clotrimazole|miconazole|terconazole|estradiol|norethisterone/i],

    // CNS, Neuro & Psychiatry
    [/anti-?epileptic/i, /anti-epileptic|gaba analog|carboxamide|triazine|sv2a|valpro|carbamazepine|oxcarbazepine|levetiracetam|lamotrigine|phenytoin|topiramate|pregabalin|gabapentin/i],
    [/migraine|headache|ergotamine/i, /migraine|ergotamine|amigraine|sumatriptan|zolmitriptan|eletriptan|rizatriptan|naratriptan|topiramate|flunarizine/i],
    [/anti-?depressant/i, /antidepressant|ssri|snri|escitalopram|sertraline|fluoxetine|paroxetine|citalopram|venlafaxine|duloxetine|amitriptyline|clomipramine|mirtazapine|bupropion|vortioxetine/i],
    [/mood stabilizer|antipsychotic/i, /antipsychotic|risperidone|olanzapine|quetiapine|aripiprazole|haloperidol|clozapine|amisulpride|lithium|valproate|lamotrigine/i],
    [/sleeping pill/i, /sleep|anxiolytic|hypnotic|benzodiazepine|zolpidem|eszopiclone|zopiclone|melatonin|alprazolam|bromazepam|clonazepam|diazepam|lorazepam/i],
    [/vertigo/i, /vertigo|betahistine|cinnarizine|dimenhydrinate|flunarizine|meclizine|vestibular|betaserc|verserc|stugeron/i],

    // Eye, ENT, Derm & Vitamins
    [/ophthalmology|eye/i, /ophthalmic|antiglaucoma|mydriatic|eye |artificial tears|timolol|latanoprost|dorzolamide|brimonidine|tobramycin|moxifloxacin|ofloxacin|olopatadine|fluorometholone/i],
    [/\bent\b|throat|nose/i, /sore throat|mouth spray|ear wax|otic|lozenges|nasal|xylometazoline|oxymetazoline|mometasone|fluticasone|benzydamine|chlorhexidine/i],
    [/dermatology|creams/i, /topical corticosteroid|anti-acne|healing topical|soothing|scar|psoriasis|scabicide|anti-lice|keratolytic|acne|emollient|dandruff|fusidic|mupirocin|clotrimazole|terbinafine|betamethasone|hydrocortisone|mometasone|adapalene|tretinoin/i],
    [/vitamin b12|neuropathy/i, /vitamin b|cobalamin|mecobalamin|methylcobalamin|cyanocobalamin|hydroxocobalamin|thioctic|alpha lipoic|milga|neuroton|neurobion|methycobal/i],
    [/vitamin b-?complex/i, /vitamin b|b-complex|thiamine|pyridoxine|cyanocobalamin|neuroton|becozyme|livabion|cyanoheptan|tri-b/i],
    [/vitamins & supplements/i, /multivitamin|vitamin|iron|calcium|zinc|omega|antioxidant|magnesium|folic|supplement/i]
  ];

  let memoryRecords = [];
  let memoryIndex = [];
  let activeToDrugId = {};
  let activeExactCounts = {};
  let activeTokenCounts = {};
  let familyCounts = {};
  let marketMeta = null;
  let initPromise = null;

  function norm(text) {
    if (Search && typeof Search.normalizeText === "function") {
      return Search.normalizeText(text);
    }
    return String(text || "").trim().toLowerCase();
  }

  function canonicalActive(text) {
    let s = norm(text);
    if (!s) return "";
    s = s.replace(/sulph/g, "sulf").replace(/oestr/g, "estr").replace(/haem/g, "hem").replace(/paed/g, "ped");
    return s.replace(/\s+/g, " ").trim();
  }

  function splitActiveIngredients(activeStr) {
    if (!activeStr) return [];
    const raw = String(activeStr).trim();
    if (!raw) return [];
    // Split on "+", " / ", or " and " (avoid splitting numbers/units like "500mg/5ml")
    const normalizedSep = raw
      .replace(/([a-zA-Z])\s*\/\s*([a-zA-Z])/g, "$1 + $2")
      .replace(/\s+\/\s+/g, " + ");
    const parts = normalizedSep
      .split(/\s*\+\s*/)
      .map((p) => p.replace(/\s+/g, " ").trim())
      .filter((p) => p.length >= 2);
    const seen = new Set();
    const unique = [];
    for (let i = 0; i < parts.length; i++) {
      const c = canonicalActive(parts[i]);
      if (c && !seen.has(c)) {
        seen.add(c);
        unique.push(parts[i]);
      }
    }
    return unique;
  }

  function openDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(DB_NAME, DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(STORE_NAME)) {
          db.createObjectStore(STORE_NAME);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Failed to open IndexedDB"));
    });
  }

  function idbGet(key) {
    return openDb().then((db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readonly");
        const req = tx.objectStore(STORE_NAME).get(key);
        req.onsuccess = () => resolve(req.result || null);
        req.onerror = () => reject(req.error);
      })
    );
  }

  function idbPut(key, val) {
    return openDb().then((db) =>
      new Promise((resolve, reject) => {
        const tx = db.transaction(STORE_NAME, "readwrite");
        tx.objectStore(STORE_NAME).put(val, key);
        tx.oncomplete = () => resolve(true);
        tx.onerror = () => reject(tx.error);
      })
    );
  }

  function findLinkedClinicalDrugId(activeStr) {
    if (!activeStr) return null;
    const raw = String(activeStr);
    const canon = canonicalActive(raw);
    if (activeToDrugId[canon]) return activeToDrugId[canon];

    if (raw.includes("+") || /[a-zA-Z]\/[a-zA-Z]/.test(raw)) {
      const parts = splitActiveIngredients(raw).map((p) => canonicalActive(p)).filter(Boolean).sort();
      const comboKey = parts.join(" + ");
      if (activeToDrugId[comboKey]) return activeToDrugId[comboKey];
      return null;
    }

    const parenMatch = raw.match(/\(([^)]+)\)/);
    if (parenMatch) {
      const inside = canonicalActive(parenMatch[1]);
      if (activeToDrugId[inside]) return activeToDrugId[inside];
    }
    const outside = canonicalActive(raw.replace(/\([^)]*\)/g, " "));
    if (activeToDrugId[outside]) return activeToDrugId[outside];

    const firstToken = outside.split(" ")[0];
    if (firstToken && activeToDrugId[firstToken]) {
      return activeToDrugId[firstToken];
    }
    return null;
  }

  function rowToRecord(row) {
    if (!Array.isArray(row)) return null;
    const active = String(row[3] || "").trim();
    return {
      id: row[0],
      name: String(row[1] || "").trim(),
      arabic: String(row[2] || "").trim(),
      active: active,
      form: String(row[4] || "Other").trim(),
      company: String(row[5] || "").trim(),
      price: String(row[6] || "").trim(),
      category: String(row[7] || "").trim(),
      family: String(row[8] || "other").trim() || "other",
      subclass: String(row[9] || "").trim(),
      linkedDrugId: findLinkedClinicalDrugId(active)
    };
  }

  function hydrateMemory(payload) {
    if (!payload || !Array.isArray(payload.records)) return false;
    marketMeta = payload.meta || {};
    activeToDrugId = payload.active_to_drug_id || {};
    memoryRecords = payload.records;

    const counts = {};
    const exactAct = {};
    const tokAct = {};
    const idxList = new Array(memoryRecords.length);

    for (let i = 0; i < memoryRecords.length; i++) {
      const r = memoryRecords[i];
      const nName = norm(r[1]);
      const nAr = norm(r[2]);
      const rawAct = String(r[3] || "");
      const nAct = canonicalActive(rawAct);
      const nComp = norm(r[5]);
      const nForm = norm(r[4]);
      const nCat = norm(r[7] || "");
      const fam = String(r[8] || "other").trim() || "other";
      const nSub = norm(r[9] || r[7] || "");
      counts[fam] = (counts[fam] || 0) + 1;

      if (nAct) {
        exactAct[nAct] = (exactAct[nAct] || 0) + 1;
        const actParts = splitActiveIngredients(rawAct);
        const seenPart = new Set();
        for (let p = 0; p < actParts.length; p++) {
          const cp = canonicalActive(actParts[p].replace(/\([^)]*\)/g, " "));
          if (cp && !seenPart.has(cp)) {
            seenPart.add(cp);
            tokAct[cp] = (tokAct[cp] || 0) + 1;
            const ft = cp.split(" ")[0];
            if (ft && ft.length >= 4 && !seenPart.has(ft)) {
              seenPart.add(ft);
              tokAct[ft] = (tokAct[ft] || 0) + 1;
            }
          }
        }
      }

      idxList[i] = {
        pos: i,
        id: String(r[0]),
        nName: nName,
        nAr: nAr,
        nAct: nAct,
        nForm: nForm,
        nCat: nCat,
        rawForm: String(r[4] || ""),
        rawName: String(r[1] || "") + " " + String(r[2] || ""),
        family: fam,
        nSub: nSub,
        subHay: String(r[9] || "") + " " + String(r[7] || "") + " " + rawAct + " " + String(r[1] || ""),
        blob: nName + " " + nAr + " " + nAct + " " + nComp + " " + nForm + " " + nSub + " " + nCat
      };
    }
    memoryIndex = idxList;
    familyCounts = counts;
    activeExactCounts = exactAct;
    activeTokenCounts = tokAct;

    if (Store && typeof Store.setMarketStatus === "function") {
      Store.setMarketStatus({
        ready: true,
        loading: false,
        count: memoryRecords.length,
        snapshotDate: marketMeta.snapshot_date || null,
        error: null
      });
    }
    return true;
  }

  async function fetchAndStoreMarket(expectedHash) {
    const res = await fetch("./data/eg_market.json", { cache: "no-store" });
    if (!res.ok) {
      throw new Error("Market catalog HTTP " + res.status);
    }
    const payload = await res.json();
    if (!payload || !Array.isArray(payload.records)) {
      throw new Error("Invalid eg_market.json structure");
    }
    payload._stored_hash = expectedHash || (payload.meta && payload.meta.snapshot_date) || String(payload.records.length);
    hydrateMemory(payload);
    try {
      await idbPut(PAYLOAD_KEY, payload);
    } catch (_) {
      /* Memory search still works even if IndexedDB is restricted */
    }
    return true;
  }

  async function init(expectedHash, forceRefresh) {
    if (initPromise && !forceRefresh) return initPromise;

    initPromise = (async () => {
      if (Store && typeof Store.setMarketStatus === "function") {
        Store.setMarketStatus({ loading: true, error: null });
      }

      let cached = null;
      if (!forceRefresh) {
        try {
          cached = await idbGet(PAYLOAD_KEY);
        } catch (_) {
          cached = null;
        }
      }

      if (cached && Array.isArray(cached.records) && cached.records.length > 0) {
        hydrateMemory(cached);
        const hasFamilies = cached.records[0] && cached.records[0].length >= 10;
        const hashMatches = (!expectedHash || cached._stored_hash === expectedHash) && hasFamilies;
        if (hashMatches || !global.navigator.onLine) {
          return true;
        }
        fetchAndStoreMarket(expectedHash).catch(() => null);
        return true;
      }

      try {
        await fetchAndStoreMarket(expectedHash);
        return true;
      } catch (err) {
        if (Store && typeof Store.setMarketStatus === "function") {
          Store.setMarketStatus({
            ready: memoryRecords.length > 0,
            loading: false,
            error: err && err.message ? err.message : "Market catalog unavailable"
          });
        }
        return false;
      }
    })();

    return initPromise;
  }

  function matchesFormBucket(idxEntry, formKey) {
    if (!formKey || formKey === "all") return true;
    const re = FORM_MATCHERS[formKey];
    if (!re) return idxEntry.nForm.includes(norm(formKey));
    if (formKey === "sachet") {
      return re.test(idxEntry.rawName);
    }
    return re.test(idxEntry.rawForm);
  }

  function getSubgroupMatcher(subgroupLabel) {
    const clean = String(subgroupLabel || "").trim();
    if (!clean || clean === "all") return null;
    for (let i = 0; i < SUBGROUP_MATCHERS.length; i++) {
      if (SUBGROUP_MATCHERS[i][0].test(clean)) {
        return SUBGROUP_MATCHERS[i][1];
      }
    }
    // Generic fallback: match meaningful tokens from subgroup label against subclass/category/active
    const stopWords = { the: 1, and: 1, for: 1, step: 1, treatment: 1, drugs: 1, general: 1, oral: 1, topical: 1, tablets: 1, syrup: 1 };
    const toks = norm(clean).split(" ").filter((t) => t.length >= 3 && !stopWords[t]);
    if (!toks.length) return null;
    return {
      test: function (hay) {
        const low = norm(hay);
        for (let t = 0; t < toks.length; t++) {
          if (low.includes(toks[t])) return true;
        }
        return false;
      }
    };
  }

  function search(query, options) {
    const opts = options || {};
    const limit = opts.limit || 25;
    const formFilter = opts.form && opts.form !== "all" ? opts.form : "";
    const familyFilter = opts.family && opts.family !== "all" ? opts.family : "";
    const subgroupMatcher = getSubgroupMatcher(opts.subgroup);
    const normQ = norm(query);
    if (!normQ || !memoryIndex.length) return [];

    const tokens = normQ.split(" ").filter(Boolean);
    if (!tokens.length) return [];

    const matches = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (familyFilter && idx.family !== familyFilter) continue;
      if (formFilter && !matchesFormBucket(idx, formFilter)) continue;
      if (subgroupMatcher && !subgroupMatcher.test(idx.subHay)) continue;

      let ok = true;
      for (let t = 0; t < tokens.length; t++) {
        if (!idx.blob.includes(tokens[t])) {
          ok = false;
          break;
        }
      }
      if (!ok) continue;

      let score = 10;
      if (idx.nName === normQ || idx.nAr === normQ || idx.nAct === normQ) score += 100;
      else if (idx.nName.startsWith(normQ) || idx.nAr.startsWith(normQ)) score += 65;
      else if (idx.nAct.startsWith(normQ)) score += 50;
      else if (idx.nName.includes(normQ) || idx.nAr.includes(normQ)) score += 35;

      matches.push({ pos: idx.pos, score: score });
    }

    matches.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return String(memoryRecords[a.pos][1]).localeCompare(String(memoryRecords[b.pos][1]));
    });

    const out = [];
    const cap = Math.min(limit, matches.length);
    for (let i = 0; i < cap; i++) {
      out.push(rowToRecord(memoryRecords[matches[i].pos]));
    }
    return out;
  }

  function browseByFamily(familyId, options) {
    const opts = options || {};
    const limit = opts.limit || 24;
    const formFilter = opts.form || "all";
    const comboOnly = opts.useCase === "combination";
    const subgroupMatcher = getSubgroupMatcher(opts.subgroup);
    const normQ = norm(opts.query || "");
    const tokens = normQ ? normQ.split(" ").filter(Boolean) : [];

    if (!memoryIndex.length) return { total: 0, items: [] };

    let total = 0;
    const items = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (familyId && familyId !== "all" && idx.family !== familyId) continue;
      if (formFilter !== "all" && !matchesFormBucket(idx, formFilter)) continue;
      if (comboOnly && !String(memoryRecords[idx.pos][3] || "").includes("+")) continue;
      if (subgroupMatcher && !subgroupMatcher.test(idx.subHay)) continue;

      if (tokens.length) {
        let ok = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!idx.blob.includes(tokens[t])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }

      total += 1;
      if (items.length < limit) {
        items.push(rowToRecord(memoryRecords[idx.pos]));
      }
    }
    return { total: total, items: items };
  }

  function getById(recordId) {
    const target = String(recordId);
    for (let i = 0; i < memoryIndex.length; i++) {
      if (memoryIndex[i].id === target) {
        return rowToRecord(memoryRecords[memoryIndex[i].pos]);
      }
    }
    return null;
  }

  function parsePriceNum(val) {
    const num = parseFloat(val);
    return Number.isFinite(num) && num > 0 ? num : 999999;
  }

  function findAlternatives(activeIngredient, excludeId, limit) {
    const target = canonicalActive(activeIngredient);
    if (!target || !memoryIndex.length) return [];
    const maxItems = limit || 30;
    const excludeStr = excludeId !== undefined && excludeId !== null ? String(excludeId) : "";

    const found = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      if (memoryIndex[i].nAct === target && memoryIndex[i].id !== excludeStr) {
        found.push(rowToRecord(memoryRecords[memoryIndex[i].pos]));
      }
    }
    found.sort((a, b) => {
      const pa = parsePriceNum(a.price);
      const pb = parsePriceNum(b.price);
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });
    return found.slice(0, maxItems);
  }

  // Fast O(1) active ingredient count (exact or single-ingredient token)
  function countByActiveIngredient(activeIngredient) {
    const target = canonicalActive(activeIngredient);
    if (!target) return 0;
    if (activeExactCounts[target]) return activeExactCounts[target];
    const clean = canonicalActive(String(activeIngredient || "").replace(/\([^)]*\)/g, " "));
    if (activeTokenCounts[clean]) return activeTokenCounts[clean];
    const firstTok = clean.split(" ")[0];
    if (firstTok && firstTok.length >= 4 && activeTokenCounts[firstTok]) {
      return activeTokenCounts[firstTok];
    }
    return 0;
  }

  // Find all Egyptian market products for an active ingredient (exact match first, then partial/salt match)
  function findByActiveIngredient(activeIngredient, options) {
    const opts = options || {};
    const limit = opts.limit || 40;
    const excludeStr = opts.excludeId !== undefined && opts.excludeId !== null ? String(opts.excludeId) : "";
    const exactOnly = Boolean(opts.exactOnly);
    const raw = String(activeIngredient || "").trim();
    const target = canonicalActive(raw);
    if (!target || !memoryIndex.length) return { total: 0, items: [], cheapestPrice: null };

    const stripped = canonicalActive(raw.replace(/\([^)]*\)/g, " "));
    const isComboQuery = raw.includes("+") || /[a-zA-Z]\/[a-zA-Z]/.test(raw);
    const comboParts = isComboQuery
      ? splitActiveIngredients(raw).map((p) => canonicalActive(p.replace(/\([^)]*\)/g, " ")).split(" ")[0]).filter((t) => t.length >= 3)
      : [];
    const firstTok = stripped.split(" ")[0];

    const found = [];
    for (let i = 0; i < memoryIndex.length; i++) {
      const idx = memoryIndex[i];
      if (!idx.nAct || idx.id === excludeStr) continue;

      let rank = 0;
      if (idx.nAct === target || idx.nAct === stripped) {
        rank = 3;
      } else if (!exactOnly) {
        if (isComboQuery && comboParts.length >= 2) {
          let allHit = true;
          for (let p = 0; p < comboParts.length; p++) {
            if (!idx.nAct.includes(comboParts[p])) {
              allHit = false;
              break;
            }
          }
          if (allHit) rank = 2;
        } else if (stripped.length >= 4 && idx.nAct.includes(stripped)) {
          rank = 2;
        } else if (firstTok && firstTok.length >= 5 && idx.nAct.includes(firstTok)) {
          rank = 1;
        }
      }

      if (rank > 0) {
        const rec = rowToRecord(memoryRecords[idx.pos]);
        rec._matchRank = rank;
        found.push(rec);
      }
    }

    found.sort((a, b) => {
      if (b._matchRank !== a._matchRank) return b._matchRank - a._matchRank;
      const pa = parsePriceNum(a.price);
      const pb = parsePriceNum(b.price);
      if (pa !== pb) return pa - pb;
      return a.name.localeCompare(b.name);
    });

    let cheapest = null;
    for (let i = 0; i < found.length; i++) {
      const p = parseFloat(found[i].price);
      if (Number.isFinite(p) && p > 0) {
        if (cheapest === null || p < cheapest) cheapest = p;
      }
    }

    const items = found.slice(0, limit).map((rec) => {
      delete rec._matchRank;
      return rec;
    });

    return {
      total: found.length,
      items: items,
      cheapestPrice: cheapest
    };
  }

  // Resolve clickable active ingredient metadata (supports both single actives and A + B combinations!)
  function resolveActiveIngredient(activeStr) {
    const raw = String(activeStr || "").trim();
    if (!raw) {
      return { raw: "", canonical: "", linkedDrugId: null, marketCount: 0, parts: [] };
    }
    const partsRaw = splitActiveIngredients(raw);
    const parts = partsRaw.map((partName) => ({
      name: partName,
      canonical: canonicalActive(partName),
      linkedDrugId: findLinkedClinicalDrugId(partName),
      marketCount: countByActiveIngredient(partName)
    }));

    return {
      raw: raw,
      canonical: canonicalActive(raw),
      linkedDrugId: findLinkedClinicalDrugId(raw),
      marketCount: countByActiveIngredient(raw),
      parts: parts
    };
  }

  function getFamilyCounts() {
    return familyCounts;
  }

  function getFamilyMeta(familyId) {
    return FAMILY_CATALOG.find((f) => f.id === familyId) || null;
  }

  function getMeta() {
    return marketMeta;
  }

  function isReady() {
    return memoryRecords.length > 0;
  }

  ClinicOS.MarketDB = {
    FAMILY_CATALOG: FAMILY_CATALOG,
    init: init,
    search: search,
    browseByFamily: browseByFamily,
    getById: getById,
    findAlternatives: findAlternatives,
    findByActiveIngredient: findByActiveIngredient,
    countByActiveIngredient: countByActiveIngredient,
    splitActiveIngredients: splitActiveIngredients,
    resolveActiveIngredient: resolveActiveIngredient,
    findLinkedClinicalDrugId: findLinkedClinicalDrugId,
    canonicalActive: canonicalActive,
    getFamilyCounts: getFamilyCounts,
    getFamilyMeta: getFamilyMeta,
    getMeta: getMeta,
    isReady: isReady
  };
})(window);
