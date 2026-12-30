/* Clinic OS v2.3 Triple Drug Imaging System (IndexedDB Camera + 327 Visual Atlas + Google Images) */
(function (global) {
  "use strict";

  const ClinicOS = (global.ClinicOS = global.ClinicOS || {});
  const Store = ClinicOS.Store;
  const Search = ClinicOS.Search;

  const IMG_DB_NAME = "clinic_os_drug_images_v1";
  const IMG_DB_VERSION = 1;
  const IMG_STORE = "photos";
  const ATLAS_LS_KEY = "clinic_os_visual_atlas_cache_v1";
  const MAX_CUSTOM_SIDE_PX = 800;

  // Strict Family -> Allowed Visual Atlas Sub-Groups (prevents multi-folder photos from leaking foreign subgroups like Anti-Gout/OB-GYN into GIT)
  const FAMILY_SUBGROUP_ALLOWLIST = {
    analgesics: new Set([
      "General Analgesics",
      "Antipyretics (Fever)",
      "General Anti-Inflammatory",
      "Anti-Gout",
      "Bones & Joints",
      "Muscle relaxant"
    ]),
    antibiotics: new Set([
      "Broad spectrum › Tablets",
      "Broad spectrum › Syrup / Pediatric",
      "Broad spectrum › IV / IM Injections",
      "Broad spectrum › Topical",
      "Strong",
      "Anti-Fungal › Tablets",
      "Anti-Fungal › Oral",
      "Anti-Fungal › IV / IM Injections",
      "Anti-Fungal › Topical",
      "Parasitic › Tablets",
      "Parasitic › Oral",
      "UTI & Urinary",
      "Vaginal infection"
    ]),
    cardio: new Set([
      "Anti-hypertension",
      "Anti-angina",
      "Heart Failure",
      "Arrhythmic drugs",
      "Heme & Anticoagulants",
      "Cholesterol / Lipids"
    ]),
    cns: new Set([
      "Anti-epileptic",
      "Vertigo & Vomiting",
      "Headache & Migraine",
      "Anti-depressant",
      "Mood Stabilizer / Antipsychotic",
      "Sleeping pill"
    ]),
    dermatology: new Set([
      "Dermatology / Creams",
      "Anti-Fungal › Topical",
      "Broad spectrum › Topical"
    ]),
    endocrine: new Set([
      "Diabetes (Oral/Insulin)",
      "Corticosteroid",
      "Obesity",
      "Obesity & Appetite › Appetite stimulant"
    ]),
    gi: new Set([
      "Antacids & GERD",
      "Peptic Ulcer Treatment",
      "Anti-emetic",
      "Prokinetic",
      "Anti-Spasmodic",
      "Diarrhea (Step 1→5)",
      "Constipation",
      "IBD",
      "Hepatic & HBV",
      "Hepatic › HAV Treatment"
    ]),
    ophthalmology_ent: new Set([
      "Ophthalmology (Eye)",
      "ENT (Throat & Nose)",
      "Allergy & Cold"
    ]),
    respiratory: new Set([
      "Allergy & Cold",
      "Cough",
      "Asthma",
      "Asthma › Bronchodilators",
      "Bronchodilators",
      "Asthma › Nebulizer Combinations",
      "Asthma › Corticosteroid"
    ]),
    urology: new Set([
      "UTI & Urinary",
      "Stones",
      "Prostate & ED",
      "Prostate & ED › Premature Ejaculation",
      "OB/GYN"
    ]),
    vitamins: new Set([
      "Vitamins & Supplements"
    ])
  };

  // Pure dosage-form labels already handled by the dedicated Form/Route filter row
  const REDUNDANT_FORM_SUBGROUPS = new Set([
    "Oral",
    "Tablets",
    "Cream",
    "Topical",
    "IV / IM Injections"
  ]);

  let atlasItems = [];
  let atlasMeta = null;
  let atlasById = {};
  let atlasPromise = null;
  const warmedUrls = new Set();

  function esc(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function norm(text) {
    if (Search && typeof Search.normalizeText === "function") {
      return Search.normalizeText(text);
    }
    return String(text || "").trim().toLowerCase();
  }

  // -------------------- LAYER 1: PERSONAL CAMERA / GALLERY (IndexedDB) --------------------
  function openImgDb() {
    return new Promise((resolve, reject) => {
      if (!global.indexedDB) {
        reject(new Error("IndexedDB unavailable"));
        return;
      }
      const req = global.indexedDB.open(IMG_DB_NAME, IMG_DB_VERSION);
      req.onupgradeneeded = (ev) => {
        const db = ev.target.result;
        if (!db.objectStoreNames.contains(IMG_STORE)) {
          db.createObjectStore(IMG_STORE);
        }
      };
      req.onsuccess = () => resolve(req.result);
      req.onerror = () => reject(req.error || new Error("Image DB error"));
    });
  }

  function getCustomImage(key) {
    if (!key) return Promise.resolve(null);
    return openImgDb()
      .then((db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IMG_STORE, "readonly");
          const req = tx.objectStore(IMG_STORE).get(String(key));
          req.onsuccess = () => resolve(req.result || null);
          req.onerror = () => reject(req.error);
        })
      )
      .catch(() => null);
  }

  function saveCustomImage(key, dataUrl) {
    if (!key || !dataUrl) return Promise.resolve(false);
    return openImgDb()
      .then((db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IMG_STORE, "readwrite");
          tx.objectStore(IMG_STORE).put(
            { dataUrl: dataUrl, saved_at: new Date().toISOString() },
            String(key)
          );
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        })
      );
  }

  function deleteCustomImage(key) {
    if (!key) return Promise.resolve(false);
    return openImgDb()
      .then((db) =>
        new Promise((resolve, reject) => {
          const tx = db.transaction(IMG_STORE, "readwrite");
          tx.objectStore(IMG_STORE).delete(String(key));
          tx.oncomplete = () => resolve(true);
          tx.onerror = () => reject(tx.error);
        })
      );
  }

  function compressFileToDataUrl(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error("No file selected"));
        return;
      }
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Failed to read image"));
      reader.onload = () => {
        const img = new global.Image();
        img.onerror = () => reject(new Error("Unsupported image format"));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (Math.max(w, h) > MAX_CUSTOM_SIDE_PX) {
            const scale = MAX_CUSTOM_SIDE_PX / Math.max(w, h);
            w = Math.max(1, Math.round(w * scale));
            h = Math.max(1, Math.round(h * scale));
          }
          const canvas = global.document.createElement("canvas");
          canvas.width = w;
          canvas.height = h;
          const ctx = canvas.getContext("2d");
          ctx.fillStyle = "#ffffff";
          ctx.fillRect(0, 0, w, h);
          ctx.drawImage(img, 0, 0, w, h);

          // Try WebP first; fallback to JPEG cleanly on Safari versions without WebP canvas encoder
          let dataUrl = "";
          try {
            dataUrl = canvas.toDataURL("image/webp", 0.78);
          } catch (_) {
            dataUrl = "";
          }
          if (!dataUrl || !dataUrl.startsWith("data:image/webp")) {
            dataUrl = canvas.toDataURL("image/jpeg", 0.78);
          }
          resolve(dataUrl);
        };
        img.src = String(reader.result);
      };
      reader.readAsDataURL(file);
    });
  }

  // -------------------- LAYER 2: OFFICIAL 327-IMAGE VISUAL ATLAS --------------------
  function hydrateAtlas(payload) {
    if (!payload || !Array.isArray(payload.items)) return false;
    atlasMeta = payload.meta || {};
    atlasItems = payload.items;
    atlasById = {};
    for (let i = 0; i < atlasItems.length; i++) {
      const it = atlasItems[i];
      it._normBlob = norm(
        [
          it.title,
          (it.alt_titles || []).join(" "),
          (it.subgroups || []).join(" "),
          (it.families || []).join(" "),
          (it.forms || []).join(" "),
          (it.use_cases || []).join(" ")
        ].join(" ")
      );
      atlasById[it.id] = it;
    }
    if (Store && typeof Store.setAtlasStatus === "function") {
      Store.setAtlasStatus({
        ready: true,
        loading: false,
        count: atlasItems.length,
        meta: atlasMeta,
        items: atlasItems
      });
    }
    return true;
  }

  async function loadAtlas(forceNetwork) {
    if (atlasPromise && !forceNetwork) return atlasPromise;

    atlasPromise = (async () => {
      if (!forceNetwork) {
        try {
          const cachedRaw = global.localStorage.getItem(ATLAS_LS_KEY);
          if (cachedRaw) {
            const parsed = JSON.parse(cachedRaw);
            hydrateAtlas(parsed);
          }
        } catch (_) {
          /* ignore */
        }
      }

      if (Store && typeof Store.setAtlasStatus === "function") {
        Store.setAtlasStatus({ loading: true });
      }

      try {
        const res = await fetch("./data/visual_atlas.json", forceNetwork ? { cache: "no-store" } : {});
        if (!res.ok) throw new Error("Atlas HTTP " + res.status);
        const data = await res.json();
        if (hydrateAtlas(data)) {
          try {
            global.localStorage.setItem(ATLAS_LS_KEY, JSON.stringify(data));
          } catch (_) {
            /* ignore quota */
          }
          return true;
        }
      } catch (_) {
        if (Store && typeof Store.setAtlasStatus === "function") {
          Store.setAtlasStatus({ loading: false });
        }
      }
      return atlasItems.length > 0;
    })();

    return atlasPromise;
  }

  function getAtlasItemById(id) {
    return atlasById[id] || null;
  }

  function getAtlasImageUrl(itemOrFile) {
    if (!itemOrFile) return "";
    const file = typeof itemOrFile === "string" ? itemOrFile : itemOrFile.file;
    if (!file) return "";
    if (file.startsWith("./") || file.startsWith("http") || file.startsWith("data:")) {
      return file;
    }
    return "./img/atlas/" + file;
  }

  function getAtlasCountByFamily(familyId) {
    if (!atlasItems.length) return 0;
    if (!familyId || familyId === "all") return atlasItems.length;
    let cnt = 0;
    for (let i = 0; i < atlasItems.length; i++) {
      if ((atlasItems[i].families || []).includes(familyId)) cnt += 1;
    }
    return cnt;
  }

  function getAtlasSubgroups(familyId) {
    const set = new Set();
    const allow = familyId && familyId !== "all" ? FAMILY_SUBGROUP_ALLOWLIST[familyId] : null;
    for (let i = 0; i < atlasItems.length; i++) {
      const it = atlasItems[i];
      if (familyId && familyId !== "all" && !(it.families || []).includes(familyId)) continue;
      (it.subgroups || []).forEach((s) => {
        if (REDUNDANT_FORM_SUBGROUPS.has(s)) return;
        if (allow && !allow.has(s)) return;
        set.add(s);
      });
    }
    return Array.from(set).sort();
  }

  function getAtlasItems(filters) {
    const f = filters || {};
    const fam = f.family && f.family !== "all" && f.family !== "atlas_all" ? f.family : "";
    const sub = f.subgroup && f.subgroup !== "all" ? f.subgroup : "";
    const form = f.form && f.form !== "all" ? f.form : "";
    const useCase = f.useCase && f.useCase !== "all" ? f.useCase : "";
    const potency = f.potency && f.potency !== "all" ? f.potency : "";
    const normQ = norm(f.query || "");
    const tokens = normQ ? normQ.split(" ").filter(Boolean) : [];

    const out = [];
    for (let i = 0; i < atlasItems.length; i++) {
      const it = atlasItems[i];
      if (fam && !(it.families || []).includes(fam)) continue;
      if (sub && !(it.subgroups || []).includes(sub)) continue;
      if (form && !(it.forms || []).includes(form)) continue;
      if (useCase && !(it.use_cases || []).includes(useCase)) continue;
      if (potency === "strong" && !(it.use_cases || []).includes("strong")) continue;
      if (potency === "emergency" && !(it.use_cases || []).includes("emergency")) continue;

      if (tokens.length) {
        let ok = true;
        for (let t = 0; t < tokens.length; t++) {
          if (!it._normBlob.includes(tokens[t])) {
            ok = false;
            break;
          }
        }
        if (!ok) continue;
      }
      out.push(it);
    }

    // Sort: numbered clinical steps (1., 2., 3.) first, then named items, then unnamed Box # photos
    out.sort((a, b) => {
      const aStep = a.step_order !== null && a.step_order !== undefined ? a.step_order : 999;
      const bStep = b.step_order !== null && b.step_order !== undefined ? b.step_order : 999;
      if (aStep !== bStep) return aStep - bStep;
      if (Boolean(a.unnamed) !== Boolean(b.unnamed)) return a.unnamed ? 1 : -1;
      return String(a.title).localeCompare(String(b.title));
    });

    return out;
  }

  // Gently pre-decode visible Visual Atlas WebP images to eliminate iPad Safari lazy-paint blank boxes
  function warmAtlasImages(items, maxCount) {
    if (!Array.isArray(items) || !items.length || typeof global.Image !== "function") return;
    const cap = Math.min(maxCount || 24, items.length);
    for (let i = 0; i < cap; i++) {
      const url = getAtlasImageUrl(items[i]);
      if (!url || warmedUrls.has(url)) continue;
      warmedUrls.add(url);
      try {
        const img = new global.Image();
        img.decoding = "async";
        img.src = url;
      } catch (_) {
        /* ignore */
      }
    }
  }

  async function precacheAllAtlasImages(onProgress) {
    if (!atlasItems.length) return { cached: 0, total: 0 };
    const total = atlasItems.length;
    let done = 0;
    const batchSize = 6;
    for (let i = 0; i < total; i += batchSize) {
      const slice = atlasItems.slice(i, i + batchSize);
      await Promise.allSettled(
        slice.map((it) => fetch(getAtlasImageUrl(it.file)).catch(() => null))
      );
      done += slice.length;
      if (typeof onProgress === "function") {
        onProgress(done, total);
      }
    }
    return { cached: done, total: total };
  }

  // -------------------- LAYER 3: GOOGLE IMAGES AUTO-SEARCH --------------------
  function buildGoogleImagesUrl(queryText) {
    const clean = String(queryText || "").trim();
    if (!clean) return "https://www.google.com/imghp";
    return "https://www.google.com/search?tbm=isch&q=" + encodeURIComponent(clean + " drug egypt");
  }

  // -------------------- UNIFIED DRAWER TRIPLE-IMAGE WIDGET --------------------
  function renderPhotoWidgetShell(photoKey, officialImgPath, googleQuery) {
    const gUrl = buildGoogleImagesUrl(googleQuery);
    return (
      '<div class="drug-photo-widget" id="drawerPhotoWidget" data-photo-key="' + esc(photoKey) + '" data-official-img="' + esc(officialImgPath || "") + '" data-google-query="' + esc(googleQuery || "") + '">' +
      '<div id="drawerPhotoPreviewSlot">' +
      (officialImgPath
        ? '<div class="drug-photo-preview-box"><img src="' + esc(getAtlasImageUrl(officialImgPath)) + '" alt="' + esc(googleQuery || "Drug box") + '" loading="eager" decoding="async"></div>' +
          '<div class="lookalike-warn" dir="rtl">⚠️ تأكد دائماً من قراءة التركيز والمادة الفعالة — شكل العلبة قد يتغير أو يتشابه بين التركيزات.</div>'
        : "") +
      "</div>" +
      '<div class="photo-actions-row">' +
      '<a class="btn-outline sm" href="' + esc(gUrl) + '" target="_blank" rel="noopener noreferrer" style="text-decoration:none;">🖼️ صور العلبة على Google</a>' +
      '<label class="btn-outline sm" style="cursor:pointer;">📷 صوّر / أضف صورة<input type="file" id="drawerPhotoInput" accept="image/*" style="display:none;"></label>' +
      '<button type="button" class="btn-outline sm hidden" id="btnDeleteCustomPhoto" style="color:var(--danger);border-color:var(--danger);">🗑️ حذف صورتي</button>' +
      "</div>" +
      "</div>"
    );
  }

  async function hydrateDrawerPhoto(photoKey, officialImgPath, googleQuery) {
    const slot = global.document.getElementById("drawerPhotoPreviewSlot");
    const delBtn = global.document.getElementById("btnDeleteCustomPhoto");
    if (!slot) return;

    const custom = await getCustomImage(photoKey);
    // Ensure drawer didn't switch to another drug while awaiting IndexedDB
    const widget = global.document.getElementById("drawerPhotoWidget");
    if (!widget || widget.getAttribute("data-photo-key") !== String(photoKey)) return;

    if (custom && custom.dataUrl) {
      slot.innerHTML =
        '<div class="drug-photo-preview-box"><img src="' + esc(custom.dataUrl) + '" alt="' + esc(googleQuery || "Personal clinic photo") + '" loading="eager" decoding="async"></div>' +
        '<div class="badge-row" style="margin-bottom:4px;"><span class="badge safe">📷 صورتك الشخصية (محفوظة أوفلاين)</span></div>' +
        '<div class="lookalike-warn" dir="rtl">⚠️ تأكد دائماً من قراءة التركيز والمادة الفعالة — شكل العلبة قد يتغير أو يتشابه بين التركيزات.</div>';
      if (delBtn) delBtn.classList.remove("hidden");
    } else if (officialImgPath) {
      slot.innerHTML =
        '<div class="drug-photo-preview-box"><img src="' + esc(getAtlasImageUrl(officialImgPath)) + '" alt="' + esc(googleQuery || "Drug box") + '" loading="eager" decoding="async"></div>' +
        '<div class="badge-row" style="margin-bottom:4px;"><span class="badge market">🖼️ صورة من الأطلس الأوفلاين</span></div>' +
        '<div class="lookalike-warn" dir="rtl">⚠️ تأكد دائماً من قراءة التركيز والمادة الفعالة — شكل العلبة قد يتغير أو يتشابه بين التركيزات.</div>';
      if (delBtn) delBtn.classList.add("hidden");
    } else {
      slot.innerHTML = "";
      if (delBtn) delBtn.classList.add("hidden");
    }
  }

  ClinicOS.DrugImages = {
    loadAtlas: loadAtlas,
    getAtlasItems: getAtlasItems,
    getAtlasItemById: getAtlasItemById,
    getAtlasImageUrl: getAtlasImageUrl,
    getAtlasCountByFamily: getAtlasCountByFamily,
    getAtlasSubgroups: getAtlasSubgroups,
    warmAtlasImages: warmAtlasImages,
    precacheAllAtlasImages: precacheAllAtlasImages,
    compressFileToDataUrl: compressFileToDataUrl,
    saveCustomImage: saveCustomImage,
    getCustomImage: getCustomImage,
    deleteCustomImage: deleteCustomImage,
    buildGoogleImagesUrl: buildGoogleImagesUrl,
    renderPhotoWidgetShell: renderPhotoWidgetShell,
    hydrateDrawerPhoto: hydrateDrawerPhoto
  };
})(window);
