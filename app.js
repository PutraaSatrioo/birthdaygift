/**
 * Interactive Galaxy Birthday & Christmas Gift Application Controller
 * - Loads config v3 (Fredericha Imanuella / Nuel & Putra, 21 photos)
 * - True 3D orbital photo carousel synced every frame to scene.getTreeRotationState()
 * - Lockstep horizontal drag spin on both canvas and orbiting photo tiles
 * - Photo Lightbox Carousel (1/21 .. 21/21, keyboard, swipe, close button)
 * - Editorial Letter modal + 4-step "Make your wish here" Camera & Keepsake flow
 * - Wired to window.GiftIntegrations (Google Drive + Supabase + local fallback)
 */
(function () {
  const STORAGE_KEY = "cosmic_birthday_gift_config_v4";
  const LEGACY_KEYS = [
    "cosmic_birthday_gift_config_v1",
    "cosmic_birthday_gift_config_v2",
    "cosmic_birthday_gift_config_v3"
  ];
  const LOCAL_WISHES_FALLBACK_KEY = "cosmic_birthday_wishes_v1";

  // Clear older config versions so refreshed config.js loads cleanly
  LEGACY_KEYS.forEach((key) => {
    try {
      localStorage.removeItem(key);
    } catch (_) {}
  });

  // DOM References — Core Scene & Hub
  const canvas = document.getElementById("cosmicCanvas");
  const photoOrbitLayer = document.getElementById("photoOrbitLayer");
  const introOverlay = document.getElementById("introOverlay");
  const introTopLabel = document.getElementById("introTopLabel");
  const introRecipientName = document.getElementById("introRecipientName");
  const introTagline = document.getElementById("introTagline");
  const tapGiftBtn = document.getElementById("tapGiftBtn");

  const hubHeader = document.getElementById("hubHeader");
  const hubTitle = document.getElementById("hubTitle");
  const hubSubtitle = document.getElementById("hubSubtitle");
  const envelopeRevealOverlay = document.getElementById("envelopeRevealOverlay");
  const envelopeRevealBtn = document.getElementById("envelopeRevealBtn");
  const hubBottomControls = document.getElementById("hubBottomControls");
  const bottomHint = document.getElementById("bottomHint");

  const audioToggleBtn = document.getElementById("audioToggleBtn");
  const iconSoundOn = document.getElementById("iconSoundOn");
  const iconSoundOff = document.getElementById("iconSoundOff");
  const replayBtn = document.getElementById("replayBtn");
  const customizeBtn = document.getElementById("customizeBtn");
  const openLetterBtn = document.getElementById("openLetterBtn");
  const openWishBtn = document.getElementById("openWishBtn");
  const openKeepsakeBtn = document.getElementById("openKeepsakeBtn");
  const keepsakeCountBadge = document.getElementById("keepsakeCountBadge");

  // Lightbox DOM
  const photoLightbox = document.getElementById("photoLightbox");
  const closeLightboxBtn = document.getElementById("closeLightboxBtn");
  const lightboxCard = document.getElementById("lightboxCard");
  const lightboxImg = document.getElementById("lightboxImg");
  const lightboxCounter = document.getElementById("lightboxCounter");
  const prevPhotoBtn = document.getElementById("prevPhotoBtn");
  const nextPhotoBtn = document.getElementById("nextPhotoBtn");

  // Letter Modal DOM
  const letterModal = document.getElementById("letterModal");
  const letterCard = letterModal.querySelector(".letter-card");
  const closeLetterBtn = document.getElementById("closeLetterBtn");
  const letterGreeting = document.getElementById("letterGreeting");
  const letterBody = document.getElementById("letterBody");
  const letterSignoffEl = letterModal.querySelector(".letter-signoff");
  const letterCtaWrap = letterModal.querySelector(".letter-cta-wrap");
  const letterSignOffLabel = document.getElementById("letterSignOffLabel");
  const letterSignOffName = document.getElementById("letterSignOffName");
  const letterWishCtaBtn = document.getElementById("letterWishCtaBtn");

  // Wish & Camera Modal DOM
  const wishModal = document.getElementById("wishModal");
  const closeWishBtn = document.getElementById("closeWishBtn");
  const wishStepLabel = document.getElementById("wishStepLabel");
  const wishStepWrite = document.getElementById("wishStepWrite");
  const wishStepCamera = document.getElementById("wishStepCamera");
  const wishStepPreview = document.getElementById("wishStepPreview");
  const wishStepKeepsake = document.getElementById("wishStepKeepsake");

  const wishPromptTitle = document.getElementById("wishPromptTitle");
  const wishPromptSubtitle = document.getElementById("wishPromptSubtitle");
  const wishTextarea = document.getElementById("wishTextarea");
  const wishValidationMsg = document.getElementById("wishValidationMsg");
  const wishCharCount = document.getElementById("wishCharCount");
  const wishToCameraBtn = document.getElementById("wishToCameraBtn");
  const viewSavedWishesFromWriteBtn = document.getElementById("viewSavedWishesFromWriteBtn");
  const savedWishesInlineCount = document.getElementById("savedWishesInlineCount");

  const cameraWishSnippet = document.getElementById("cameraWishSnippet");
  const cameraVideo = document.getElementById("cameraVideo");
  const cameraFlash = document.getElementById("cameraFlash");
  const cameraStatusOverlay = document.getElementById("cameraStatusOverlay");
  const cameraStatusText = document.getElementById("cameraStatusText");
  const cameraBackBtn = document.getElementById("cameraBackBtn");
  const captureShutterBtn = document.getElementById("captureShutterBtn");
  const switchCameraBtn = document.getElementById("switchCameraBtn");
  const cameraFileInput = document.getElementById("cameraFileInput");

  const wishPreviewImg = document.getElementById("wishPreviewImg");
  const wishPreviewText = document.getElementById("wishPreviewText");
  const wishPreviewAuthor = document.getElementById("wishPreviewAuthor");
  const wishPreviewDate = document.getElementById("wishPreviewDate");
  const wishUploadProgress = document.getElementById("wishUploadProgress");
  const wishUploadStatusText = document.getElementById("wishUploadStatusText");
  const retakePhotoBtn = document.getElementById("retakePhotoBtn");
  const saveWishBtn = document.getElementById("saveWishBtn");

  const keepsakeSyncBadge = document.getElementById("keepsakeSyncBadge");
  const keepsakePolaroidCard = document.getElementById("keepsakePolaroidCard");
  const keepsakeImg = document.getElementById("keepsakeImg");
  const keepsakeWishText = document.getElementById("keepsakeWishText");
  const keepsakeAuthor = document.getElementById("keepsakeAuthor");
  const keepsakeDate = document.getElementById("keepsakeDate");
  const keepsakePagination = document.getElementById("keepsakePagination");
  const prevKeepsakeBtn = document.getElementById("prevKeepsakeBtn");
  const nextKeepsakeBtn = document.getElementById("nextKeepsakeBtn");
  const keepsakeCounter = document.getElementById("keepsakeCounter");
  const writeAnotherWishBtn = document.getElementById("writeAnotherWishBtn");
  const doneKeepsakeBtn = document.getElementById("doneKeepsakeBtn");

  // Customize Modal DOM
  const customizeModal = document.getElementById("customizeModal");
  const closeCustomizeBtn = document.getElementById("closeCustomizeBtn");
  const customizeForm = document.getElementById("customizeForm");
  const cfgRecipientName = document.getElementById("cfgRecipientName");
  const cfgRecipientShort = document.getElementById("cfgRecipientShort");
  const cfgSenderName = document.getElementById("cfgSenderName");
  const cfgParticleWords = document.getElementById("cfgParticleWords");
  const cfgIntroTagline = document.getElementById("cfgIntroTagline");
  const cfgLetterBody = document.getElementById("cfgLetterBody");
  const cfgPhotoUpload = document.getElementById("cfgPhotoUpload");
  const cfgPhotoList = document.getElementById("cfgPhotoList");
  const resetConfigBtn = document.getElementById("resetConfigBtn");

  // Toast DOM
  const cosmicToast = document.getElementById("cosmicToast");

  let config = loadConfig();
  let draftPhotos = [];
  let resolvedPhotos = [];
  let currentPhotoIdx = 0;
  let orbitSlots = [];
  let orbitVisible = false;
  let orbitAnimTime = 0;
  let lastOrbitFrame = performance.now();
  let toastTimer = null;

  // Shared drag state for photo tiles (forwards horizontal spin & vertical pitch to 3D scene)
  const tileDrag = {
    active: false,
    pointerId: null,
    startX: 0,
    startY: 0,
    lastX: 0,
    lastY: 0,
    moved: false,
    suppressClickUntil: 0
  };

  let lightboxClosing = false;
  let lightboxCloseTimer = null;

  // Envelope Reveal & Letter Sequence State
  let hasOpenedLetterOnce = false;
  let envelopeOpening = false;
  let envelopeTimers = [];
  let letterRevealFrame = null;

  // Wish & Camera State
  let wishStep = "write";
  let currentWishText = "";
  let capturedPhotoDataUrl = "";
  let cameraStream = null;
  let cameraFacingMode = "user";
  let isCameraReady = false;
  let isSubmittingWish = false;
  let savedWishes = [];
  let currentKeepsakeIdx = 0;
  let lastSyncBadgeLabel = "Tersimpan";

  // =========================================================================
  // CONFIG STORAGE & HELPERS
  // =========================================================================
  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  function loadConfig() {
    const fallback = deepClone(window.DEFAULT_BIRTHDAY_CONFIG || {});
    try {
      const saved = localStorage.getItem(STORAGE_KEY);
      if (saved) {
        const parsed = JSON.parse(saved);
        return { ...fallback, ...parsed };
      }
    } catch (_) {}
    return fallback;
  }

  function saveConfig(newCfg) {
    config = newCfg;
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(config));
    } catch (_) {}
  }

  function showToast(message, durationMs = 3600) {
    if (!cosmicToast) return;
    cosmicToast.textContent = message;
    cosmicToast.classList.remove("hidden");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      cosmicToast.classList.add("hidden");
    }, durationMs);
  }

  function formatIndonesianDate(isoString) {
    try {
      const d = isoString ? new Date(isoString) : new Date();
      if (Number.isNaN(d.getTime())) return "";
      return d.toLocaleDateString("id-ID", {
        day: "numeric",
        month: "short",
        year: "numeric"
      });
    } catch (_) {
      return "";
    }
  }

  // Fallback artwork only when a photo has no src
  function createMemoryArtwork(photo, index) {
    const c = document.createElement("canvas");
    const size = 640;
    c.width = size;
    c.height = size;
    const ctx = c.getContext("2d");

    const palettes = [
      ["#101933", "#23355f", "#c9a66b"],
      ["#141b2f", "#2b3a58", "#d8b46c"],
      ["#0c162b", "#1e3752", "#c8b282"]
    ];
    const pal = palettes[index % palettes.length];
    const bg = ctx.createLinearGradient(0, 0, size, size);
    bg.addColorStop(0, pal[0]);
    bg.addColorStop(0.65, pal[1]);
    bg.addColorStop(1, pal[2]);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, size, size);

    ctx.fillStyle = "rgba(248, 244, 236, 0.9)";
    ctx.font = '500 28px "Plus Jakarta Sans", sans-serif';
    ctx.textAlign = "center";
    ctx.fillText(photo.caption || `Kenangan ${index + 1}`, size / 2, size * 0.52);

    return c.toDataURL("image/jpeg", 0.85);
  }

  function resolvePhotos() {
    const sourceList =
      Array.isArray(config.photos) && config.photos.length > 0
        ? config.photos
        : window.DEFAULT_BIRTHDAY_CONFIG.photos || [];

    resolvedPhotos = sourceList.map((p, idx) => ({
      src: p.src && p.src.trim() ? p.src : createMemoryArtwork(p, idx),
      caption: p.caption || `Kenangan ${idx + 1}`,
      theme: p.theme || "starlight",
      subtitle: p.subtitle || ""
    }));
  }

  // =========================================================================
  // TRUE 3D ORBITAL PHOTO CAROUSEL SYNCED WITH 3D CHRISTMAS TREE ROTATION
  // Distributes all 21 photos across 3 graceful ascending 3D helical rings
  // surrounding the taller 9-tier Christmas tree, projected with the exact
  // camera/FOV/rotation from scene.getTreeRotationState().
  // =========================================================================
  function computeHelicalRingSlots(total) {
    // 3 rings shaped around the taller conical tree: 8 lower + 7 mid + 6 upper = 21
    const ringCounts =
      total === 21
        ? [8, 7, 6]
        : [
            Math.ceil(total * 0.38),
            Math.ceil(total * 0.33),
            Math.max(1, total - Math.ceil(total * 0.38) - Math.ceil(total * 0.33))
          ];

    const ringDefs = [
      // Ring 0 (lower wide skirt around lush emerald tree base, maxRadius 130)
      { yWorld: 54, desktopRadius: 268, mobileRadius: 178, phaseOffset: 0.12 },
      // Ring 1 (mid waist of tree)
      { yWorld: -26, desktopRadius: 226, mobileRadius: 152, phaseOffset: 0.58 },
      // Ring 2 (upper tier, cleanly below star topper at yTop = -216)
      { yWorld: -104, desktopRadius: 182, mobileRadius: 124, phaseOffset: 1.04 }
    ];

    const slots = [];
    let idx = 0;

    ringDefs.forEach((def, rIdx) => {
      const count = Math.min(ringCounts[rIdx], Math.max(0, total - idx));
      for (let j = 0; j < count; j++) {
        const baseAngle = (j / Math.max(1, count)) * Math.PI * 2 + def.phaseOffset;
        // Subtle vertical undulation along the ring so photos look sculpted rather than flat
        const yJitter = Math.sin(j * 1.9 + rIdx) * 14;
        slots.push({
          ringIndex: rIdx,
          baseAngle,
          yWorld: def.yWorld + yJitter,
          desktopRadius: def.desktopRadius,
          mobileRadius: def.mobileRadius,
          bobPhase: idx * 0.72
        });
        idx++;
      }
    });

    return slots;
  }

  function buildOrbitGallery() {
    photoOrbitLayer.innerHTML = "";
    orbitSlots = [];

    const total = resolvedPhotos.length;
    if (total === 0) return;

    const ringSpecs = computeHelicalRingSlots(total);

    resolvedPhotos.forEach((photo, idx) => {
      const tile = document.createElement("button");
      tile.type = "button";
      tile.className = "orbit-photo-tile";
      tile.setAttribute("aria-label", `Buka foto: ${photo.caption}`);
      tile.dataset.photoIndex = String(idx);

      const img = document.createElement("img");
      img.src = photo.src;
      img.alt = photo.caption;
      img.loading = "eager";
      img.decoding = "async";
      tile.appendChild(img);

      // Drag on a photo tile spins (horizontal) and tilts (vertical) the 3D tree + orbiting photos together
      tile.addEventListener("pointerdown", (e) => {
        if (e.button !== 0 && e.pointerType === "mouse") return;
        tileDrag.active = true;
        tileDrag.pointerId = e.pointerId;
        tileDrag.startX = e.clientX;
        tileDrag.startY = e.clientY;
        tileDrag.lastX = e.clientX;
        tileDrag.lastY = e.clientY;
        tileDrag.moved = false;
        try {
          tile.setPointerCapture(e.pointerId);
        } catch (_) {}
      });

      tile.addEventListener("pointermove", (e) => {
        if (!tileDrag.active || tileDrag.pointerId !== e.pointerId) return;
        const dx = e.clientX - tileDrag.lastX;
        const dy = e.clientY - tileDrag.lastY;
        tileDrag.lastX = e.clientX;
        tileDrag.lastY = e.clientY;
        const totalDist = Math.hypot(e.clientX - tileDrag.startX, e.clientY - tileDrag.startY);
        if (totalDist > 7) {
          tileDrag.moved = true;
        }
        if (tileDrag.moved) {
          if (dx !== 0 && typeof scene.addDragImpulse === "function") {
            scene.addDragImpulse(dx * 0.0068);
          }
          if (dy !== 0 && typeof scene.addPitchImpulse === "function") {
            const isNarrow =
              window.innerWidth < 768 || Math.min(window.innerWidth, window.innerHeight) < 600;
            scene.addPitchImpulse(dy * (isNarrow ? 0.0028 : 0.0022));
          }
        }
      });

      const endTileDrag = (e) => {
        if (!tileDrag.active || tileDrag.pointerId !== e.pointerId) return;
        if (tileDrag.moved) {
          tileDrag.suppressClickUntil = performance.now() + 220;
        }
        tileDrag.active = false;
        tileDrag.pointerId = null;
        try {
          tile.releasePointerCapture(e.pointerId);
        } catch (_) {}
      };

      tile.addEventListener("pointerup", endTileDrag);
      tile.addEventListener("pointercancel", endTileDrag);

      tile.addEventListener("click", (e) => {
        e.stopPropagation();
        if (performance.now() < tileDrag.suppressClickUntil) {
          e.preventDefault();
          return;
        }
        openLightbox(idx, tile);
      });

      photoOrbitLayer.appendChild(tile);
      orbitSlots.push({
        el: tile,
        spec: ringSpecs[idx] || ringSpecs[idx % ringSpecs.length],
        photoIdx: idx
      });
    });

    updateOrbitPositions(performance.now());
  }

  function updateOrbitPositions(now) {
    const dt = Math.min(0.05, Math.max(0, (now - lastOrbitFrame) / 1000));
    lastOrbitFrame = now;
    orbitAnimTime += dt;

    if (orbitVisible && orbitSlots.length > 0 && typeof scene.getTreeRotationState === "function") {
      const rotState = scene.getTreeRotationState();
      const { angle, projectPoint, treeMetrics } = rotState;
      const w = window.innerWidth;
      const h = window.innerHeight;
      const isMobile = w < 680;

      // Keep tile size balanced: crisp editorial frames, >=44px on front mobile tiles
      const baseTile = isMobile
        ? Math.max(46, Math.min(54, w * 0.128))
        : Math.max(60, Math.min(78, Math.min(w, h) * 0.095));

      // Keep photos safely between header and bottom controls while tracking vertical pitch + pan
      const topSafe = isMobile ? 96 : 86;
      const bottomSafe = isMobile ? h - 92 : h - 80;
      const treeHeight = Math.max(1, treeMetrics.yBase - treeMetrics.yTop);

      orbitSlots.forEach((slot) => {
        const s = slot.spec;
        const r = isMobile ? s.mobileRadius : s.desktopRadius;
        const theta = s.baseAngle + angle;
        const wx = Math.cos(theta) * r;
        const wz = Math.sin(theta) * r;
        const wy = s.yWorld + Math.sin(orbitAnimTime * 1.15 + s.bobPhase) * 4.5;

        const proj = projectPoint(wx, wy, wz);
        if (!proj) {
          slot.el.style.opacity = "0";
          slot.el.classList.add("behind-tree");
          return;
        }

        // Depth normalization: rz > 0 = closer/front, rz < 0 = behind tree
        const depthNorm = Math.max(0, Math.min(1, (proj.rz + r) / (2 * r)));

        // Smooth perspective size from back (0.62x) to front (1.12x) without clipping
        const perspFactor = 0.62 + depthNorm * 0.5;
        const size = baseTile * perspFactor;

        // Estimate tree cone radius at this height to soften back-side tiles passing behind the tree
        const hFrac = Math.max(0, Math.min(1, (treeMetrics.yBase - wy) / treeHeight));
        const treeRadiusAtY = treeMetrics.maxRadius * (1 - hFrac * 0.88);
        const behindTreeCore = proj.rz < -8 && Math.abs(wx) < treeRadiusAtY + 32;

        let opacity = 0.42 + depthNorm * 0.56;
        if (behindTreeCore) {
          opacity = Math.min(opacity, 0.24);
        }

        const cx = Math.max(size / 2 + 8, Math.min(w - size / 2 - 8, proj.x));
        const cy = Math.max(topSafe, Math.min(bottomSafe, proj.y));

        slot.el.style.width = `${size.toFixed(1)}px`;
        slot.el.style.height = `${size.toFixed(1)}px`;
        slot.el.style.transform = `translate3d(${(cx - size / 2).toFixed(1)}px, ${(cy - size / 2).toFixed(1)}px, 0)`;
        slot.el.style.zIndex = String(Math.round(10 + depthNorm * 140));
        slot.el.style.opacity = opacity.toFixed(2);
        slot.el.classList.toggle("behind-tree", behindTreeCore);
      });
    }

    requestAnimationFrame(updateOrbitPositions);
  }

  // =========================================================================
  // APPLY CONFIG TO UI & 3D SCENE
  // =========================================================================
  function applyConfigToDOM() {
    introTopLabel.textContent = config.introTopLabel || "Happy Birthday & Merry Christmas";
    introRecipientName.textContent = config.recipientName || "Fredericha Imanuella";
    introTagline.textContent =
      config.introTagline || "Sebuah keajaiban kecil di bawah langit galaksi, khusus untukmu.";
    tapGiftBtn.textContent = config.introTapHint || "TAP THE GIFT TO OPEN IT";

    hubTitle.textContent = config.hubTitle || "Happy Birthday & Merry Christmas";
    hubSubtitle.textContent =
      config.hubSubtitle || `Untuk ${config.recipientShortName || "Nuel"} dari ${config.senderName || "Putra"}`;

    letterGreeting.textContent =
      config.letterGreeting || `Untuk ${config.recipientName || "Fredericha Imanuella"} (${config.recipientShortName || "Nuel"}),`;
    letterBody.innerHTML = "";
    (config.letterParagraphs || []).forEach((para) => {
      const p = document.createElement("p");
      p.className = "letter-para";
      const words = String(para).trim().split(/\s+/).filter(Boolean);
      words.forEach((word, wIdx) => {
        const span = document.createElement("span");
        span.className = "letter-word";
        span.textContent = word;
        p.appendChild(span);
        if (wIdx < words.length - 1) {
          p.appendChild(document.createTextNode(" "));
        }
      });
      letterBody.appendChild(p);
    });
    const signOffLabel =
      typeof config.letterSignOffLabel === "string"
        ? config.letterSignOffLabel
        : "Dengan penuh cinta,";
    letterSignOffLabel.textContent = signOffLabel;
    letterSignOffLabel.classList.toggle("hidden", !signOffLabel.trim());
    letterSignOffName.textContent = config.letterSignOffName || config.senderName || "-Putra";

    const wishTitleText = config.wishPromptTitle || "Make your wish here";
    wishPromptTitle.textContent = wishTitleText;
    openWishBtn.textContent = wishTitleText;
    openWishBtn.setAttribute("aria-label", wishTitleText);
    letterWishCtaBtn.textContent = wishTitleText;
    wishPromptSubtitle.textContent = `Tuliskan doa dan harapanmu tahun ini, ${config.recipientShortName || "Nuel"}. Setelah itu, ambil satu foto lewat kamera untuk menyimpannya sebagai kenangan.`;

    document.title = `Happy Birthday & Merry Christmas ${config.recipientShortName || "Nuel"}, dari ${config.senderName || "Putra"}`;

    resolvePhotos();
    buildOrbitGallery();
    if (window.birthdayAudio && typeof window.birthdayAudio.configure === "function") {
      window.birthdayAudio.configure(config.customAudioUrl);
    }
    scene.setWords(config.particleWords);
  }

  // =========================================================================
  // INIT 3D SCENE
  // =========================================================================
  photoOrbitLayer.inert = true;

  const scene = new window.CosmicBirthdayScene(canvas, {
    onMidIntro: () => {
      orbitVisible = true;
      photoOrbitLayer.inert = false;
      photoOrbitLayer.classList.add("visible");
      photoOrbitLayer.setAttribute("aria-hidden", "false");
    },
    onIntroComplete: () => {
      hubHeader.classList.add("visible");
      hubHeader.setAttribute("aria-hidden", "false");
      replayBtn.classList.remove("hidden");
      showEnvelopeReveal();
    }
  });

  applyConfigToDOM();
  requestAnimationFrame(updateOrbitPositions);

  // =========================================================================
  // GIFT OPENING & SCENE INTERACTION
  // =========================================================================
  function triggerOpenGift() {
    if (scene.state !== "gift") return;
    introOverlay.classList.add("fade-out");
    if (window.birthdayAudio) {
      window.birthdayAudio.playGiftOpenChime();
      setTimeout(() => window.birthdayAudio.start(), 480);
    }
    scene.openGift();
  }

  function clearEnvelopeTimers() {
    envelopeTimers.forEach((id) => clearTimeout(id));
    envelopeTimers = [];
  }

  function showEnvelopeReveal() {
    clearEnvelopeTimers();
    envelopeOpening = false;
    envelopeRevealBtn.classList.remove("is-opening");
    envelopeRevealOverlay.classList.remove("is-dismissing", "is-visible", "hidden");
    envelopeRevealOverlay.setAttribute("aria-hidden", "false");

    // Keep photo orbit visible behind the envelope, but non-interactive until opened
    photoOrbitLayer.classList.add("orbit-locked");
    photoOrbitLayer.inert = true;

    requestAnimationFrame(() => {
      envelopeRevealOverlay.classList.add("is-visible");
    });
  }

  function hideEnvelopeRevealImmediate() {
    clearEnvelopeTimers();
    envelopeOpening = false;
    envelopeRevealBtn.classList.remove("is-opening");
    envelopeRevealOverlay.classList.remove("is-visible", "is-dismissing");
    envelopeRevealOverlay.classList.add("hidden");
    envelopeRevealOverlay.setAttribute("aria-hidden", "true");
    photoOrbitLayer.classList.remove("orbit-locked");
    if (orbitVisible) {
      photoOrbitLayer.inert = false;
    }
  }

  function unlockHubAfterEnvelope() {
    photoOrbitLayer.classList.remove("orbit-locked");
    if (orbitVisible) {
      photoOrbitLayer.inert = false;
    }
    hubBottomControls.classList.add("visible");
    hubBottomControls.setAttribute("aria-hidden", "false");
  }

  function handleEnvelopeRevealTap() {
    if (envelopeOpening) return;
    envelopeOpening = true;

    if (window.birthdayAudio) {
      window.birthdayAudio.playGiftOpenChime();
    }

    // First time letter is opened: smoothly slow tree & photo ambient spin to 0.3x
    if (!hasOpenedLetterOnce) {
      hasOpenedLetterOnce = true;
      if (typeof scene.setSpinMultiplier === "function") {
        scene.setSpinMultiplier(0.3, 1.5);
      }
    }

    if (prefersReducedMotion()) {
      hideEnvelopeRevealImmediate();
      unlockHubAfterEnvelope();
      openLetterModal(false);
      return;
    }

    envelopeRevealBtn.classList.add("is-opening");

    const t1 = setTimeout(() => {
      envelopeRevealOverlay.classList.add("is-dismissing");
      envelopeRevealOverlay.classList.remove("is-visible");
    }, 640);

    const t2 = setTimeout(() => {
      hideEnvelopeRevealImmediate();
      unlockHubAfterEnvelope();
      openLetterModal(true);
    }, 840);

    envelopeTimers.push(t1, t2);
  }

  envelopeRevealBtn.addEventListener("click", handleEnvelopeRevealTap);

  function replayExperience() {
    closeAllModals();
    hideEnvelopeRevealImmediate();
    hasOpenedLetterOnce = false;
    orbitVisible = false;
    photoOrbitLayer.inert = true;
    photoOrbitLayer.classList.remove("visible");
    photoOrbitLayer.setAttribute("aria-hidden", "true");
    hubHeader.classList.remove("visible");
    hubHeader.setAttribute("aria-hidden", "true");
    hubBottomControls.classList.remove("visible");
    hubBottomControls.setAttribute("aria-hidden", "true");
    replayBtn.classList.add("hidden");
    introOverlay.classList.remove("fade-out");
    scene.resetToGift();
  }

  let canvasPointerDown = { x: 0, y: 0 };
  canvas.addEventListener("pointerdown", (e) => {
    canvasPointerDown = { x: e.clientX, y: e.clientY };
  });

  canvas.addEventListener("click", (e) => {
    const moved = Math.hypot(e.clientX - canvasPointerDown.x, e.clientY - canvasPointerDown.y);
    if (moved > 14) return;

    if (scene.state === "gift" && scene.isPointOnGift(e.clientX, e.clientY)) {
      triggerOpenGift();
    } else if (scene.state === "hub") {
      const hitCenter =
        typeof scene.isPointOnCenterpiece === "function"
          ? scene.isPointOnCenterpiece(e.clientX, e.clientY)
          : scene.isPointOnCake(e.clientX, e.clientY);
      if (hitCenter) {
        scene.triggerCelebrationBurst();
        if (window.birthdayAudio) window.birthdayAudio.playGiftOpenChime();
      }
    }
  });

  tapGiftBtn.addEventListener("click", triggerOpenGift);
  replayBtn.addEventListener("click", replayExperience);

  // Audio toggle
  audioToggleBtn.addEventListener("click", () => {
    if (!window.birthdayAudio) return;
    if (!window.birthdayAudio.isPlaying) {
      window.birthdayAudio.start();
    }
    const muted = window.birthdayAudio.toggleMute();
    iconSoundOn.classList.toggle("hidden", muted);
    iconSoundOff.classList.toggle("hidden", !muted);
  });

  // =========================================================================
  // PHOTO LIGHTBOX CAROUSEL (ALL 21 PHOTOS + FLIP ZOOM + BLURRED BACKDROP)
  // =========================================================================
  function getOrbitTileElement(photoIndex) {
    const slot = orbitSlots.find((s) => s.photoIdx === photoIndex);
    return slot ? slot.el : null;
  }

  function computeFlipTransform(fromRect, toRect) {
    if (
      !fromRect ||
      !toRect ||
      fromRect.width < 4 ||
      fromRect.height < 4 ||
      toRect.width < 4 ||
      toRect.height < 4
    ) {
      return null;
    }
    const fromCx = fromRect.left + fromRect.width / 2;
    const fromCy = fromRect.top + fromRect.height / 2;
    const toCx = toRect.left + toRect.width / 2;
    const toCy = toRect.top + toRect.height / 2;
    const dx = fromCx - toCx;
    const dy = fromCy - toCy;
    const sx = Math.max(0.12, Math.min(1, fromRect.width / toRect.width));
    const sy = Math.max(0.12, Math.min(1, fromRect.height / toRect.height));
    return `translate3d(${dx.toFixed(1)}px, ${dy.toFixed(1)}px, 0) scale(${sx.toFixed(4)}, ${sy.toFixed(4)})`;
  }

  function prefersReducedMotion() {
    return (
      typeof window.matchMedia === "function" &&
      window.matchMedia("(prefers-reduced-motion: reduce)").matches
    );
  }

  function preloadAdjacentPhotos(idx) {
    if (resolvedPhotos.length <= 1) return;
    const next = resolvedPhotos[(idx + 1) % resolvedPhotos.length];
    const prev = resolvedPhotos[(idx - 1 + resolvedPhotos.length) % resolvedPhotos.length];
    if (next && next.src) {
      const i1 = new Image();
      i1.src = next.src;
    }
    if (prev && prev.src) {
      const i2 = new Image();
      i2.src = prev.src;
    }
  }

  function renderLightboxPhoto(instant = false) {
    const item = resolvedPhotos[currentPhotoIdx];
    if (!item) return;

    const applyPhoto = () => {
      lightboxImg.src = item.src;
      lightboxImg.alt = item.caption;
      lightboxCounter.textContent = `${currentPhotoIdx + 1}/${resolvedPhotos.length}`;
      lightboxImg.style.opacity = "1";
      preloadAdjacentPhotos(currentPhotoIdx);
    };

    if (instant) {
      applyPhoto();
    } else {
      lightboxImg.style.opacity = "0.25";
      setTimeout(applyPhoto, 80);
    }
  }

  function openLightbox(index, sourceTileEl = null) {
    if (!resolvedPhotos.length) return;
    if (lightboxCloseTimer) {
      clearTimeout(lightboxCloseTimer);
      lightboxCloseTimer = null;
    }
    lightboxClosing = false;

    currentPhotoIdx =
      ((index % resolvedPhotos.length) + resolvedPhotos.length) % resolvedPhotos.length;
    renderLightboxPhoto(true);

    const originTile = sourceTileEl || getOrbitTileElement(currentPhotoIdx);
    const fromRect = originTile ? originTile.getBoundingClientRect() : null;

    photoLightbox.classList.remove("is-open");
    photoLightbox.classList.remove("hidden");
    bottomHint.textContent = "Sentuh di luar foto untuk menutup";

    lightboxCard.style.transition = "none";
    lightboxCard.style.transform = "none";
    lightboxCard.style.opacity = "1";
    const toRect = lightboxCard.getBoundingClientRect();
    const invertTransform = computeFlipTransform(fromRect, toRect);

    if (!prefersReducedMotion() && invertTransform) {
      lightboxCard.style.transform = invertTransform;
      lightboxCard.style.opacity = "0.78";
      void lightboxCard.offsetWidth;

      requestAnimationFrame(() => {
        photoLightbox.classList.add("is-open");
        lightboxCard.style.transition =
          "transform 280ms cubic-bezier(0.22, 1, 0.36, 1), opacity 220ms ease";
        lightboxCard.style.transform = "translate3d(0, 0, 0) scale(1, 1)";
        lightboxCard.style.opacity = "1";
      });
    } else {
      lightboxCard.style.transition = "";
      lightboxCard.style.transform = "";
      lightboxCard.style.opacity = "1";
      photoLightbox.classList.add("is-open");
    }
  }

  function closeLightbox(immediate = false) {
    if (photoLightbox.classList.contains("hidden") || lightboxClosing) return;
    bottomHint.textContent = "Geser untuk melihat, sentuh foto untuk membuka";

    if (immediate === true || prefersReducedMotion()) {
      if (lightboxCloseTimer) {
        clearTimeout(lightboxCloseTimer);
        lightboxCloseTimer = null;
      }
      lightboxClosing = false;
      photoLightbox.classList.remove("is-open");
      photoLightbox.classList.add("hidden");
      lightboxCard.style.transition = "";
      lightboxCard.style.transform = "";
      lightboxCard.style.opacity = "";
      return;
    }

    lightboxClosing = true;
    const targetTile = getOrbitTileElement(currentPhotoIdx);
    const targetRect = targetTile ? targetTile.getBoundingClientRect() : null;
    const currentCardRect = lightboxCard.getBoundingClientRect();
    const outTransform =
      computeFlipTransform(targetRect, currentCardRect) || "translate3d(0, 12px, 0) scale(0.86)";

    photoLightbox.classList.remove("is-open");
    lightboxCard.style.transition =
      "transform 240ms cubic-bezier(0.4, 0, 0.2, 1), opacity 210ms ease";
    lightboxCard.style.transform = outTransform;
    lightboxCard.style.opacity = "0";

    lightboxCloseTimer = setTimeout(() => {
      photoLightbox.classList.add("hidden");
      lightboxCard.style.transition = "";
      lightboxCard.style.transform = "";
      lightboxCard.style.opacity = "";
      lightboxClosing = false;
      lightboxCloseTimer = null;
    }, 255);
  }

  function stepPhoto(delta) {
    if (!resolvedPhotos.length) return;
    currentPhotoIdx =
      (currentPhotoIdx + delta + resolvedPhotos.length) % resolvedPhotos.length;
    renderLightboxPhoto(false);
  }

  prevPhotoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    stepPhoto(-1);
  });

  nextPhotoBtn.addEventListener("click", (e) => {
    e.stopPropagation();
    stepPhoto(1);
  });

  closeLightboxBtn.addEventListener("click", () => closeLightbox(false));

  photoLightbox.addEventListener("click", (e) => {
    if (e.target === photoLightbox) closeLightbox();
  });

  let touchStartX = 0;
  lightboxCard.addEventListener(
    "touchstart",
    (e) => {
      touchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  lightboxCard.addEventListener(
    "touchend",
    (e) => {
      const dx = e.changedTouches[0].clientX - touchStartX;
      if (Math.abs(dx) > 38) {
        stepPhoto(dx < 0 ? 1 : -1);
      }
    },
    { passive: true }
  );

  // =========================================================================
  // EDITORIAL LETTER MODAL (WITH SEQUENTIAL REVEAL ANIMATION)
  // =========================================================================
  function clearLetterAnimationState() {
    if (letterRevealFrame) {
      cancelAnimationFrame(letterRevealFrame);
      letterRevealFrame = null;
    }
    letterCard.classList.remove("letter-animating", "letter-revealed");
    letterBody.querySelectorAll(".letter-word").forEach((span) => {
      span.style.transitionDelay = "";
    });
    if (letterSignoffEl) letterSignoffEl.style.transitionDelay = "";
    if (letterCtaWrap) letterCtaWrap.style.transitionDelay = "";
  }

  function applyLetterSequentialDelays() {
    let cursorMs = 760; // After greeting script write-in
    const wordStepMs = 28;
    const paraGapMs = 130;

    const paras = letterBody.querySelectorAll(".letter-para");
    paras.forEach((p, pIdx) => {
      const words = p.querySelectorAll(".letter-word");
      words.forEach((span) => {
        span.style.transitionDelay = `${cursorMs}ms`;
        cursorMs += wordStepMs;
      });
      if (pIdx < paras.length - 1) {
        cursorMs += paraGapMs;
      }
    });

    if (letterSignoffEl) {
      letterSignoffEl.style.transitionDelay = `${cursorMs + 120}ms`;
    }
    if (letterCtaWrap) {
      letterCtaWrap.style.transitionDelay = `${cursorMs + 340}ms`;
    }
  }

  function openLetterModal(playFullAnimation = false) {
    if (!hasOpenedLetterOnce) {
      hasOpenedLetterOnce = true;
      if (typeof scene.setSpinMultiplier === "function") {
        scene.setSpinMultiplier(0.3, 1.5);
      }
    }

    clearLetterAnimationState();
    letterModal.classList.remove("hidden");

    if (playFullAnimation && !prefersReducedMotion()) {
      applyLetterSequentialDelays();
      letterCard.classList.add("letter-animating");
      void letterCard.offsetWidth;
      letterRevealFrame = requestAnimationFrame(() => {
        letterCard.classList.add("letter-revealed");
        letterRevealFrame = null;
      });
    }
  }

  function closeLetterModal() {
    letterModal.classList.add("hidden");
    clearLetterAnimationState();
  }

  openLetterBtn.addEventListener("click", () => openLetterModal(false));
  closeLetterBtn.addEventListener("click", closeLetterModal);
  letterModal.addEventListener("click", (e) => {
    if (e.target === letterModal) closeLetterModal();
  });

  letterWishCtaBtn.addEventListener("click", () => {
    closeLetterModal();
    openWishModal("write");
  });

  // =========================================================================
  // "MAKE YOUR WISH HERE" + CAMERA SELFIE + KEEPSAKE FLOW
  // =========================================================================
  function normalizeWishRecord(raw) {
    if (!raw || typeof raw !== "object") return null;
    const wishText = String(raw.wish_text ?? raw.wishText ?? "").trim();
    const photoUrl = String(raw.photo_url ?? raw.photoUrl ?? raw.photoDataUrl ?? "").trim();
    if (!wishText && !photoUrl) return null;
    return {
      id: raw.id || `wish_${Date.now()}_${Math.random().toString(36).slice(2, 7)}`,
      wishText,
      photoUrl,
      recipientName: raw.recipient_name || raw.recipientName || config.recipientShortName || "Nuel",
      senderName: raw.sender_name || raw.senderName || config.senderName || "Putra",
      driveFileId: raw.drive_file_id || raw.driveFileId || null,
      createdAt: raw.created_at || raw.createdAt || new Date().toISOString(),
      source: raw.source || "local"
    };
  }

  function syncSavedWishesUI() {
    const count = savedWishes.length;
    keepsakeCountBadge.textContent = String(count);
    savedWishesInlineCount.textContent = String(count);
    openKeepsakeBtn.classList.toggle("hidden", count === 0);
    viewSavedWishesFromWriteBtn.classList.toggle("hidden", count === 0);
  }

  async function initSavedWishes() {
    let loaded = [];
    try {
      if (window.GiftIntegrations && typeof window.GiftIntegrations.loadWishes === "function") {
        const res = await window.GiftIntegrations.loadWishes();
        const arr = Array.isArray(res) ? res : Array.isArray(res?.wishes) ? res.wishes : [];
        loaded = arr.map(normalizeWishRecord).filter(Boolean);
      } else {
        const raw = localStorage.getItem(LOCAL_WISHES_FALLBACK_KEY);
        if (raw) {
          loaded = (JSON.parse(raw) || []).map(normalizeWishRecord).filter(Boolean);
        }
      }
    } catch (_) {
      loaded = [];
    }

    savedWishes = loaded;
    syncSavedWishesUI();
  }

  function setWishStep(step) {
    wishStep = step;
    const labels = {
      write: "Langkah 1 dari 3",
      camera: "Langkah 2 dari 3",
      preview: "Langkah 3 dari 3",
      keepsake: "Kenangan Tersimpan"
    };
    wishStepLabel.textContent = labels[step] || "Make your wish here";

    wishStepWrite.classList.toggle("hidden", step !== "write");
    wishStepCamera.classList.toggle("hidden", step !== "camera");
    wishStepPreview.classList.toggle("hidden", step !== "preview");
    wishStepKeepsake.classList.toggle("hidden", step !== "keepsake");

    if (step !== "camera") {
      stopCameraStream();
    }
  }

  function stopCameraStream() {
    isCameraReady = false;
    if (cameraStream) {
      try {
        cameraStream.getTracks().forEach((track) => track.stop());
      } catch (_) {}
      cameraStream = null;
    }
    if (cameraVideo) {
      cameraVideo.srcObject = null;
    }
  }

  function showCameraOverlayMessage(msg) {
    cameraStatusText.textContent = msg;
    cameraStatusOverlay.classList.remove("hidden");
  }

  function hideCameraOverlay() {
    cameraStatusOverlay.classList.add("hidden");
  }

  async function startCameraStream(facingMode = "user") {
    stopCameraStream();
    cameraFacingMode = facingMode;
    cameraVideo.classList.toggle("mirrored", facingMode === "user");
    captureShutterBtn.disabled = true;
    showCameraOverlayMessage("Menyiapkan kamera...");

    if (!navigator.mediaDevices || typeof navigator.mediaDevices.getUserMedia !== "function") {
      showCameraOverlayMessage(
        "Kamera langsung tidak tersedia di browser ini. Pilih atau ambil foto lewat tombol di bawah."
      );
      switchCameraBtn.disabled = true;
      return;
    }

    try {
      let stream = null;
      try {
        stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode,
            width: { ideal: 1080 },
            height: { ideal: 1080 }
          },
          audio: false
        });
      } catch (firstErr) {
        if (facingMode !== "user" || firstErr.name === "OverconstrainedError") {
          stream = await navigator.mediaDevices.getUserMedia({
            video: true,
            audio: false
          });
        } else {
          throw firstErr;
        }
      }

      if (wishModal.classList.contains("hidden") || wishStep !== "camera") {
        stream.getTracks().forEach((t) => t.stop());
        return;
      }

      cameraStream = stream;
      cameraVideo.srcObject = stream;
      await cameraVideo.play();
      isCameraReady = true;
      captureShutterBtn.disabled = false;
      switchCameraBtn.disabled = false;
      hideCameraOverlay();
    } catch (err) {
      const denied = err && (err.name === "NotAllowedError" || err.name === "PermissionDeniedError");
      showCameraOverlayMessage(
        denied
          ? "Izin kamera belum aktif. Aktifkan izin kamera atau pilih foto lewat tombol di bawah."
          : "Kamera tidak terdeteksi di perangkat ini. Pilih atau ambil foto lewat tombol di bawah."
      );
      captureShutterBtn.disabled = true;
    }
  }

  function captureFromLiveVideo() {
    if (!isCameraReady || !cameraVideo.videoWidth || !cameraVideo.videoHeight) return;

    cameraFlash.classList.add("active");
    setTimeout(() => cameraFlash.classList.remove("active"), 180);

    const vw = cameraVideo.videoWidth;
    const vh = cameraVideo.videoHeight;
    const cropSize = Math.min(vw, vh);
    const sx = (vw - cropSize) / 2;
    const sy = (vh - cropSize) / 2;
    const targetSize = Math.min(1080, cropSize);

    const snapCanvas = document.createElement("canvas");
    snapCanvas.width = targetSize;
    snapCanvas.height = targetSize;
    const ctx = snapCanvas.getContext("2d");

    if (cameraFacingMode === "user") {
      ctx.translate(targetSize, 0);
      ctx.scale(-1, 1);
    }
    ctx.drawImage(cameraVideo, sx, sy, cropSize, cropSize, 0, 0, targetSize, targetSize);

    capturedPhotoDataUrl = snapCanvas.toDataURL("image/jpeg", 0.85);
    stopCameraStream();
    showPreviewStep();
  }

  function compressImageToJpeg(file, maxSide = 1080, quality = 0.85) {
    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onerror = () => reject(new Error("Gagal membaca file foto"));
      reader.onload = () => {
        const img = new Image();
        img.onerror = () => reject(new Error("File gambar tidak valid"));
        img.onload = () => {
          let w = img.naturalWidth || img.width;
          let h = img.naturalHeight || img.height;
          if (w > h && w > maxSide) {
            h = Math.round((h * maxSide) / w);
            w = maxSide;
          } else if (h >= w && h > maxSide) {
            w = Math.round((w * maxSide) / h);
            h = maxSide;
          }
          const c = document.createElement("canvas");
          c.width = w;
          c.height = h;
          const ctx = c.getContext("2d");
          ctx.drawImage(img, 0, 0, w, h);
          resolve(c.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  function showPreviewStep() {
    wishPreviewImg.src = capturedPhotoDataUrl;
    wishPreviewText.textContent = currentWishText;
    wishPreviewAuthor.textContent = config.recipientShortName || "Nuel";
    wishPreviewDate.textContent = formatIndonesianDate(new Date().toISOString());
    wishUploadProgress.classList.add("hidden");
    retakePhotoBtn.disabled = false;
    saveWishBtn.disabled = false;
    setWishStep("preview");
  }

  function renderKeepsakeCard() {
    if (!savedWishes.length) {
      setWishStep("write");
      return;
    }
    currentKeepsakeIdx =
      ((currentKeepsakeIdx % savedWishes.length) + savedWishes.length) % savedWishes.length;
    const rec = savedWishes[currentKeepsakeIdx];

    keepsakeImg.onerror = () => {
      keepsakeImg.onerror = null;
      keepsakeImg.src = createMemoryArtwork({ caption: "Kenangan Harapan" }, 0);
    };
    keepsakeImg.src = rec.photoUrl || createMemoryArtwork({ caption: "Kenangan Harapan" }, 0);
    keepsakeWishText.textContent = rec.wishText;
    keepsakeAuthor.textContent = rec.recipientName || config.recipientShortName || "Nuel";
    keepsakeDate.textContent = formatIndonesianDate(rec.createdAt);

    if (rec.driveFileId && rec.source === "supabase") {
      keepsakeSyncBadge.textContent = "Tersimpan di Drive & Cloud";
    } else if (rec.driveFileId) {
      keepsakeSyncBadge.textContent = "Tersimpan di Google Drive";
    } else if (rec.source === "supabase") {
      keepsakeSyncBadge.textContent = "Tersimpan di Cloud";
    } else {
      keepsakeSyncBadge.textContent = lastSyncBadgeLabel;
    }

    if (savedWishes.length > 1) {
      keepsakePagination.classList.remove("hidden");
      keepsakeCounter.textContent = `${currentKeepsakeIdx + 1} / ${savedWishes.length}`;
    } else {
      keepsakePagination.classList.add("hidden");
    }
  }

  function openWishModal(initialStep = "write") {
    wishModal.classList.remove("hidden");
    wishValidationMsg.textContent = "";

    if (initialStep === "keepsake" && savedWishes.length > 0) {
      currentKeepsakeIdx = 0;
      renderKeepsakeCard();
      setWishStep("keepsake");
    } else {
      setWishStep("write");
      wishCharCount.textContent = `${wishTextarea.value.length}/600`;
      setTimeout(() => {
        if (wishStep === "write") wishTextarea.focus();
      }, 100);
    }
  }

  function closeWishModal() {
    stopCameraStream();
    wishModal.classList.add("hidden");
  }

  async function handleSaveWish() {
    if (isSubmittingWish || !currentWishText || !capturedPhotoDataUrl) return;
    isSubmittingWish = true;
    retakePhotoBtn.disabled = true;
    saveWishBtn.disabled = true;
    wishUploadStatusText.textContent = "Mengunggah foto ke Google Drive dan menyimpan harapan...";
    wishUploadProgress.classList.remove("hidden");

    let savedRecord = null;
    let toastMsg = "Harapan dan foto kenangan berhasil disimpan.";
    lastSyncBadgeLabel = "Tersimpan";

    try {
      if (
        window.GiftIntegrations &&
        typeof window.GiftIntegrations.submitWishWithPhoto === "function"
      ) {
        const result = await window.GiftIntegrations.submitWishWithPhoto({
          wishText: currentWishText,
          photoDataUrl: capturedPhotoDataUrl,
          recipientName: config.recipientName || "Fredericha Imanuella",
          senderName: config.senderName || "Putra"
        });

        savedRecord = normalizeWishRecord(
          result?.record || {
            wish_text: currentWishText,
            photo_url: capturedPhotoDataUrl,
            recipient_name: config.recipientName,
            sender_name: config.senderName,
            created_at: new Date().toISOString()
          }
        );

        if (savedRecord && !savedRecord.photoUrl) {
          savedRecord.photoUrl = capturedPhotoDataUrl;
        }

        if (result?.driveUploaded && result?.supabaseSaved) {
          toastMsg = "Harapan dan foto tersimpan di Google Drive dan Cloud.";
          lastSyncBadgeLabel = "Tersimpan di Drive & Cloud";
        } else if (result?.supabaseSaved) {
          toastMsg = "Harapan dan foto tersimpan di Cloud.";
          lastSyncBadgeLabel = "Tersimpan di Cloud";
        } else if (result?.driveUploaded) {
          toastMsg = "Foto tersimpan di Google Drive dan harapan aman di perangkat.";
          lastSyncBadgeLabel = "Tersimpan di Google Drive";
        } else {
          toastMsg = "Harapan dan foto tersimpan di perangkat.";
          lastSyncBadgeLabel = "Tersimpan di perangkat";
        }
      } else {
        savedRecord = normalizeWishRecord({
          wish_text: currentWishText,
          photo_url: capturedPhotoDataUrl,
          recipient_name: config.recipientName,
          sender_name: config.senderName,
          created_at: new Date().toISOString()
        });
        try {
          const existing = JSON.parse(localStorage.getItem(LOCAL_WISHES_FALLBACK_KEY) || "[]");
          existing.unshift(savedRecord);
          localStorage.setItem(LOCAL_WISHES_FALLBACK_KEY, JSON.stringify(existing.slice(0, 12)));
        } catch (_) {}
      }
    } catch (_) {
      savedRecord = normalizeWishRecord({
        wish_text: currentWishText,
        photo_url: capturedPhotoDataUrl,
        recipient_name: config.recipientName,
        sender_name: config.senderName,
        created_at: new Date().toISOString()
      });
      toastMsg = "Harapan dan foto tersimpan di perangkat.";
      lastSyncBadgeLabel = "Tersimpan di perangkat";
    } finally {
      isSubmittingWish = false;
      wishUploadProgress.classList.add("hidden");
      retakePhotoBtn.disabled = false;
      saveWishBtn.disabled = false;
    }

    if (savedRecord) {
      savedWishes = [savedRecord, ...savedWishes.filter((w) => w.id !== savedRecord.id)];
      syncSavedWishesUI();
      currentKeepsakeIdx = 0;
      wishTextarea.value = "";
      wishCharCount.textContent = "0/600";
      renderKeepsakeCard();
      setWishStep("keepsake");
      showToast(toastMsg);

      if (scene.state === "hub") {
        scene.triggerCelebrationBurst();
      }
      if (window.birthdayAudio) {
        window.birthdayAudio.playGiftOpenChime();
      }
    }
  }

  // Wish & Camera Event Bindings
  openWishBtn.addEventListener("click", () => openWishModal("write"));
  openKeepsakeBtn.addEventListener("click", () => openWishModal("keepsake"));
  closeWishBtn.addEventListener("click", closeWishModal);
  wishModal.addEventListener("click", (e) => {
    if (e.target === wishModal) closeWishModal();
  });

  wishTextarea.addEventListener("input", () => {
    wishCharCount.textContent = `${wishTextarea.value.length}/600`;
    if (wishValidationMsg.textContent) wishValidationMsg.textContent = "";
  });

  wishToCameraBtn.addEventListener("click", () => {
    const text = wishTextarea.value.trim();
    if (!text) {
      wishValidationMsg.textContent = "Tuliskan harapanmu terlebih dahulu.";
      wishTextarea.classList.remove("shake");
      void wishTextarea.offsetWidth;
      wishTextarea.classList.add("shake");
      wishTextarea.focus();
      return;
    }
    currentWishText = text;
    cameraWishSnippet.textContent = `"${currentWishText}"`;
    setWishStep("camera");
    startCameraStream(cameraFacingMode);
  });

  viewSavedWishesFromWriteBtn.addEventListener("click", () => {
    if (savedWishes.length > 0) {
      currentKeepsakeIdx = 0;
      renderKeepsakeCard();
      setWishStep("keepsake");
    }
  });

  cameraBackBtn.addEventListener("click", () => {
    setWishStep("write");
    wishTextarea.focus();
  });

  captureShutterBtn.addEventListener("click", captureFromLiveVideo);

  switchCameraBtn.addEventListener("click", () => {
    const nextFacing = cameraFacingMode === "user" ? "environment" : "user";
    startCameraStream(nextFacing);
  });

  cameraFileInput.addEventListener("change", async (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    try {
      capturedPhotoDataUrl = await compressImageToJpeg(file, 1080, 0.85);
      cameraFileInput.value = "";
      stopCameraStream();
      showPreviewStep();
    } catch (_) {
      showToast("Foto tidak dapat dibaca. Pilih file gambar lain.");
    }
  });

  // Keyboard support for custom file upload label
  document.querySelectorAll('label[for][tabindex="0"]').forEach((lbl) => {
    lbl.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const target = document.getElementById(lbl.getAttribute("for"));
        if (target) target.click();
      }
    });
  });

  retakePhotoBtn.addEventListener("click", () => {
    setWishStep("camera");
    startCameraStream(cameraFacingMode);
  });

  saveWishBtn.addEventListener("click", handleSaveWish);

  prevKeepsakeBtn.addEventListener("click", () => {
    currentKeepsakeIdx -= 1;
    renderKeepsakeCard();
  });

  nextKeepsakeBtn.addEventListener("click", () => {
    currentKeepsakeIdx += 1;
    renderKeepsakeCard();
  });

  let keepsakeTouchStartX = 0;
  keepsakePolaroidCard.addEventListener(
    "touchstart",
    (e) => {
      keepsakeTouchStartX = e.changedTouches[0].clientX;
    },
    { passive: true }
  );
  keepsakePolaroidCard.addEventListener(
    "touchend",
    (e) => {
      if (savedWishes.length <= 1) return;
      const dx = e.changedTouches[0].clientX - keepsakeTouchStartX;
      if (Math.abs(dx) > 40) {
        currentKeepsakeIdx += dx < 0 ? 1 : -1;
        renderKeepsakeCard();
      }
    },
    { passive: true }
  );

  writeAnotherWishBtn.addEventListener("click", () => {
    currentWishText = "";
    capturedPhotoDataUrl = "";
    wishTextarea.value = "";
    wishCharCount.textContent = "0/600";
    setWishStep("write");
    setTimeout(() => wishTextarea.focus(), 100);
  });

  doneKeepsakeBtn.addEventListener("click", closeWishModal);

  document.addEventListener("visibilitychange", () => {
    if (document.hidden && cameraStream) {
      stopCameraStream();
    }
  });
  window.addEventListener("beforeunload", stopCameraStream);

  initSavedWishes();

  // =========================================================================
  // BUILT-IN CUSTOMIZER DRAWER
  // =========================================================================
  function renderDraftPhotoList() {
    cfgPhotoList.innerHTML = "";
    draftPhotos.forEach((p, idx) => {
      const row = document.createElement("div");
      row.className = "cfg-photo-item";

      const thumb = document.createElement("img");
      thumb.src = p.src && p.src.trim() ? p.src : createMemoryArtwork(p, idx);
      thumb.alt = p.caption || `Foto ${idx + 1}`;

      const capInput = document.createElement("input");
      capInput.type = "text";
      capInput.value = p.caption || "";
      capInput.placeholder = `Keterangan foto ${idx + 1}`;
      capInput.setAttribute("aria-label", `Keterangan foto ${idx + 1}`);
      capInput.addEventListener("input", () => {
        draftPhotos[idx].caption = capInput.value;
      });

      const delBtn = document.createElement("button");
      delBtn.type = "button";
      delBtn.className = "cfg-photo-remove";
      delBtn.textContent = "×";
      delBtn.title = "Hapus foto";
      delBtn.setAttribute("aria-label", `Hapus foto ${idx + 1}`);
      delBtn.addEventListener("click", () => {
        if (draftPhotos.length <= 1) return;
        draftPhotos.splice(idx, 1);
        renderDraftPhotoList();
      });

      row.appendChild(thumb);
      row.appendChild(capInput);
      row.appendChild(delBtn);
      cfgPhotoList.appendChild(row);
    });
  }

  function isDesktopEditable() {
    const isTouchOnly =
      typeof window.matchMedia === "function" &&
      window.matchMedia("(hover: none) and (pointer: coarse)").matches;
    return window.innerWidth > 900 && !isTouchOnly;
  }

  function openCustomizeModal() {
    if (!isDesktopEditable()) return;
    cfgRecipientName.value = config.recipientName || "";
    cfgRecipientShort.value = config.recipientShortName || "";
    cfgSenderName.value = config.senderName || "";
    cfgParticleWords.value = (config.particleWords || []).join(", ");
    cfgIntroTagline.value = config.introTagline || "";
    cfgLetterBody.value = (config.letterParagraphs || []).join("\n\n");
    draftPhotos = deepClone(config.photos || window.DEFAULT_BIRTHDAY_CONFIG.photos || []);
    renderDraftPhotoList();
    customizeModal.classList.remove("hidden");
  }

  function closeCustomizeModal() {
    customizeModal.classList.add("hidden");
  }

  function closeAllModals() {
    closeLightbox(true);
    closeLetterModal();
    closeWishModal();
    closeCustomizeModal();
  }

  customizeBtn.addEventListener("click", openCustomizeModal);
  window.addEventListener("resize", () => {
    if (!isDesktopEditable() && !customizeModal.classList.contains("hidden")) {
      closeCustomizeModal();
    }
  });
  closeCustomizeBtn.addEventListener("click", closeCustomizeModal);
  customizeModal.addEventListener("click", (e) => {
    if (e.target === customizeModal) closeCustomizeModal();
  });

  cfgPhotoUpload.addEventListener("change", async (e) => {
    const files = Array.from(e.target.files || []);
    if (!files.length) return;
    const allDefault = draftPhotos.every((p) => !p.src);
    if (allDefault) draftPhotos = [];

    for (const file of files) {
      try {
        const dataUrl = await compressImageToJpeg(file, 760, 0.84);
        const baseName = file.name.replace(/\.[^.]+$/, "").replace(/[_-]+/g, " ");
        draftPhotos.push({
          src: dataUrl,
          caption: baseName || "Momen Spesial",
          theme: "starlight",
          subtitle: ""
        });
      } catch (_) {}
    }
    cfgPhotoUpload.value = "";
    renderDraftPhotoList();
  });

  customizeForm.addEventListener("submit", (e) => {
    e.preventDefault();
    const recName = cfgRecipientName.value.trim() || "Fredericha Imanuella";
    const recShort = cfgRecipientShort.value.trim() || recName.split(" ")[0];
    const sender = cfgSenderName.value.trim() || "Putra";
    const words = cfgParticleWords.value
      .split(",")
      .map((s) => s.trim().toUpperCase())
      .filter(Boolean);
    const paragraphs = cfgLetterBody.value
      .split(/\n\s*\n/)
      .map((s) => s.trim())
      .filter(Boolean);

    const updated = {
      ...config,
      recipientName: recName,
      recipientShortName: recShort,
      senderName: sender,
      introTagline: cfgIntroTagline.value.trim() || config.introTagline,
      particleWords: words.length
        ? words
        : ["HAPPY", "BIRTHDAY", "AND", "MERRY", "CHRISTMAS", "MY LOVE"],
      hubSubtitle: `Untuk ${recShort} dari ${sender}`,
      letterGreeting: `Untuk ${recName} (${recShort}),`,
      letterParagraphs: paragraphs.length ? paragraphs : config.letterParagraphs,
      letterSignOffName: sender,
      photos: draftPhotos
    };

    saveConfig(updated);
    applyConfigToDOM();
    closeCustomizeModal();
  });

  resetConfigBtn.addEventListener("click", () => {
    try {
      localStorage.removeItem(STORAGE_KEY);
    } catch (_) {}
    config = deepClone(window.DEFAULT_BIRTHDAY_CONFIG);
    applyConfigToDOM();
    closeCustomizeModal();
  });

  // Keyboard shortcuts
  window.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      closeAllModals();
    } else if (!photoLightbox.classList.contains("hidden")) {
      if (e.key === "ArrowLeft") stepPhoto(-1);
      if (e.key === "ArrowRight") stepPhoto(1);
    } else if (!wishModal.classList.contains("hidden") && wishStep === "keepsake" && savedWishes.length > 1) {
      if (e.key === "ArrowLeft") {
        currentKeepsakeIdx -= 1;
        renderKeepsakeCard();
      } else if (e.key === "ArrowRight") {
        currentKeepsakeIdx += 1;
        renderKeepsakeCard();
      }
    }
  });
})();
