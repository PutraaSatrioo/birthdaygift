/**
 * 3D Cosmic Galaxy Particle Engine for Birthday & Christmas Digital Gift
 * Renders:
 *  - Rich deep-space Milky Way nebula clouds + subtle upper-sky aurora ribbons
 *  - Multi-layered twinkling stars + 4-point hero stars + delicate shooting stars
 *  - Dense white/silver & cosmic glitter 3D swirling floor with expanding stardust ripples
 *  - Gentle layered falling snowflakes (distant + soft closer bokeh) across ALL scenes
 *  - Solid directionally-lit 3D red & gold gift box with ribbon bands, 3D bow, contact glow/shadow,
 *    vertical light beam, smooth camera zoom-in on tap, and tumbling lid pop-off fly-away
 *  - Tall smooth-cone 3D Christmas Tree of dense glowing cyan/mint-white continuous helical spiral rings,
 *    small crisp gold star topper, restrained subtle ornaments, and rising stardust fireflies
 *  - Horizontal drag rotation + vertical drag camera pitch tilt (-0.10..+0.30 rad) with gentle spring-back
 *  - Public `getTreeRotationState()`, `projectPoint()`, `addDragImpulse()`, `addPitchImpulse()` API
 *  - Mobile-safe intro particle words that gather smoothly and fall away like drifting snow
 */
class CosmicBirthdayScene {
  constructor(canvas, callbacks = {}) {
    this.canvas = canvas;
    this.ctx = canvas.getContext("2d");
    this.callbacks = callbacks;

    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = this.width < 768 || Math.min(this.width, this.height) < 600;
    this.dpr = this.isMobile
      ? Math.min(window.devicePixelRatio || 1, 1.75)
      : Math.min(window.devicePixelRatio || 1, 2);

    // Scene state: 'gift' | 'opening' | 'cake_intro' | 'hub'
    this.state = "gift";
    this.time = 0;
    this.stateTime = 0;
    this.lastFrame = performance.now();

    // Ambiance pulse (0..1)
    this.ambiance = 0.22;

    // Pointer parallax, hover & interactive drag (horizontal spin + vertical pitch tilt)
    this.pointer = { x: 0, y: 0, targetX: 0, targetY: 0, rawX: -999, rawY: -999 };
    this.giftScreenBounds = { x: 0, y: 0, r: 120 };
    this.cakeScreenBounds = { x: 0, y: 0, r: 155 };
    this.centerpieceScreenBounds = this.cakeScreenBounds;
    this.isHoveringGift = false;

    // Tree world metrics (shared via getTreeRotationState().treeMetrics)
    this.treeMetrics = {
      yBase: 140,
      yTop: -216,
      maxRadius: 130
    };

    // Tree rotation, smooth spin slowdown multiplier, camera pitch tilt + coupled vertical pan, gift zoom
    this.treeAngle = 0;
    this.spinMultiplier = 1.0;
    this.spinMultStart = 1.0;
    this.spinMultTarget = 1.0;
    this.spinMultElapsed = 0;
    this.spinMultDuration = 0;

    this.defaultPitch = -0.14;
    this.minPitchOffset = -0.30;
    this.maxPitchOffset = 0.30;
    this.maxVerticalPan = 60; // coupled world-unit vertical camera pan at +/-0.30 rad
    this.pitchOffset = 0;
    this.pitchTarget = 0;
    this._lastPitchImpulseAt = 0;
    this.cameraZoom = 1.0;

    this.dragState = {
      active: false,
      pointerId: null,
      lastX: 0,
      lastY: 0,
      totalDist: 0,
      velocity: 0,
      suppressClickUntil: 0
    };

    // Camera settings (keeps camera above gift box for lit top face; cranes anchor smoothly to tall tree)
    this.fov = 640;
    this.camZ = 570;
    this.giftCamY = -52;
    this.treeCamY = -46;
    this.camY = this.giftCamY;
    this.giftAnchorY = this.isMobile ? 0.40 : 0.34;
    this.treeAnchorY = 0.58;
    this.anchorY = this.giftAnchorY;
    this._boundProjectPoint = this.projectPoint.bind(this);

    // Visual transition amounts (0..1)
    this.haloAlpha = 0;
    this.cakeReveal = 0;
    this.giftAlpha = 1;
    this.lightBeamIntensity = 0;

    // Particle words config
    this.words = ["HAPPY", "BIRTHDAY", "AND", "MERRY", "CHRISTMAS", "MY LOVE"];
    this.currentWordIndex = -1;
    this.wordTimer = 0;
    this.wordDuration = 2.65;
    this.wordDetached = false;
    this.midIntroFired = false;
    this.introCompleteFired = false;

    // Pre-rendered glow sprites & soft nebula cloud textures
    this.sprites = this._createGlowSprites();
    this.nebulaSprites = this._createNebulaSprites();

    // Scene collections
    this.nebulaClouds = [];
    this.bgStars = [];
    this.heroStars = [];
    this.shootingStars = [];
    this.floorParticles = [];
    this.floorRipples = [];
    this.snowflakes = [];
    this.treeParticles = [];
    this.tinselParticles = [];
    this.fairyLights = [];
    this.baseSnowParticles = [];
    this.ornaments = [];
    this.fireflies = [];
    this.burstParticles = [];
    this.textParticles = [];
    this.fallingWordParticles = [];

    this._initSceneData();
    this.resize();
    this._bindEvents();
    this._loop = this._loop.bind(this);
    requestAnimationFrame(this._loop);
  }

  setWords(words) {
    if (Array.isArray(words) && words.length > 0) {
      this.words = words.map((w) => String(w).trim().toUpperCase()).filter(Boolean);
    }
    if (this.words.length === 0) {
      this.words = ["HAPPY", "BIRTHDAY", "AND", "MERRY", "CHRISTMAS", "MY LOVE"];
    }
  }

  resetToGift() {
    this.state = "gift";
    this.stateTime = 0;
    this.giftAlpha = 1;
    this.cakeReveal = 0;
    this.haloAlpha = 0;
    this.lightBeamIntensity = 0;
    this.cameraZoom = 1.0;
    this.camY = this.giftCamY;
    this.anchorY = this.giftAnchorY;
    this.pitchOffset = 0;
    this.pitchTarget = 0;
    this.spinMultiplier = 1.0;
    this.spinMultStart = 1.0;
    this.spinMultTarget = 1.0;
    this.spinMultElapsed = 0;
    this.spinMultDuration = 0;
    this.currentWordIndex = -1;
    this.wordTimer = 0;
    this.wordDetached = false;
    this.midIntroFired = false;
    this.introCompleteFired = false;
    this.dragState.velocity = 0;
    this.dragState.active = false;
    this.burstParticles = [];
    this.fallingWordParticles = [];
    this.textParticles.forEach((p) => {
      p.alpha = 0;
      p.active = false;
    });
  }

  openGift() {
    if (this.state !== "gift") return;
    this.state = "opening";
    this.stateTime = 0;
    this._lidBurstSpawned = false;
    this._spawnFloorRipple(true);
  }

  triggerCelebrationBurst() {
    this._spawnTreeSparkleBurst(this.isMobile ? 115 : 175);
    this._spawnFloorRipple(true);
    this.dragState.velocity += 0.9;
  }

  /**
   * Spins both the 3D Christmas tree and synced orbiting photos horizontally with smooth inertia.
   */
  addDragImpulse(deltaRadians) {
    if (!Number.isFinite(deltaRadians)) return;
    this.treeAngle += deltaRadians;
    this.dragState.velocity = Math.max(
      -4.5,
      Math.min(4.5, this.dragState.velocity * 0.45 + deltaRadians * 34)
    );
  }

  /**
   * Smoothly eases the ambient auto-rotation speed multiplier toward `value` (1 = default speed)
   * over `durationSec` seconds. Drag inertia stays unaffected; orbiting photos follow automatically.
   */
  setSpinMultiplier(value, durationSec = 1.5) {
    if (!Number.isFinite(value)) return;
    const clamped = Math.max(0, Math.min(3, value));
    const dur = Number.isFinite(durationSec) ? Math.max(0, durationSec) : 1.5;
    this.spinMultStart = this.spinMultiplier;
    this.spinMultTarget = clamped;
    this.spinMultElapsed = 0;
    this.spinMultDuration = dur;
    if (dur <= 0.001) {
      this.spinMultiplier = clamped;
    }
  }

  /**
   * Tilts camera pitch vertically within [-0.30, +0.30] rad from default, coupled with a
   * vertical camera pan up to +/-60 world units so dragging up shifts noticeably toward the
   * star and sky while dragging down reveals more of the floor. Springs back gently on release.
   */
  addPitchImpulse(deltaRadians) {
    if (!Number.isFinite(deltaRadians)) return;
    const minClamp = this.state === "gift" || this.state === "opening" ? -0.04 : this.minPitchOffset;
    this.pitchTarget = Math.max(minClamp, Math.min(this.maxPitchOffset, this.pitchTarget + deltaRadians));
    this._lastPitchImpulseAt = performance.now();
  }

  /**
   * Projects any 3D world coordinate (x, y, z) using the exact camera, zoom, pitch, coupled pan,
   * and parallax of the tree. Returns { x, y, scale, depth, rz } | null, where `rz > 0` is closer
   * to viewer (in front of tree) and `rz < 0` is behind tree.
   */
  projectPoint(x, y, z) {
    return this._project3D(x, y, z);
  }

  /**
   * Exposes live rotation, pitch, vertical pan, spinMultiplier, ambiance, projection, and world bounds.
   */
  getTreeRotationState() {
    const panScale = this.state === "gift" || this.state === "opening" ? 0.2 : 1.0;
    const panY = (this.pitchOffset / this.maxPitchOffset) * this.maxVerticalPan * panScale;
    return {
      angle: this.treeAngle,
      pitch: this.pitchOffset,
      panY,
      spinMultiplier: this.spinMultiplier,
      ambiance: this.ambiance,
      projectPoint: this._boundProjectPoint,
      treeMetrics: {
        yBase: this.treeMetrics.yBase,
        yTop: this.treeMetrics.yTop,
        maxRadius: this.treeMetrics.maxRadius
      }
    };
  }

  isPointOnGift(clientX, clientY) {
    if (this.state !== "gift") return false;
    if (performance.now() < this.dragState.suppressClickUntil) return false;
    const dx = clientX - this.giftScreenBounds.x;
    const dy = clientY - this.giftScreenBounds.y;
    return Math.hypot(dx, dy) <= this.giftScreenBounds.r * 1.3;
  }

  isPointOnCake(clientX, clientY) {
    if (this.state !== "hub") return false;
    if (performance.now() < this.dragState.suppressClickUntil) return false;
    const b = this.cakeScreenBounds;
    const rx = Math.max(20, b.rx || b.r);
    const ry = Math.max(20, b.ry || b.r);
    const dx = (clientX - b.x) / rx;
    const dy = (clientY - b.y) / ry;
    return dx * dx + dy * dy <= 1.05;
  }

  isPointOnCenterpiece(clientX, clientY) {
    return this.isPointOnCake(clientX, clientY);
  }

  resize() {
    const prevMobile = this.isMobile;
    this.width = window.innerWidth;
    this.height = window.innerHeight;
    this.isMobile = this.width < 768 || Math.min(this.width, this.height) < 600;
    this.dpr = this.isMobile
      ? Math.min(window.devicePixelRatio || 1, 1.75)
      : Math.min(window.devicePixelRatio || 1, 2);

    this.canvas.width = Math.floor(this.width * this.dpr);
    this.canvas.height = Math.floor(this.height * this.dpr);
    this.canvas.style.width = `${this.width}px`;
    this.canvas.style.height = `${this.height}px`;
    this.ctx.setTransform(this.dpr, 0, 0, this.dpr, 0, 0);

    const minDim = Math.min(this.width, this.height);
    if (this.width < 520) {
      this.scaleFactor = Math.max(0.76, Math.min(0.92, this.width / 465));
    } else {
      this.scaleFactor = Math.max(0.76, Math.min(1.14, minDim / 740));
    }

    this.giftAnchorY = this.isMobile ? 0.40 : 0.34;
    if (this.state === "gift") {
      this.anchorY = this.giftAnchorY;
    }

    if (prevMobile !== this.isMobile) {
      this._rebuildResponsiveCollections();
    }

    if (
      this.state === "cake_intro" &&
      !this.wordDetached &&
      this.currentWordIndex >= 0 &&
      this.currentWordIndex < this.words.length
    ) {
      this._sampleWordTargets(this.words[this.currentWordIndex], false);
    }
  }

  _bindEvents() {
    window.addEventListener("resize", () => this.resize());

    window.addEventListener("pointermove", (e) => {
      this.pointer.rawX = e.clientX;
      this.pointer.rawY = e.clientY;
      this.pointer.targetX = (e.clientX / Math.max(1, this.width) - 0.5) * 2;
      this.pointer.targetY = (e.clientY / Math.max(1, this.height) - 0.5) * 2;
      this.isHoveringGift = this.isPointOnGift(e.clientX, e.clientY);

      if (this.dragState.active && e.pointerId === this.dragState.pointerId) {
        const dx = e.clientX - this.dragState.lastX;
        const dy = e.clientY - this.dragState.lastY;
        this.dragState.lastX = e.clientX;
        this.dragState.lastY = e.clientY;
        this.dragState.totalDist += Math.hypot(dx, dy);

        if (this.state === "hub" || this.state === "cake_intro") {
          const rotDelta = dx * (this.isMobile ? 0.0105 : 0.0085);
          this.addDragImpulse(rotDelta);
        }
        // Vertical view pitch tilt + coupled vertical pan on canvas drag
        const pitchDelta = dy * (this.isMobile ? 0.0034 : 0.0028);
        this.addPitchImpulse(pitchDelta);
      }
    });

    this.canvas.addEventListener("pointerdown", (e) => {
      if (this.state === "opening") return;
      this.dragState.active = true;
      this.dragState.pointerId = e.pointerId;
      this.dragState.lastX = e.clientX;
      this.dragState.lastY = e.clientY;
      this.dragState.totalDist = 0;
    });

    const endDrag = (e) => {
      if (!this.dragState.active) return;
      if (e.pointerId !== undefined && e.pointerId !== this.dragState.pointerId) return;
      if (this.dragState.totalDist > 14) {
        this.dragState.suppressClickUntil = performance.now() + 180;
      }
      this.dragState.active = false;
      this.dragState.pointerId = null;
    };

    window.addEventListener("pointerup", endDrag);
    window.addEventListener("pointercancel", endDrag);
  }

  _createGlowSprites() {
    const palette = {
      white: ["rgba(255,255,255,1)", "rgba(235,248,255,0.66)", "rgba(180,220,255,0)"],
      silver: ["rgba(252,254,255,0.96)", "rgba(205,222,244,0.62)", "rgba(130,160,210,0)"],
      ice: ["rgba(235,253,255,0.96)", "rgba(130,225,255,0.62)", "rgba(50,145,255,0)"],
      // Lush emerald-green Christmas foliage sprites (true rich green, zero cyan/white blowout!)
      emeraldDeep: ["rgba(24,132,72,0.96)", "rgba(12,86,46,0.74)", "rgba(5,42,22,0)"],
      emeraldMid: ["rgba(46,188,104,0.96)", "rgba(22,138,74,0.70)", "rgba(8,68,36,0)"],
      emeraldBright: ["rgba(102,232,148,0.94)", "rgba(40,192,108,0.62)", "rgba(12,100,54,0)"],
      mint: ["rgba(176,252,208,0.88)", "rgba(74,220,148,0.52)", "rgba(18,124,78,0)"],
      rubyRed: ["rgba(255,222,228,1)", "rgba(242,46,72,0.82)", "rgba(170,12,34,0)"],
      gold: ["rgba(255,253,235,1)", "rgba(255,216,104,0.78)", "rgba(255,160,30,0)"],
      rose: ["rgba(255,240,248,0.95)", "rgba(255,142,192,0.7)", "rgba(220,65,135,0)"],
      champagne: ["rgba(255,251,240,0.96)", "rgba(255,226,172,0.68)", "rgba(224,168,90,0)"],
      lavender: ["rgba(248,242,255,0.92)", "rgba(190,152,255,0.64)", "rgba(125,75,240,0)"],
      snow: ["rgba(255,255,255,0.98)", "rgba(226,244,255,0.64)", "rgba(175,215,255,0)"],
      snowBokeh: ["rgba(255,255,255,0.56)", "rgba(220,240,255,0.32)", "rgba(175,210,255,0)"]
    };

    const sprites = {};
    Object.keys(palette).forEach((key) => {
      const size = key === "snowBokeh" ? 64 : 48;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const c = off.getContext("2d");
      const half = size / 2;
      const grad = c.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, palette[key][0]);
      grad.addColorStop(key === "snowBokeh" ? 0.45 : 0.28, palette[key][1]);
      grad.addColorStop(1, palette[key][2]);
      c.fillStyle = grad;
      c.fillRect(0, 0, size, size);
      sprites[key] = off;
    });
    return sprites;
  }

  _createNebulaSprites() {
    const tones = {
      violet: ["rgba(91, 44, 152, 0.50)", "rgba(91, 44, 152, 0.20)", "rgba(91, 44, 152, 0)"],
      indigo: ["rgba(26, 43, 109, 0.60)", "rgba(26, 43, 109, 0.24)", "rgba(26, 43, 109, 0)"],
      magenta: ["rgba(184, 59, 126, 0.36)", "rgba(184, 59, 126, 0.14)", "rgba(184, 59, 126, 0)"],
      teal: ["rgba(35, 122, 140, 0.48)", "rgba(35, 122, 140, 0.18)", "rgba(35, 122, 140, 0)"],
      goldMist: ["rgba(235, 186, 98, 0.28)", "rgba(218, 156, 72, 0.10)", "rgba(218, 156, 72, 0)"]
    };

    const result = {};
    Object.keys(tones).forEach((key) => {
      const size = 256;
      const off = document.createElement("canvas");
      off.width = size;
      off.height = size;
      const c = off.getContext("2d");
      const half = size / 2;
      const grad = c.createRadialGradient(half, half, 0, half, half, half);
      grad.addColorStop(0, tones[key][0]);
      grad.addColorStop(0.46, tones[key][1]);
      grad.addColorStop(1, tones[key][2]);
      c.fillStyle = grad;
      c.fillRect(0, 0, size, size);
      result[key] = off;
    });
    return result;
  }

  _initSceneData() {
    // 1. Layered Milky Way cosmic nebula clouds
    this.nebulaClouds = [
      { nx: 0.16, ny: 0.22, rx: 0.52, ry: 0.34, rot: -0.32, tone: "indigo", alpha: 0.68, speed: 0.12, phase: 0.2 },
      { nx: 0.32, ny: 0.28, rx: 0.44, ry: 0.28, rot: -0.42, tone: "violet", alpha: 0.52, speed: 0.15, phase: 1.4 },
      { nx: 0.54, ny: 0.34, rx: 0.48, ry: 0.28, rot: -0.28, tone: "magenta", alpha: 0.36, speed: 0.18, phase: 2.3 },
      { nx: 0.76, ny: 0.22, rx: 0.46, ry: 0.30, rot: -0.22, tone: "teal", alpha: 0.48, speed: 0.14, phase: 3.1 },
      { nx: 0.84, ny: 0.46, rx: 0.44, ry: 0.32, rot: -0.35, tone: "violet", alpha: 0.46, speed: 0.13, phase: 4.0 },
      { nx: 0.22, ny: 0.56, rx: 0.42, ry: 0.30, rot: -0.24, tone: "teal", alpha: 0.36, speed: 0.16, phase: 4.8 },
      { nx: 0.48, ny: 0.52, rx: 0.50, ry: 0.34, rot: -0.38, tone: "indigo", alpha: 0.54, speed: 0.11, phase: 5.5 },
      { nx: 0.44, ny: 0.26, rx: 0.36, ry: 0.22, rot: -0.35, tone: "goldMist", alpha: 0.30, speed: 0.19, phase: 2.8 }
    ];

    this.floorRipples = [
      { progress: 0.0, speed: 0.18, hue: "teal", burst: false },
      { progress: 0.34, speed: 0.18, hue: "white", burst: false },
      { progress: 0.68, speed: 0.18, hue: "gold", burst: false }
    ];

    this._rebuildResponsiveCollections();
  }

  _spawnFloorRipple(isBurst = false) {
    if (this.floorRipples.length > 7) return;
    this.floorRipples.push({
      progress: 0,
      speed: isBurst ? 0.42 : 0.2,
      hue: isBurst ? "gold" : "teal",
      burst: isBurst
    });
  }

  _rebuildResponsiveCollections() {
    // 2. Multi-layered twinkling background stars
    const starCount = this.isMobile ? 220 : 360;
    this.bgStars = [];
    for (let i = 0; i < starCount; i++) {
      const layer = i % 3;
      const colorPick = Math.random();
      let sprite = "white";
      if (colorPick > 0.72) sprite = "ice";
      else if (colorPick > 0.58) sprite = "silver";
      else if (colorPick > 0.50) sprite = "lavender";
      else if (colorPick > 0.44) sprite = "champagne";

      this.bgStars.push({
        x: Math.random(),
        y: Math.random() * 0.86,
        size: layer === 0 ? 0.6 + Math.random() * 0.85 : layer === 1 ? 1.05 + Math.random() * 1.15 : 1.65 + Math.random() * 1.35,
        depth: layer === 0 ? 0.4 : layer === 1 ? 0.9 : 1.5,
        phase: Math.random() * Math.PI * 2,
        speed: 0.75 + Math.random() * 2.4,
        sprite,
        alpha: 0.28 + Math.random() * 0.72
      });
    }

    // Hero 4-point sparkling cosmic stars
    const heroCount = this.isMobile ? 12 : 18;
    this.heroStars = [];
    for (let i = 0; i < heroCount; i++) {
      this.heroStars.push({
        x: 0.06 + Math.random() * 0.88,
        y: 0.05 + Math.random() * 0.58,
        size: 4.5 + Math.random() * 5.5,
        phase: Math.random() * Math.PI * 2,
        speed: 1.2 + Math.random() * 1.8,
        tint: i % 3 === 0 ? "rgba(255, 240, 200, 0.88)" : i % 3 === 1 ? "rgba(210, 242, 255, 0.92)" : "rgba(225, 232, 255, 0.86)"
      });
    }

    // 3. Dense white/silver glitter 3D swirling floor (matches reference gift + tree snow/glitter bed!)
    const floorCount = this.isMobile ? 1120 : 1950;
    this.floorParticles = [];
    for (let i = 0; i < floorCount; i++) {
      const u = Math.random();
      // Concentrate rich bright silver/white glitter around the center gift/tree base
      const radius = 18 + Math.pow(u, 0.72) * 580;
      const angle = Math.random() * Math.PI * 2;
      const armOffset = (i % 6) * ((Math.PI * 2) / 6);
      const spiralAngle = angle * 0.72 + armOffset + radius * 0.0078;
      const spreadY = (Math.random() - 0.5) * (9 + radius * 0.028);
      const rPick = Math.random();

      let sprite = "silver";
      if (radius < 165 && rPick < 0.62) sprite = "white";
      else if (rPick < 0.44) sprite = "white";
      else if (rPick < 0.78) sprite = "silver";
      else if (rPick < 0.93) sprite = "ice";
      else sprite = "lavender";

      this.floorParticles.push({
        radius,
        angle: spiralAngle,
        angularSpeed: (0.035 + 0.12 / (1 + radius * 0.006)) * (Math.random() * 0.4 + 0.8),
        y: 146 + spreadY,
        size: radius < 170 ? 1.7 + Math.random() * 2.9 : 1.3 + Math.random() * 2.7,
        phase: Math.random() * Math.PI * 2,
        twinkleSpeed: 2.2 + Math.random() * 3.4,
        sprite
      });
    }

    // 4. Gentle falling luminous snowflakes (148 mobile / 206 desktop, visible in ALL scenes)
    const snowCount = this.isMobile ? 148 : 206;
    this.snowflakes = [];
    for (let i = 0; i < snowCount; i++) {
      const isForeground = i < Math.floor(snowCount * 0.34);
      const depth = isForeground ? 0.75 + Math.random() * 0.55 : 0.25 + Math.random() * 0.45;
      this.snowflakes.push({
        nx: Math.random(),
        ny: Math.random(),
        depth,
        foreground: isForeground,
        size: isForeground ? 4.8 + Math.random() * 5.2 : 2.0 + Math.random() * 2.7,
        fallSpeed: (isForeground ? 0.032 : 0.016) * (0.75 + Math.random() * 0.55),
        swayAmp: (isForeground ? 0.016 : 0.008) * (0.7 + Math.random() * 0.6),
        swayFreq: 0.45 + Math.random() * 0.75,
        driftX: (Math.random() - 0.46) * 0.009,
        phase: Math.random() * Math.PI * 2,
        alpha: isForeground ? 0.42 + Math.random() * 0.42 : 0.35 + Math.random() * 0.48,
        sprite: isForeground && Math.random() > 0.35 ? "snowBokeh" : "snow"
      });
    }

    // 5. Lush Emerald-Green Stacked-Tier Christmas Tree + Rising Fireflies
    this._buildLushEmeraldChristmasTree();
    this._buildRisingFireflies();

    // 6. Pool of particles for morphing sequential intro typography
    const textPoolCount = this.isMobile ? 760 : 1140;
    const prevActive = this.textParticles.length > 0 && this.state === "cake_intro" && !this.wordDetached;
    this.textParticles = [];
    for (let i = 0; i < textPoolCount; i++) {
      this.textParticles.push({
        x: (Math.random() - 0.5) * 600,
        y: -260 + (Math.random() - 0.5) * 140,
        tx: 0,
        ty: -210,
        size: 2.0 + Math.random() * 2.3,
        alpha: 0,
        active: false,
        phase: Math.random() * Math.PI * 2,
        sprite: Math.random() > 0.22 ? "white" : Math.random() > 0.5 ? "ice" : "silver"
      });
    }
    if (prevActive && this.currentWordIndex >= 0 && this.currentWordIndex < this.words.length) {
      this._sampleWordTargets(this.words[this.currentWordIndex], false);
    }
  }

  _buildRisingFireflies() {
    const count = this.isMobile ? 28 : 48;
    this.fireflies = [];
    const sprites = ["gold", "champagne", "emeraldBright", "mint", "white"];
    for (let i = 0; i < count; i++) {
      this.fireflies.push({
        progress: Math.random(),
        riseSpeed: 0.046 + Math.random() * 0.052,
        baseAngle: Math.random() * Math.PI * 2,
        spiralSpeed: (Math.random() > 0.25 ? 1 : -1) * (0.42 + Math.random() * 0.6),
        radiusOffset: 22 + Math.random() * 54,
        wobbleAmp: 5 + Math.random() * 9,
        wobbleFreq: 1.3 + Math.random() * 1.5,
        size: 1.85 + Math.random() * 2.0,
        phase: Math.random() * Math.PI * 2,
        sprite: sprites[i % sprites.length]
      });
    }
  }

  /**
   * Builds a lush, full emerald-green Christmas Tree matching the reference:
   *  - Dense velvety mid/deep emerald foliage particles with lighter mint outer highlights,
   *    sculpted into 9 softly stacked full evergreen tiers
   *  - Bright white/silver snowy tinsel garland spiralling continuously from base to apex
   *  - Small red and white glowing baubles (plus a few warm gold ones)
   *  - Twinkling warm fairy-light sparkles scattered across the green boughs
   *  - Snowy white & silver sparkle base ring
   */
  _buildLushEmeraldChristmasTree() {
    this.treeParticles = [];
    this.tinselParticles = [];
    this.fairyLights = [];
    this.baseSnowParticles = [];
    this.ornaments = [];

    const yBase = this.treeMetrics.yBase; // 140
    const yApex = -198;
    const totalHeight = yBase - yApex; // 338 tall lush tree
    const maxR = this.treeMetrics.maxRadius; // 130 (full, lush silhouette)

    // Helper for the full softly-stacked emerald bough silhouette radius at (hFrac, angle)
    const numTiers = 9;
    const getFoliageRadius = (hFrac, angle) => {
      const tierPos = hFrac * numTiers;
      const tierIdx = Math.min(numTiers - 1, Math.floor(tierPos));
      const localTier = tierPos - tierIdx; // 0 = bottom flared skirt, 1 = soft upper tuck
      // Slightly fuller bell/pine profile than a razor-thin cone
      const coneR = Math.pow(1 - hFrac, 0.88) * maxR + 4.5;
      const tierFlare = 0.78 + 0.28 * Math.pow(1 - localTier, 0.72);
      const branchCount = Math.max(5, Math.round(12 - tierIdx * 0.75));
      const boughLobe = 1 + 0.11 * Math.sin(angle * branchCount + tierIdx * 1.2);
      return coneR * tierFlare * boughLobe;
    };

    // A. Snowy White & Silver Sparkle Base Ring hugging the bottom skirt
    const baseSnowCount = this.isMobile ? 120 : 195;
    for (let i = 0; i < baseSnowCount; i++) {
      const a = (i / baseSnowCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.09;
      const band = Math.random();
      const r = maxR * (0.78 + band * 0.34);
      this.baseSnowParticles.push({
        baseX: Math.cos(a) * r,
        baseY: yBase + 4 + (Math.random() - 0.5) * 9,
        baseZ: Math.sin(a) * r,
        heightFrac: 0,
        size: 2.3 + Math.random() * 2.4,
        sprite: i % 3 === 0 ? "white" : i % 3 === 1 ? "snow" : "silver",
        phase: Math.random() * Math.PI * 2,
        twinkle: 1.8 + Math.random() * 2.4
      });
    }

    // B. Dense Lush Emerald-Green Stacked Foliage (rendered primarily source-over so green stays RICH GREEN!)
    const foliageCount = this.isMobile ? 1320 : 2280;
    for (let i = 0; i < foliageCount; i++) {
      // Area-weighted distribution so upper tiers stay lush without clumping
      const hFrac = 1 - Math.pow(Math.random(), 0.56);
      const angle = Math.random() * Math.PI * 2;
      const maxOuterR = getFoliageRadius(hFrac, angle);

      // Dense outer emerald needle shell + velvety deep pine core
      const isCore = Math.random() < 0.26;
      const radialFill = isCore ? 0.28 + Math.random() * 0.44 : 0.72 + Math.random() * 0.28;
      const r = maxOuterR * radialFill;
      const droop = radialFill * (1 - hFrac * 0.65) * 9.5;
      const y = yBase - hFrac * totalHeight + droop + (Math.random() - 0.5) * 5.2;

      const isOuterTip = !isCore && radialFill > 0.91;
      const rnd = Math.random();
      let sprite;
      let isMintHighlight = false;
      if (isCore) {
        sprite = rnd < 0.72 ? "emeraldDeep" : "emeraldMid";
      } else if (isOuterTip && rnd < 0.42) {
        sprite = rnd < 0.22 ? "mint" : "emeraldBright";
        isMintHighlight = rnd < 0.16;
      } else if (rnd < 0.36) {
        sprite = "emeraldDeep";
      } else if (rnd < 0.78) {
        sprite = "emeraldMid";
      } else {
        sprite = "emeraldBright";
      }

      this.treeParticles.push({
        baseX: Math.cos(angle) * r,
        baseY: y,
        baseZ: Math.sin(angle) * r,
        heightFrac: hFrac,
        size: isCore ? 3.3 + Math.random() * 2.2 : 2.5 + Math.random() * 2.1,
        sprite,
        isMintHighlight,
        phase: Math.random() * Math.PI * 2,
        twinkle: 1.2 + Math.random() * 2.2,
        _proj: null
      });
    }

    // C. Bright White / Silver Snowy Tinsel Garland spiralling continuously from base to apex
    // Two closely braided frosty tinsel strands winding ~7.6 turns right over the emerald tiers
    const tinselStrands = 2;
    const pointsPerTinsel = this.isMobile ? 215 : 350;
    const tinselTurns = 7.6;

    for (let sIdx = 0; sIdx < tinselStrands; sIdx++) {
      const phaseOffset = sIdx * 0.22; // tightly braided lush snowy ribbon
      const yOffset = (sIdx - 0.5) * 4.5;

      for (let i = 0; i < pointsPerTinsel; i++) {
        const u = i / (pointsPerTinsel - 1);
        const hFrac = 0.02 + (1 - Math.pow(1 - u, 0.76)) * 0.95;
        const angle = phaseOffset + hFrac * Math.PI * 2 * tinselTurns;
        const outerR = getFoliageRadius(hFrac, angle);
        const drape = Math.sin(hFrac * Math.PI * 2 * tinselTurns) * 3.6 * (1 - hFrac * 0.5);
        const r = outerR * 1.03 + (Math.random() - 0.5) * 4.5;
        const y = yBase - hFrac * totalHeight + yOffset + drape + (Math.random() - 0.5) * 3.8;

        const rnd = Math.random();
        const sprite = rnd < 0.56 ? "white" : rnd < 0.86 ? "silver" : "snow";

        this.tinselParticles.push({
          baseX: Math.cos(angle) * r,
          baseY: y,
          baseZ: Math.sin(angle) * r,
          heightFrac: hFrac,
          t: hFrac,
          size: 2.35 + Math.random() * 1.85,
          sprite,
          phase: hFrac * Math.PI * 10 + sIdx * 1.7,
          _proj: null
        });
      }
    }

    // D. Twinkling Warm Fairy-Light Sparkles nestled across the emerald tiers
    const fairyCount = this.isMobile ? 96 : 165;
    for (let i = 0; i < fairyCount; i++) {
      const hFrac = 0.04 + (1 - Math.pow(Math.random(), 0.58)) * 0.9;
      const angle = Math.random() * Math.PI * 2;
      const outerR = getFoliageRadius(hFrac, angle) * (0.94 + Math.random() * 0.08);
      const y = yBase - hFrac * totalHeight + (Math.random() - 0.5) * 6;
      this.fairyLights.push({
        baseX: Math.cos(angle) * outerR,
        baseY: y,
        baseZ: Math.sin(angle) * outerR,
        heightFrac: hFrac,
        size: 1.75 + Math.random() * 1.65,
        sprite: i % 3 === 0 ? "champagne" : "gold",
        phase: Math.random() * Math.PI * 2,
        twinkle: 2.4 + Math.random() * 3.6,
        _proj: null
      });
    }

    // E. Small Red & White Glowing Baubles (+ a few Classic Gold ones)
    const ornamentCount = this.isMobile ? 34 : 52;
    const baublePalette = [
      // Red & White lead, with ~1-in-5 classic gold
      { sprite: "rubyRed", core: "#ffd6dc", rim: "#e81938", deep: "#7a0819", flare: "rgba(255, 196, 206, 0.9)" },
      { sprite: "white", core: "#ffffff", rim: "#d8e9fa", deep: "#6d88a8", flare: "rgba(255, 255, 255, 0.92)" },
      { sprite: "rubyRed", core: "#ffd6dc", rim: "#dc1434", deep: "#720617", flare: "rgba(255, 196, 206, 0.9)" },
      { sprite: "white", core: "#ffffff", rim: "#e2effc", deep: "#7490b0", flare: "rgba(255, 255, 255, 0.92)" },
      { sprite: "gold", core: "#fff9d6", rim: "#f0b932", deep: "#7d5308", flare: "rgba(255, 236, 175, 0.9)" }
    ];
    const goldenAngle = Math.PI * (3 - Math.sqrt(5));

    for (let i = 0; i < ornamentCount; i++) {
      const hFrac = 0.06 + (i / ornamentCount) * 0.84;
      const angle = i * goldenAngle * 2.25 + 0.5;
      const outerR = getFoliageRadius(hFrac, angle) * 1.03;
      const y = yBase - hFrac * totalHeight + (Math.random() - 0.5) * 5;
      const tone = baublePalette[i % baublePalette.length];

      this.ornaments.push({
        baseX: Math.cos(angle) * outerR,
        baseY: y,
        baseZ: Math.sin(angle) * outerR,
        heightFrac: hFrac,
        radius: 3.7 + Math.random() * 1.8,
        sprite: tone.sprite,
        core: tone.core,
        rim: tone.rim,
        deep: tone.deep,
        flare: tone.flare,
        hasFlare: i % 3 === 0,
        phase: Math.random() * Math.PI * 2,
        twinkle: 1.7 + Math.random() * 2.1,
        _proj: null
      });
    }
  }

  _spawnGiftBurst(count) {
    const burstSprites = ["white", "silver", "ice", "emeraldBright", "gold", "mint"];
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const spread = 8 + Math.random() * 52;
      const speedY = -(145 + Math.random() * 380);
      const speedR = (Math.random() - 0.5) * 145;
      this.burstParticles.push({
        x: Math.cos(angle) * spread * 0.6,
        y: 65 + (Math.random() - 0.5) * 18,
        z: Math.sin(angle) * spread * 0.6,
        vx: Math.cos(angle) * speedR,
        vy: speedY,
        vz: Math.sin(angle) * speedR,
        life: 0,
        maxLife: 1.45 + Math.random() * 1.35,
        size: 2.3 + Math.random() * 4.4,
        sprite: burstSprites[i % burstSprites.length]
      });
    }
  }

  _spawnTreeSparkleBurst(count) {
    const burstSprites = ["white", "gold", "emeraldBright", "rubyRed", "champagne"];
    for (let i = 0; i < count; i++) {
      const a = Math.random() * Math.PI * 2;
      const elev = (Math.random() - 0.62) * Math.PI;
      const spd = 75 + Math.random() * 225;
      this.burstParticles.push({
        x: (Math.random() - 0.5) * 65,
        y: -35 + (Math.random() - 0.5) * 145,
        z: (Math.random() - 0.5) * 65,
        vx: Math.cos(a) * Math.cos(elev) * spd,
        vy: Math.sin(elev) * spd - 72,
        vz: Math.sin(a) * Math.cos(elev) * spd,
        life: 0,
        maxLife: 1.15 + Math.random() * 1.15,
        size: 2.4 + Math.random() * 3.8,
        sprite: burstSprites[i % burstSprites.length]
      });
    }
  }

  /**
   * Samples target coordinates for a word and scatters active particles smoothly
   * so they gather with eased convergence and shimmer. Never clips on 390px mobile.
   */
  _sampleWordTargets(word, scatterFromAir = true) {
    const off = document.createElement("canvas");
    const w = 1080;
    const h = 210;
    off.width = w;
    off.height = h;
    const c = off.getContext("2d");

    let fontSize = word.length >= 10 ? 104 : word.length >= 8 ? 118 : 134;
    c.font = `800 ${fontSize}px "Plus Jakarta Sans", "Montserrat", "Inter", sans-serif`;
    const measured = c.measureText(word).width;
    const maxCanvasTextW = w - 96;
    if (measured > maxCanvasTextW && measured > 0) {
      fontSize = Math.floor(fontSize * (maxCanvasTextW / measured));
      c.font = `800 ${fontSize}px "Plus Jakarta Sans", "Montserrat", "Inter", sans-serif`;
    }

    c.clearRect(0, 0, w, h);
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillStyle = "#ffffff";
    c.fillText(word, w / 2, h / 2);

    const img = c.getImageData(0, 0, w, h).data;
    const points = [];
    const step = 4;
    let minX = w;
    let maxX = 0;

    for (let y = 0; y < h; y += step) {
      for (let x = 0; x < w; x += step) {
        const alpha = img[(y * w + x) * 4 + 3];
        if (alpha > 128) {
          if (x < minX) minX = x;
          if (x > maxX) maxX = x;
          points.push({ x, y: y - h / 2 });
        }
      }
    }

    for (let i = points.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      const tmp = points[i];
      points[i] = points[j];
      points[j] = tmp;
    }

    const actualSpan = Math.max(120, maxX - minX);
    const centerOffset = points.length > 0 ? (minX + maxX) / 2 : w / 2;

    const safeWidthRatio = this.width < 460 ? 0.84 : this.width < 768 ? 0.82 : 0.76;
    const maxScreenSpan = this.width * safeWidthRatio;
    const maxScaleCap = this.width < 460 ? 0.72 : this.width < 768 ? 0.86 : 1.0;
    const scale = Math.min(maxScaleCap, maxScreenSpan / actualSpan);

    const targetCenterY = Math.max(82, Math.min(138, this.height * 0.145));

    this.textParticles.forEach((p, idx) => {
      if (idx < points.length) {
        const pt = points[idx];
        const tx = this.width / 2 + (pt.x - centerOffset) * scale;
        const ty = targetCenterY + pt.y * scale;
        p.tx = tx;
        p.ty = ty;
        p.active = true;
        if (scatterFromAir) {
          // Gather smoothly from softly drifting scattered snow-dust in the upper sky
          const ang = Math.random() * Math.PI * 2;
          const dist = 36 + Math.random() * Math.min(170, this.width * 0.28);
          p.x = tx + Math.cos(ang) * dist;
          p.y = ty + Math.sin(ang) * dist * 0.55 - 24;
          p.alpha = 0;
        }
      } else {
        p.active = false;
        p.alpha = 0;
      }
    });
  }

  /**
   * Detaches all active particles of the current word into `fallingWordParticles`
   * so they release with staggered delays, drift down like snow with gentle gravity
   * and sinusoidal side sway, shrink & twinkle slightly, and merge into the falling snow.
   */
  _detachCurrentWordAsSnow() {
    const maxFalling = this.isMobile ? 640 : 1050;
    let minY = Infinity;
    let maxY = -Infinity;

    for (let i = 0; i < this.textParticles.length; i++) {
      const p = this.textParticles[i];
      if (!p.active || p.alpha < 0.05) continue;
      if (p.y < minY) minY = p.y;
      if (p.y > maxY) maxY = p.y;
    }
    const spanY = Math.max(12, maxY - minY);

    for (let i = 0; i < this.textParticles.length; i++) {
      const p = this.textParticles[i];
      if (!p.active || p.alpha < 0.05) continue;

      // Slight bottom-to-top stagger + organic randomness so letters dissolve naturally like snow
      const verticalBias = 1 - Math.max(0, Math.min(1, (p.y - minY) / spanY));
      const delay = verticalBias * 0.22 + Math.random() * 0.28;

      this.fallingWordParticles.push({
        x: p.x,
        y: p.y,
        vx: (Math.random() - 0.5) * 18,
        vy: 8 + Math.random() * 20,
        gravity: 34 + Math.random() * 34,
        maxVy: 68 + Math.random() * 54,
        swayAmp: 12 + Math.random() * 22,
        swayFreq: 1.3 + Math.random() * 1.5,
        phase: Math.random() * Math.PI * 2,
        delay,
        age: 0,
        maxAge: 1.9 + Math.random() * 1.15,
        size: p.size,
        alpha: p.alpha,
        sprite: Math.random() > 0.35 ? "snow" : p.sprite
      });

      p.active = false;
      p.alpha = 0;
    }

    if (this.fallingWordParticles.length > maxFalling) {
      this.fallingWordParticles.splice(0, this.fallingWordParticles.length - maxFalling);
    }
  }

  _getAmbianceLevel() {
    if (window.birthdayAudio && typeof window.birthdayAudio.getAmbianceLevel === "function") {
      const v = window.birthdayAudio.getAmbianceLevel();
      if (Number.isFinite(v)) return Math.max(0, Math.min(1, v));
    }
    return 0.2 + 0.12 * (0.5 + 0.5 * Math.sin(this.time * 0.95));
  }

  _project3D(x, y, z) {
    // Subtle interactive horizontal parallax + vertical camera pitch tilt (-0.30..+0.30 rad)
    // plus coupled vertical camera pan (+/-60 world units) so dragging up shifts noticeably toward the star & sky
    const rotY = this.pointer.x * 0.11;
    const rotX = this.defaultPitch - this.pitchOffset + this.pointer.y * 0.035;
    const panScale = this.state === "gift" || this.state === "opening" ? 0.2 : 1.0;
    const effectiveCamY = this.camY + (this.pitchOffset / this.maxPitchOffset) * this.maxVerticalPan * panScale;

    // Rotate Y
    const cosY = Math.cos(rotY);
    const sinY = Math.sin(rotY);
    const x1 = x * cosY - z * sinY;
    const z1 = x * sinY + z * cosY;

    // Rotate X
    const cosX = Math.cos(rotX);
    const sinX = Math.sin(rotX);
    const y2 = (y - effectiveCamY) * cosX - z1 * sinX;
    const z2 = (y - effectiveCamY) * sinX + z1 * cosX;

    const depth = z2 + this.camZ;
    if (depth <= 20) return null;

    const centerDepth = -effectiveCamY * sinX + this.camZ;
    const rz = centerDepth - depth;

    const pScale = (this.fov * this.scaleFactor * this.cameraZoom) / depth;
    return {
      x: this.width / 2 + x1 * pScale,
      y: this.height * this.anchorY + y2 * pScale,
      scale: pScale,
      depth,
      rz
    };
  }

  _easeInOutCubic(t) {
    const c = Math.max(0, Math.min(1, t));
    return c < 0.5 ? 4 * c * c * c : 1 - Math.pow(-2 * c + 2, 3) / 2;
  }

  _update(dt) {
    this.time += dt;
    this.stateTime += dt;
    this.ambiance = this._getAmbianceLevel();

    // Smooth pointer lerp
    this.pointer.x += (this.pointer.targetX - this.pointer.x) * Math.min(1, dt * 4.5);
    this.pointer.y += (this.pointer.targetY - this.pointer.y) * Math.min(1, dt * 4.5);

    // Smooth vertical pitch easing + gentle spring-back to default after release
    const activelyTilting =
      this.dragState.active || performance.now() - this._lastPitchImpulseAt < 160;
    if (activelyTilting) {
      this.pitchOffset += (this.pitchTarget - this.pitchOffset) * (1 - Math.exp(-dt * 14));
    } else {
      this.pitchTarget *= Math.exp(-dt * 2.2);
      if (Math.abs(this.pitchTarget) < 0.0005) this.pitchTarget = 0;
      this.pitchOffset += (this.pitchTarget - this.pitchOffset) * (1 - Math.exp(-dt * 4.8));
      if (Math.abs(this.pitchOffset) < 0.0005 && this.pitchTarget === 0) this.pitchOffset = 0;
    }

    // Smoothly ease ambient rotation slowdown multiplier (setSpinMultiplier)
    if (this.spinMultDuration > 0 && this.spinMultElapsed < this.spinMultDuration) {
      this.spinMultElapsed = Math.min(this.spinMultDuration, this.spinMultElapsed + dt);
      const t = this.spinMultElapsed / this.spinMultDuration;
      const eased = this._easeInOutCubic(t);
      this.spinMultiplier = this.spinMultStart + (this.spinMultTarget - this.spinMultStart) * eased;
    } else {
      this.spinMultiplier = this.spinMultTarget;
    }

    // Dynamic ambiance-driven Christmas Tree rotation (scaled by spinMultiplier) + unaffected drag inertia
    const cosmicBreath = 0.5 + 0.5 * Math.sin(this.time * 0.65);
    const ambianceSpinSpeed = (0.22 + this.ambiance * 0.42 + cosmicBreath * 0.08) * this.spinMultiplier;
    if (!this.dragState.active) {
      this.treeAngle += (ambianceSpinSpeed + this.dragState.velocity) * dt;
      this.dragState.velocity *= Math.exp(-dt * 2.5);
      if (Math.abs(this.dragState.velocity) < 0.002) this.dragState.velocity = 0;
    }

    // Expanding luminous floor ripples
    for (let i = this.floorRipples.length - 1; i >= 0; i--) {
      const rp = this.floorRipples[i];
      rp.progress += rp.speed * (0.85 + this.ambiance * 0.35) * dt;
      if (rp.progress >= 1) {
        if (rp.burst) {
          this.floorRipples.splice(i, 1);
        } else {
          rp.progress -= 1;
        }
      }
    }

    // Spiraling ascending fireflies around the Christmas tree
    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i];
      ff.progress += ff.riseSpeed * (0.85 + this.ambiance * 0.55) * dt;
      if (ff.progress >= 1) {
        ff.progress -= 1;
        ff.baseAngle = Math.random() * Math.PI * 2;
      }
    }

    // Gentle falling snowflakes across ALL scenes
    const windBias = this.pointer.x * 0.008 + Math.sin(this.time * 0.35) * 0.004;
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      f.ny += f.fallSpeed * dt;
      f.nx += (f.driftX + windBias * f.depth) * dt;
      if (f.ny > 1.04) {
        f.ny = -0.04;
        f.nx = Math.random();
      }
      if (f.nx < -0.05) f.nx += 1.1;
      if (f.nx > 1.05) f.nx -= 1.1;
    }

    // Random delicate cosmic shooting stars
    if (Math.random() < dt * 0.36 && this.shootingStars.length < 3) {
      const warm = Math.random() > 0.68;
      this.shootingStars.push({
        x: Math.random() * this.width * 0.84 + this.width * 0.08,
        y: Math.random() * this.height * 0.36,
        vx: (Math.random() > 0.5 ? 1 : -1) * (310 + Math.random() * 250),
        vy: 85 + Math.random() * 115,
        life: 0,
        maxLife: 0.75 + Math.random() * 0.5,
        warm
      });
    }

    for (let i = this.shootingStars.length - 1; i >= 0; i--) {
      const s = this.shootingStars[i];
      s.life += dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      if (s.life >= s.maxLife) this.shootingStars.splice(i, 1);
    }

    // Update burst particles
    for (let i = this.burstParticles.length - 1; i >= 0; i--) {
      const b = this.burstParticles[i];
      b.life += dt;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.z += b.vz * dt;
      b.vy += 88 * dt;
      b.vx *= 0.985;
      b.vz *= 0.985;
      if (b.life >= b.maxLife) {
        this.burstParticles.splice(i, 1);
      }
    }

    // Update falling snow-dissolved word particles
    for (let i = this.fallingWordParticles.length - 1; i >= 0; i--) {
      const fp = this.fallingWordParticles[i];
      if (fp.delay > 0) {
        fp.delay -= dt;
        // Subtle pre-release shimmer float
        fp.y += 4 * dt;
        continue;
      }
      fp.age += dt;
      if (fp.age >= fp.maxAge || fp.y > this.height + 24) {
        this.fallingWordParticles.splice(i, 1);
        continue;
      }
      fp.vy = Math.min(fp.maxVy, fp.vy + fp.gravity * dt);
      const swayVx = Math.cos(this.time * fp.swayFreq + fp.phase) * fp.swayAmp;
      fp.x += (fp.vx + swayVx) * dt;
      fp.y += fp.vy * dt;
      fp.vx *= Math.exp(-dt * 1.4);
    }

    // State machine
    if (this.state === "gift") {
      this.cameraZoom += (1.0 - this.cameraZoom) * Math.min(1, dt * 5);
      this.camY += (this.giftCamY - this.camY) * Math.min(1, dt * 6);
      this.anchorY += (this.giftAnchorY - this.anchorY) * Math.min(1, dt * 6);
    } else if (this.state === "opening") {
      // Phase 1 (0..0.60s): Smoothly zoom camera in toward centered box (1.0 -> 1.25x, ease-in-out)
      // Compensate anchorY subtly during zoom so the box stays laser-centered vertically
      const zoomAnchorComp = this.isMobile ? 0.16 : 0.22;
      if (this.stateTime < 0.6) {
        const zP = this._easeInOutCubic(this.stateTime / 0.6);
        this.cameraZoom = 1.0 + 0.25 * zP;
        this.camY = this.giftCamY;
        this.anchorY = this.giftAnchorY - (this.cameraZoom - 1.0) * zoomAnchorComp;
        this.lightBeamIntensity = 0.12 + 0.28 * zP;
      } else if (this.stateTime < 1.65) {
        // Phase 2 (0.60..1.65s): Lid pops off & tumbles up-left while light burst erupts!
        this.cameraZoom = 1.25;
        this.camY = this.giftCamY;
        this.anchorY = this.giftAnchorY - 0.25 * zoomAnchorComp;
        if (!this._lidBurstSpawned) {
          this._lidBurstSpawned = true;
          this._spawnGiftBurst(this.isMobile ? 250 : 380);
          this._spawnFloorRipple(true);
        }
        const p = (this.stateTime - 0.6) / 1.05;
        this.lightBeamIntensity = 0.4 + Math.sin(Math.min(1, p * 1.15) * Math.PI * 0.5) * 0.95;
        if (Math.random() < dt * (this.isMobile ? 32 : 52)) {
          this._spawnGiftBurst(5);
        }
      } else if (this.stateTime < 2.65) {
        // Phase 3 (1.65..2.65s): Ease camera zoom & vertical anchor smoothly into tall tree framing
        const p = (this.stateTime - 1.65) / 1.0;
        const easeBack = this._easeInOutCubic(p);
        const startAnchor = this.giftAnchorY - 0.25 * zoomAnchorComp;
        this.cameraZoom = 1.25 - 0.25 * easeBack;
        this.camY = this.giftCamY + (this.treeCamY - this.giftCamY) * easeBack;
        this.anchorY = startAnchor + (this.treeAnchorY - startAnchor) * easeBack;
        this.giftAlpha = Math.max(0, 1 - p * 1.45);
        this.lightBeamIntensity = Math.max(0, 1.35 * (1 - p));
        this.cakeReveal = Math.min(1, p * 1.15);
      } else {
        this.cameraZoom = 1.0;
        this.camY = this.treeCamY;
        this.anchorY = this.treeAnchorY;
        this.giftAlpha = 0;
        this.lightBeamIntensity = 0;
        this.cakeReveal = 1;
        this.state = "cake_intro";
        this.stateTime = 0;
        this.currentWordIndex = 0;
        this.wordTimer = 0;
        this.wordDetached = false;
        this._sampleWordTargets(this.words[0], true);
      }
    } else if (this.state === "cake_intro") {
      this.cameraZoom += (1.0 - this.cameraZoom) * Math.min(1, dt * 5);
      this.camY += (this.treeCamY - this.camY) * Math.min(1, dt * 6);
      this.anchorY += (this.treeAnchorY - this.anchorY) * Math.min(1, dt * 6);
      this.cakeReveal = Math.min(1, this.cakeReveal + dt * 1.5);
      this.wordTimer += dt;

      // Trigger orbiting photos partway through the word sequence
      const midTriggerIdx = Math.min(1, this.words.length - 1);
      if (!this.midIntroFired && this.currentWordIndex >= midTriggerIdx && this.wordTimer > 0.7) {
        this.midIntroFired = true;
        if (this.callbacks.onMidIntro) this.callbacks.onMidIntro();
      }

      // Release current word into falling snowflakes ~0.58s before next word gathers
      if (!this.wordDetached && this.wordTimer >= this.wordDuration - 0.58) {
        this.wordDetached = true;
        this._detachCurrentWordAsSnow();
      }

      if (this.wordTimer >= this.wordDuration) {
        this.wordTimer = 0;
        this.currentWordIndex++;
        if (this.currentWordIndex < this.words.length) {
          this.wordDetached = false;
          this._sampleWordTargets(this.words[this.currentWordIndex], true);
        } else {
          this.state = "hub";
          this.stateTime = 0;
          if (!this.midIntroFired) {
            this.midIntroFired = true;
            if (this.callbacks.onMidIntro) this.callbacks.onMidIntro();
          }
          if (!this.introCompleteFired) {
            this.introCompleteFired = true;
            if (this.callbacks.onIntroComplete) this.callbacks.onIntroComplete();
          }
        }
      }
    } else if (this.state === "hub") {
      this.cameraZoom += (1.0 - this.cameraZoom) * Math.min(1, dt * 5);
      this.camY += (this.treeCamY - this.camY) * Math.min(1, dt * 6);
      this.anchorY += (this.treeAnchorY - this.anchorY) * Math.min(1, dt * 6);
      this.cakeReveal = 1;
      this.haloAlpha = Math.min(1, this.haloAlpha + dt * 0.55);
    }

    // Smooth eased convergence for active gathering word particles
    for (let i = 0; i < this.textParticles.length; i++) {
      const p = this.textParticles[i];
      if (this.state === "cake_intro" && p.active && !this.wordDetached) {
        const ease = 1 - Math.exp(-dt * 5.8);
        p.x += (p.tx - p.x) * ease;
        p.y += (p.ty - p.y) * ease;
        p.alpha = Math.min(1, p.alpha + dt * 2.4);
      } else if (p.alpha > 0.005) {
        p.alpha = Math.max(0, p.alpha - dt * 3.0);
      }
    }
  }

  _drawAuroraRibbons() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const amb = this.ambiance;
    const intensity = (0.38 + 0.62 * this.haloAlpha) * (0.85 + amb * 0.32);

    ctx.save();
    ctx.globalCompositeOperation = "screen";

    const ribbons = [
      {
        yBase: h * 0.21,
        amp: h * 0.042,
        freq: 2.2,
        speed: 0.30,
        phase: 0.4,
        height: h * 0.15,
        c0: `rgba(56, 215, 204, ${0.085 * intensity})`,
        c1: `rgba(105, 82, 215, ${0.065 * intensity})`,
        c2: "rgba(0, 0, 0, 0)"
      },
      {
        yBase: h * 0.28,
        amp: h * 0.036,
        freq: 2.7,
        speed: -0.24,
        phase: 2.1,
        height: h * 0.13,
        c0: `rgba(175, 132, 215, ${0.055 * intensity})`,
        c1: `rgba(240, 200, 128, ${0.045 * intensity})`,
        c2: "rgba(0, 0, 0, 0)"
      }
    ];

    const steps = this.isMobile ? 16 : 24;
    for (let rIdx = 0; rIdx < ribbons.length; rIdx++) {
      const rb = ribbons[rIdx];
      const grad = ctx.createLinearGradient(0, rb.yBase - rb.height * 0.4, 0, rb.yBase + rb.height);
      grad.addColorStop(0, "rgba(0, 0, 0, 0)");
      grad.addColorStop(0.32, rb.c0);
      grad.addColorStop(0.66, rb.c1);
      grad.addColorStop(1, rb.c2);

      ctx.fillStyle = grad;
      ctx.beginPath();
      for (let i = 0; i <= steps; i++) {
        const u = i / steps;
        const x = u * w;
        const wave =
          Math.sin(u * Math.PI * rb.freq + this.time * rb.speed + rb.phase) * rb.amp +
          Math.cos(u * Math.PI * 1.4 - this.time * 0.22 + rIdx) * rb.amp * 0.45;
        const y = rb.yBase + wave + this.pointer.y * -8;
        if (i === 0) ctx.moveTo(x, y);
        else ctx.lineTo(x, y);
      }
      for (let i = steps; i >= 0; i--) {
        const u = i / steps;
        const x = u * w;
        const wave =
          Math.sin(u * Math.PI * rb.freq + this.time * rb.speed + rb.phase) * rb.amp +
          Math.cos(u * Math.PI * 1.4 - this.time * 0.22 + rIdx) * rb.amp * 0.45;
        const arch = Math.sin(u * Math.PI);
        const y = rb.yBase + wave + rb.height * (0.45 + 0.55 * arch) + this.pointer.y * -8;
        ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fill();
    }

    ctx.restore();
  }

  _drawStarlightRays(starCenter) {
    if (!starCenter || this.cakeReveal <= 0.05) return;
    const ctx = this.ctx;
    const amb = this.ambiance;
    const strength = this.cakeReveal * (0.4 + 0.6 * this.haloAlpha);
    const rayCount = this.isMobile ? 6 : 8;
    const rayLen =
      Math.min(this.width, this.height) *
      (this.isMobile ? 0.34 : 0.32) *
      this.scaleFactor *
      (0.95 + amb * 0.14);

    ctx.save();
    ctx.translate(starCenter.x, starCenter.y);
    ctx.globalCompositeOperation = "screen";

    for (let i = 0; i < rayCount; i++) {
      const baseAng = (i / rayCount) * Math.PI * 2 + this.time * 0.07;
      const spread = 0.07 + (i % 2) * 0.032;
      const pulse = 0.58 + 0.42 * Math.sin(this.time * 1.2 + i * 1.4);
      const alpha = (0.055 + amb * 0.04) * pulse * strength;

      ctx.save();
      ctx.rotate(baseAng);
      const grad = ctx.createLinearGradient(0, 0, rayLen, 0);
      grad.addColorStop(0, `rgba(255, 242, 198, ${alpha})`);
      grad.addColorStop(
        0.45,
        i % 2 === 0
          ? `rgba(255, 214, 130, ${alpha * 0.52})`
          : `rgba(110, 232, 228, ${alpha * 0.45})`
      );
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(rayLen, -rayLen * spread);
      ctx.lineTo(rayLen, rayLen * spread);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }

    ctx.restore();
  }

  _drawBackground() {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;
    const maxDim = Math.max(w, h);
    const ambPulse = 0.88 + this.ambiance * 0.25;

    // 1. Deep cosmic midnight sky backdrop
    const sky = ctx.createRadialGradient(
      w * 0.5,
      h * 0.38,
      10,
      w * 0.5,
      h * 0.48,
      maxDim * 0.92
    );
    sky.addColorStop(0, "#0e1536");
    sky.addColorStop(0.4, "#060b21");
    sky.addColorStop(0.76, "#030614");
    sky.addColorStop(1, "#010309");
    ctx.fillStyle = sky;
    ctx.fillRect(0, 0, w, h);

    // 2. Soft layered Milky Way nebula clouds
    ctx.save();
    ctx.globalCompositeOperation = "screen";
    for (let i = 0; i < this.nebulaClouds.length; i++) {
      const n = this.nebulaClouds[i];
      const driftX = Math.sin(this.time * n.speed + n.phase) * w * 0.03;
      const driftY = Math.cos(this.time * (n.speed * 0.85) + n.phase) * h * 0.022;
      const breath = 0.84 + 0.16 * Math.sin(this.time * 0.55 + n.phase);

      const cx = n.nx * w + driftX + this.pointer.x * -14;
      const cy = n.ny * h + driftY + this.pointer.y * -10;
      const rw = n.rx * maxDim * (0.96 + this.ambiance * 0.07);
      const rh = n.ry * maxDim * (0.96 + this.ambiance * 0.07);

      ctx.save();
      ctx.translate(cx, cy);
      ctx.rotate(n.rot + Math.sin(this.time * 0.1 + n.phase) * 0.05);
      ctx.globalAlpha = Math.min(0.9, n.alpha * breath * ambPulse);
      ctx.drawImage(this.nebulaSprites[n.tone], -rw / 2, -rh / 2, rw, rh);
      ctx.restore();
    }
    ctx.restore();

    // 2b. Subtle cosmic aurora ribbons
    this._drawAuroraRibbons();

    // 3. Seamless warm golden circular halo + volumetric rays behind tree star topper
    const starHaloCenter = this._project3D(0, this.treeMetrics.yTop, 0);
    if (starHaloCenter && this.cakeReveal > 0.05) {
      this._drawStarlightRays(starHaloCenter);
    }

    if (this.haloAlpha > 0.01 && starHaloCenter) {
      ctx.save();
      ctx.globalCompositeOperation = "screen";

      const baseHaloR = Math.min(w, h) * (this.isMobile ? 0.26 : 0.23) * this.scaleFactor;
      const pulse = 1 + Math.sin(this.time * 1.45) * 0.03 + this.ambiance * 0.05;
      const outerR = baseHaloR * 1.62 * pulse;

      const haloGrad = ctx.createRadialGradient(
        starHaloCenter.x,
        starHaloCenter.y,
        outerR * 0.05,
        starHaloCenter.x,
        starHaloCenter.y,
        outerR
      );
      haloGrad.addColorStop(0, `rgba(255, 240, 188, ${0.22 * this.haloAlpha})`);
      haloGrad.addColorStop(0.28, `rgba(255, 206, 112, ${0.14 * this.haloAlpha})`);
      haloGrad.addColorStop(0.58, `rgba(145, 215, 220, ${0.065 * this.haloAlpha})`);
      haloGrad.addColorStop(1, "rgba(0, 0, 0, 0)");

      ctx.fillStyle = haloGrad;
      ctx.beginPath();
      ctx.arc(starHaloCenter.x, starHaloCenter.y, outerR, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 4. Multi-layered twinkling stars
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < this.bgStars.length; i++) {
      const s = this.bgStars[i];
      const twinkle = 0.42 + 0.58 * Math.sin(this.time * s.speed + s.phase);
      ctx.globalAlpha = s.alpha * twinkle;
      const drawSize = s.size * 3.6;
      const sx = s.x * w + this.pointer.x * -10 * s.depth;
      const sy = s.y * h + this.pointer.y * -7 * s.depth;
      ctx.drawImage(this.sprites[s.sprite], sx - drawSize / 2, sy - drawSize / 2, drawSize, drawSize);
    }

    // Hero 4-point cross-sparkle stars
    for (let i = 0; i < this.heroStars.length; i++) {
      const hs = this.heroStars[i];
      const pulse = 0.35 + 0.65 * Math.pow(0.5 + 0.5 * Math.sin(this.time * hs.speed + hs.phase), 2);
      const sx = hs.x * w + this.pointer.x * -12;
      const sy = hs.y * h + this.pointer.y * -8;
      const arm = hs.size * (0.75 + pulse * 0.55);

      ctx.globalAlpha = 0.25 + pulse * 0.62;
      ctx.strokeStyle = hs.tint;
      ctx.lineWidth = 1.1;
      ctx.beginPath();
      ctx.moveTo(sx - arm, sy);
      ctx.lineTo(sx + arm, sy);
      ctx.moveTo(sx, sy - arm);
      ctx.lineTo(sx, sy + arm);
      ctx.stroke();

      const core = arm * 1.35;
      ctx.drawImage(this.sprites.white, sx - core / 2, sy - core / 2, core, core);
    }

    // 5. Delicate cosmic shooting stars
    for (let i = 0; i < this.shootingStars.length; i++) {
      const st = this.shootingStars[i];
      const p = st.life / st.maxLife;
      const alpha = Math.sin(p * Math.PI) * 0.88;
      ctx.globalAlpha = alpha;
      const tailX = st.x - st.vx * 0.17;
      const tailY = st.y - st.vy * 0.17;
      const grad = ctx.createLinearGradient(st.x, st.y, tailX, tailY);
      grad.addColorStop(0, st.warm ? "rgba(255,248,220,0.98)" : "rgba(255,255,255,0.98)");
      grad.addColorStop(0.45, st.warm ? "rgba(255,205,135,0.45)" : "rgba(170,225,255,0.45)");
      grad.addColorStop(1, "rgba(140,180,255,0)");
      ctx.strokeStyle = grad;
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(st.x, st.y);
      ctx.lineTo(tailX, tailY);
      ctx.stroke();

      const headSize = 11;
      ctx.drawImage(
        st.warm ? this.sprites.gold : this.sprites.white,
        st.x - headSize / 2,
        st.y - headSize / 2,
        headSize,
        headSize
      );
    }
    ctx.restore();
  }

  _drawGalaxyFloor() {
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // Luminous white-silver glitter reflection pool beneath gift / tree
    const centerP = this._project3D(0, 146, 0);
    if (centerP) {
      const poolR = 235 * centerP.scale * (0.96 + this.ambiance * 0.08);
      const poolGrad = ctx.createRadialGradient(
        centerP.x,
        centerP.y,
        4,
        centerP.x,
        centerP.y,
        poolR
      );
      const isGiftStage = this.giftAlpha > 0.1;
      poolGrad.addColorStop(
        0,
        isGiftStage
          ? `rgba(240, 248, 255, ${0.34 * this.giftAlpha + 0.18 * (1 - this.giftAlpha)})`
          : `rgba(185, 245, 255, ${0.22 + this.ambiance * 0.07})`
      );
      poolGrad.addColorStop(0.42, "rgba(135, 185, 235, 0.11)");
      poolGrad.addColorStop(0.75, "rgba(45, 118, 155, 0.045)");
      poolGrad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = poolGrad;
      ctx.beginPath();
      ctx.ellipse(centerP.x, centerP.y, poolR * 1.48, poolR * 0.44, 0, 0, Math.PI * 2);
      ctx.fill();

      // Subtle expanding luminous stardust ripples across the glitter floor
      for (let i = 0; i < this.floorRipples.length; i++) {
        const rp = this.floorRipples[i];
        const ease = 1 - Math.pow(1 - rp.progress, 2);
        const radius = (44 + ease * 330) * centerP.scale;
        const fade = Math.sin(rp.progress * Math.PI) * (rp.burst ? 0.34 : 0.14 + this.ambiance * 0.08);
        if (fade <= 0.005) continue;

        let stroke;
        if (rp.hue === "gold") stroke = `rgba(255, 224, 145, ${fade})`;
        else if (rp.hue === "white") stroke = `rgba(225, 245, 255, ${fade})`;
        else stroke = `rgba(110, 236, 232, ${fade})`;

        ctx.strokeStyle = stroke;
        ctx.lineWidth = (rp.burst ? 2.0 : 1.25) * centerP.scale;
        ctx.beginPath();
        ctx.ellipse(centerP.x, centerP.y, radius * 1.18, radius * 0.3, 0, 0, Math.PI * 2);
        ctx.stroke();
      }
    }

    for (let i = 0; i < this.floorParticles.length; i++) {
      const fp = this.floorParticles[i];
      const ang = fp.angle + this.time * fp.angularSpeed;
      const x = Math.cos(ang) * fp.radius;
      const z = Math.sin(ang) * fp.radius;
      const proj = this._project3D(x, fp.y, z);
      if (!proj) continue;

      const twinkle = 0.48 + 0.52 * Math.sin(this.time * fp.twinkleSpeed + fp.phase);
      const distFade = Math.max(0.08, 1 - fp.radius / 620);
      const drawSize = fp.size * proj.scale * 2.5;
      if (drawSize < 0.7) continue;

      ctx.globalAlpha = twinkle * distFade * 0.92;
      ctx.drawImage(
        this.sprites[fp.sprite],
        proj.x - drawSize / 2,
        proj.y - drawSize / 2,
        drawSize,
        drawSize
      );
    }
    ctx.restore();
  }

  _drawSnowflakes(foregroundLayer) {
    const ctx = this.ctx;
    const w = this.width;
    const h = this.height;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < this.snowflakes.length; i++) {
      const f = this.snowflakes[i];
      if (f.foreground !== foregroundLayer) continue;

      const sway = Math.sin(this.time * f.swayFreq + f.phase) * f.swayAmp * w;
      const sx = f.nx * w + sway + this.pointer.x * -16 * f.depth;
      const sy = f.ny * h + this.pointer.y * -8 * f.depth;

      const edgeFade = Math.min(1, Math.min(f.ny * 10 + 0.35, (1.04 - f.ny) * 10));
      if (edgeFade <= 0.01) continue;

      const twinkle = 0.78 + 0.22 * Math.sin(this.time * 2.1 + f.phase);
      const drawSize = f.size * (this.isMobile ? 2.15 : 2.5);

      ctx.globalAlpha = f.alpha * twinkle * Math.max(0, edgeFade);
      ctx.drawImage(
        this.sprites[f.sprite],
        sx - drawSize / 2,
        sy - drawSize / 2,
        drawSize,
        drawSize
      );
    }
    ctx.restore();
  }

  /**
   * Solid, directionally-lit 3D red & gold gift box matching the reference image:
   * - Properly shaded faces (lighter top, mid front, darker side, subtle specular edge highlights)
   * - Gold ribbon wrapping every visible face + sculpted 3D golden bow
   * - Soft contact shadow + luminous white/silver glitter glow on the floor
   * - Soft vertical celestial spotlight beam above the box
   * - On tap: zooms camera 1.0 -> 1.25x, then pops lid up & to the left tumbling in 3D!
   */
  _draw3DGiftBox() {
    if (this.giftAlpha <= 0.01) return;

    const ctx = this.ctx;
    ctx.save();
    ctx.globalAlpha = this.giftAlpha;

    // Gentle hover in idle, subtle anticipation tremble during zoom-in, grounded when lid pops
    let bobY = Math.sin(this.time * 1.9) * 4.5;
    let shakeX = 0;
    let shakeYaw = 0;

    // Tumbling detached lid transform (after zoom-in completes at t = 0.6s)
    let lidPopped = false;
    let lidOffX = 0;
    let lidOffY = 0;
    let lidOffZ = 0;
    let lidPitch = 0;
    let lidRoll = 0;
    let lidYawExtra = 0;
    let lidAlpha = 1;

    if (this.state === "opening") {
      if (this.stateTime < 0.6) {
        // Subtle anticipation tremble as camera smoothly zooms in
        const ramp = Math.max(0, (this.stateTime - 0.15) / 0.45);
        bobY *= 1 - ramp;
        shakeX = Math.sin(this.time * 48) * 3.2 * ramp;
        shakeYaw = Math.sin(this.time * 42) * 0.045 * ramp;
      } else {
        lidPopped = true;
        bobY = 0;
        const flyT = Math.min(1.4, (this.stateTime - 0.6) / 1.05);
        const easeFly = 1 - Math.pow(1 - Math.min(1, flyT), 2.4);
        // Lid flies up & to the upper-left, tumbling in 3D just like the reference image!
        lidOffX = -170 * easeFly - 35 * flyT;
        lidOffY = -275 * easeFly + 32 * flyT * flyT;
        lidOffZ = -38 * easeFly;
        lidPitch = -0.62 * flyT;
        lidRoll = -0.78 * flyT;
        lidYawExtra = 0.48 * flyT;
        lidAlpha = Math.max(0, 1 - Math.max(0, flyT - 0.85) * 1.8);
      }
    }

    // Three-quarter showcase yaw (~38 deg) with subtle breathing sway
    const boxYaw = 0.66 + Math.sin(this.time * 0.55) * 0.14 + shakeYaw + this.pointer.x * 0.22;
    const hoverScale = this.isHoveringGift && this.state === "gift" ? 1.045 : 1.0;
    const boxBaseY = 92 + bobY; // Box rests snugly on the glitter floor (yBottom = 92 + 52 = 144)

    // Light direction (from upper front-left, normalized; note -y is UP, -z is toward camera)
    const lightDir = { x: -0.34, y: -0.78, z: -0.52 };

    // Rotate a 3D vector by Euler tumble (for detached lid) + world yaw
    const rotateVec = (vx, vy, vz, isLid) => {
      let rx = vx;
      let ry = vy;
      let rz = vz;
      if (isLid && lidPopped) {
        // Roll (Z)
        const cr = Math.cos(lidRoll);
        const sr = Math.sin(lidRoll);
        const x1 = rx * cr - ry * sr;
        const y1 = rx * sr + ry * cr;
        rx = x1;
        ry = y1;
        // Pitch (X)
        const cp = Math.cos(lidPitch);
        const sp = Math.sin(lidPitch);
        const y2 = ry * cp - rz * sp;
        const z2 = ry * sp + rz * cp;
        ry = y2;
        rz = z2;
      }
      const totalYaw = boxYaw + (isLid ? lidYawExtra : 0);
      const cy = Math.cos(totalYaw);
      const sy = Math.sin(totalYaw);
      return {
        x: rx * cy - rz * sy,
        y: ry,
        z: rx * sy + rz * cy
      };
    };

    const projectBoxPoint = (lx, ly, lz, isLid = false) => {
      // For the lid, rotate around the lid's own vertical center (-42) when tumbling
      const pivotY = isLid ? -42 : 0;
      const r = rotateVec(
        lx * hoverScale,
        (ly - pivotY) * hoverScale,
        lz * hoverScale,
        isLid
      );
      const wx = r.x + shakeX + (isLid ? lidOffX : 0);
      const wy = r.y + pivotY * hoverScale + boxBaseY + (isLid ? lidOffY : 0);
      const wz = r.z + (isLid ? lidOffZ : 0);
      return this._project3D(wx, wy, wz);
    };

    // Shade crimson red & metallic gold dynamically from directional light dot product
    const shadeRed = (ndotl) => {
      const t = Math.max(0, Math.min(1, 0.24 + ndotl * 0.76));
      const r = Math.round(138 + t * 114); // 138..252
      const g = Math.round(14 + t * 44);   // 14..58
      const b = Math.round(28 + t * 44);   // 28..72
      return `rgb(${r}, ${g}, ${b})`;
    };

    const shadeGold = (ndotl) => {
      const t = Math.max(0, Math.min(1, 0.28 + ndotl * 0.72));
      const r = Math.round(196 + t * 59); // 196..255
      const g = Math.round(142 + t * 92); // 142..234
      const b = Math.round(24 + t * 108); // 24..132
      return `rgb(${r}, ${g}, ${b})`;
    };

    const drawQuad = (pts, fillStyle, strokeStyle = null, lineWidth = 1) => {
      if (pts.some((p) => !p)) return;
      ctx.beginPath();
      ctx.moveTo(pts[0].x, pts[0].y);
      for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i].x, pts[i].y);
      ctx.closePath();
      ctx.fillStyle = fillStyle;
      ctx.fill();
      if (strokeStyle) {
        ctx.strokeStyle = strokeStyle;
        ctx.lineWidth = lineWidth;
        ctx.stroke();
      }
    };

    const drawSolidBox = (halfW, yTop, yBot, halfD, isLid, glowingTopInterior = false) => {
      const rib = 10.5;
      const eps = 0.55;
      // 6 faces with consistent outward-facing winding order (clockwise on screen = visible)
      const faceDefs = [
        {
          id: "front", // -z face (closer to camera!)
          normal: [0, 0, -1],
          corners: [
            [-halfW, yTop, -halfD],
            [halfW, yTop, -halfD],
            [halfW, yBot, -halfD],
            [-halfW, yBot, -halfD]
          ],
          ribbons: [
            [
              [-rib, yTop, -halfD - eps],
              [rib, yTop, -halfD - eps],
              [rib, yBot, -halfD - eps],
              [-rib, yBot, -halfD - eps]
            ]
          ]
        },
        {
          id: "back", // +z face
          normal: [0, 0, 1],
          corners: [
            [halfW, yTop, halfD],
            [-halfW, yTop, halfD],
            [-halfW, yBot, halfD],
            [halfW, yBot, halfD]
          ],
          ribbons: [
            [
              [rib, yTop, halfD + eps],
              [-rib, yTop, halfD + eps],
              [-rib, yBot, halfD + eps],
              [rib, yBot, halfD + eps]
            ]
          ]
        },
        {
          id: "right", // +x face
          normal: [1, 0, 0],
          corners: [
            [halfW, yTop, -halfD],
            [halfW, yTop, halfD],
            [halfW, yBot, halfD],
            [halfW, yBot, -halfD]
          ],
          ribbons: [
            [
              [halfW + eps, yTop, -rib],
              [halfW + eps, yTop, rib],
              [halfW + eps, yBot, rib],
              [halfW + eps, yBot, -rib]
            ]
          ]
        },
        {
          id: "left", // -x face
          normal: [-1, 0, 0],
          corners: [
            [-halfW, yTop, halfD],
            [-halfW, yTop, -halfD],
            [-halfW, yBot, -halfD],
            [-halfW, yBot, halfD]
          ],
          ribbons: [
            [
              [-halfW - eps, yTop, rib],
              [-halfW - eps, yTop, -rib],
              [-halfW - eps, yBot, -rib],
              [-halfW - eps, yBot, rib]
            ]
          ]
        },
        {
          id: "top", // -y face (UP)
          normal: [0, -1, 0],
          corners: [
            [-halfW, yTop, halfD],
            [halfW, yTop, halfD],
            [halfW, yTop, -halfD],
            [-halfW, yTop, -halfD]
          ],
          ribbons: glowingTopInterior
            ? []
            : [
                [
                  [-rib, yTop - eps, halfD],
                  [rib, yTop - eps, halfD],
                  [rib, yTop - eps, -halfD],
                  [-rib, yTop - eps, -halfD]
                ],
                [
                  [-halfW, yTop - eps, rib],
                  [halfW, yTop - eps, rib],
                  [halfW, yTop - eps, -rib],
                  [-halfW, yTop - eps, -rib]
                ]
              ]
        },
        {
          id: "bottom", // +y face (visible when lid tumbles up in the air!)
          normal: [0, 1, 0],
          corners: [
            [-halfW, yBot, -halfD],
            [halfW, yBot, -halfD],
            [halfW, yBot, halfD],
            [-halfW, yBot, halfD]
          ],
          ribbons: []
        }
      ];

      const projectedFaces = [];
      for (let i = 0; i < faceDefs.length; i++) {
        const fd = faceDefs[i];
        // Never draw lid/box underside while the box is closed & seated on the floor
        if (fd.id === "bottom" && !(isLid && lidPopped)) continue;
        const verts = fd.corners.map((c) => projectBoxPoint(c[0], c[1], c[2], isLid));
        if (verts.some((v) => !v)) continue;

        // Screen-space winding test for exact backface culling at every yaw & tumble angle
        const [p0, p1, p2] = verts;
        const cross = (p1.x - p0.x) * (p2.y - p0.y) - (p1.y - p0.y) * (p2.x - p0.x);
        if (cross <= 0) continue;

        const avgDepth = (verts[0].depth + verts[1].depth + verts[2].depth + verts[3].depth) * 0.25;
        const wn = rotateVec(fd.normal[0], fd.normal[1], fd.normal[2], isLid);
        const ndotl = Math.max(0, wn.x * lightDir.x + wn.y * lightDir.y + wn.z * lightDir.z);

        const ribbonsProj = fd.ribbons.map((rQuad) =>
          rQuad.map((c) => projectBoxPoint(c[0], c[1], c[2], isLid))
        );

        projectedFaces.push({
          id: fd.id,
          verts,
          avgDepth,
          ndotl,
          ribbonsProj
        });
      }

      // Painter's algorithm back-to-front
      projectedFaces.sort((a, b) => b.avgDepth - a.avgDepth);

      for (let i = 0; i < projectedFaces.length; i++) {
        const f = projectedFaces[i];
        let faceFill;
        let edgeStroke = "rgba(255, 224, 224, 0.22)";

        if (f.id === "top" && glowingTopInterior) {
          // Bright luminous white-warm interior when lid pops off (matches reference!)
          faceFill = "#fffdf6";
          edgeStroke = "rgba(255, 255, 255, 0.9)";
        } else if (f.id === "bottom") {
          faceFill = "#5c0916";
          edgeStroke = "rgba(255, 190, 190, 0.14)";
        } else {
          faceFill = shadeRed(f.ndotl);
        }

        drawQuad(f.verts, faceFill, edgeStroke, 1.05);

        const ribFill = shadeGold(f.ndotl);
        for (let r = 0; r < f.ribbonsProj.length; r++) {
          drawQuad(f.ribbonsProj[r], ribFill, "rgba(255, 248, 200, 0.26)", 0.8);
        }
      }
    };

    const centerProj = projectBoxPoint(0, 8, 0, false);
    const floorProj = projectBoxPoint(0, 52, 0, false);
    if (centerProj) {
      this.giftScreenBounds = {
        x: centerProj.x,
        y: centerProj.y,
        r: 82 * centerProj.scale
      };
    }

    // 1. Contact glow + soft grounded shadow on the dense white/silver glitter floor
    if (floorProj) {
      const s = floorProj.scale;
      // Luminous white/silver contact halo right around the box base (matches reference!)
      ctx.save();
      ctx.globalCompositeOperation = "lighter";
      const contactGlow = ctx.createRadialGradient(
        floorProj.x,
        floorProj.y + 4 * s,
        14 * s,
        floorProj.x,
        floorProj.y + 4 * s,
        145 * s
      );
      contactGlow.addColorStop(0, "rgba(255, 255, 255, 0.56)");
      contactGlow.addColorStop(0.38, "rgba(215, 236, 255, 0.28)");
      contactGlow.addColorStop(0.75, "rgba(145, 190, 245, 0.08)");
      contactGlow.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = contactGlow;
      ctx.beginPath();
      ctx.ellipse(floorProj.x, floorProj.y + 4 * s, 145 * s, 44 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();

      // Subtle grounded dark contact shadow directly underneath the cube footprint
      ctx.save();
      const shadowGrad = ctx.createRadialGradient(
        floorProj.x,
        floorProj.y + 3 * s,
        6 * s,
        floorProj.x,
        floorProj.y + 3 * s,
        82 * s
      );
      shadowGrad.addColorStop(0, "rgba(18, 4, 14, 0.58)");
      shadowGrad.addColorStop(0.65, "rgba(18, 4, 14, 0.22)");
      shadowGrad.addColorStop(1, "rgba(18, 4, 14, 0)");
      ctx.fillStyle = shadowGrad;
      ctx.beginPath();
      ctx.ellipse(floorProj.x, floorProj.y + 3 * s, 82 * s, 26 * s, 0, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }

    // 2. Solid Lit Gift Box Base (glowing white interior once lid pops off!)
    drawSolidBox(55, -32, 52, 55, false, lidPopped);

    // 3. Soft vertical spotlight beam rising cleanly from the box top / glowing open interior
    const topCenter = projectBoxPoint(0, -34, 0, false);
    if (topCenter) {
      const idleBeam = 0.24 + 0.06 * Math.sin(this.time * 1.8);
      this._drawVolumetricLightBeam(topCenter, Math.max(idleBeam, this.lightBeamIntensity));
    }

    // 4. Solid Lit Gift Box Lid + 3D Golden Bow (detaches & tumbles up-left on open!)
    if (lidAlpha > 0.01) {
      ctx.save();
      ctx.globalAlpha = this.giftAlpha * lidAlpha;
      drawSolidBox(59.5, -54, -27, 59.5, true, false);

      const bowCenter = projectBoxPoint(0, -56, 0, true);
      if (bowCenter) {
        const s = bowCenter.scale;
        ctx.save();
        ctx.translate(bowCenter.x, bowCenter.y);
        if (lidPopped) ctx.rotate(lidRoll * 0.85);

        const drawLoop = (dirX, tiltY) => {
          ctx.save();
          ctx.beginPath();
          ctx.moveTo(0, 0);
          ctx.bezierCurveTo(
            dirX * 15 * s,
            (-32 + tiltY) * s,
            dirX * 45 * s,
            (-20 + tiltY) * s,
            dirX * 28 * s,
            2 * s
          );
          ctx.bezierCurveTo(dirX * 17 * s, 8 * s, dirX * 7 * s, 4 * s, 0, 0);
          const grad = ctx.createLinearGradient(0, -26 * s, dirX * 34 * s, 6 * s);
          grad.addColorStop(0, "#fff7c8");
          grad.addColorStop(0.55, "#ffd447");
          grad.addColorStop(1, "#cf9310");
          ctx.fillStyle = grad;
          ctx.fill();
          ctx.strokeStyle = "rgba(255, 250, 215, 0.72)";
          ctx.lineWidth = 1.1;
          ctx.stroke();
          ctx.restore();
        };

        drawLoop(-0.85, -7);
        drawLoop(0.85, -7);
        drawLoop(-1.12, 2);
        drawLoop(1.12, 2);

        const knotGrad = ctx.createRadialGradient(-2 * s, -4 * s, 1, 0, 0, 10.5 * s);
        knotGrad.addColorStop(0, "#fffce2");
        knotGrad.addColorStop(0.5, "#ffd84d");
        knotGrad.addColorStop(1, "#c28708");
        ctx.fillStyle = knotGrad;
        ctx.beginPath();
        ctx.ellipse(0, -2 * s, 9 * s, 7 * s, 0, 0, Math.PI * 2);
        ctx.fill();

        ctx.globalCompositeOperation = "lighter";
        const glintSize = (16 + Math.sin(this.time * 4.5) * 5) * s;
        ctx.drawImage(
          this.sprites.gold,
          -glintSize / 2,
          -9 * s - glintSize / 2,
          glintSize,
          glintSize
        );
        ctx.restore();
      }
      ctx.restore();
    }

    ctx.restore();
  }

  _drawVolumetricLightBeam(origin, intensity) {
    if (!origin || intensity <= 0.01) return;
    const ctx = this.ctx;
    const s = origin.scale;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    const beamHeight = this.height * 0.9;
    const topHalfW = (76 + intensity * 68) * s;
    const botHalfW = (34 + intensity * 18) * s;

    // Soft silver-white vertical pillar beam (matches reference gift box!)
    const coneGrad = ctx.createLinearGradient(origin.x, origin.y, origin.x, origin.y - beamHeight);
    coneGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, 0.72 * intensity)})`);
    coneGrad.addColorStop(0.24, `rgba(232, 244, 255, ${0.46 * intensity})`);
    coneGrad.addColorStop(0.6, `rgba(175, 212, 255, ${0.18 * intensity})`);
    coneGrad.addColorStop(1, "rgba(130, 175, 245, 0)");

    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(origin.x - botHalfW, origin.y + 6 * s);
    ctx.lineTo(origin.x + botHalfW, origin.y + 6 * s);
    ctx.lineTo(origin.x + topHalfW, origin.y - beamHeight);
    ctx.lineTo(origin.x - topHalfW, origin.y - beamHeight);
    ctx.closePath();
    ctx.fill();

    // Inner concentrated luminous shaft
    const innerHalfW = (20 + intensity * 18) * s;
    const innerGrad = ctx.createLinearGradient(origin.x, origin.y, origin.x, origin.y - beamHeight * 0.72);
    innerGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, 0.85 * intensity)})`);
    innerGrad.addColorStop(0.45, `rgba(235, 248, 255, ${0.34 * intensity})`);
    innerGrad.addColorStop(1, "rgba(255, 255, 255, 0)");
    ctx.fillStyle = innerGrad;
    ctx.beginPath();
    ctx.moveTo(origin.x - innerHalfW, origin.y + 4 * s);
    ctx.lineTo(origin.x + innerHalfW, origin.y + 4 * s);
    ctx.lineTo(origin.x + innerHalfW * 1.45, origin.y - beamHeight * 0.72);
    ctx.lineTo(origin.x - innerHalfW * 1.45, origin.y - beamHeight * 0.72);
    ctx.closePath();
    ctx.fill();

    if (intensity > 0.35) {
      const coreR = 115 * s * (0.5 + intensity * 0.55);
      const coreGrad = ctx.createRadialGradient(origin.x, origin.y, 4, origin.x, origin.y, coreR);
      coreGrad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(0.95, intensity * 0.9)})`);
      coreGrad.addColorStop(0.4, `rgba(215, 242, 255, ${0.48 * intensity})`);
      coreGrad.addColorStop(1, "rgba(140, 210, 255, 0)");
      ctx.fillStyle = coreGrad;
      ctx.beginPath();
      ctx.arc(origin.x, origin.y, coreR, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.restore();
  }

  _drawRisingFireflies(easeReveal) {
    if (easeReveal <= 0.05) return;
    const ctx = this.ctx;
    const yStart = 148;
    const ySpan = 390;
    const maxR = this.treeMetrics.maxRadius;

    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    for (let i = 0; i < this.fireflies.length; i++) {
      const ff = this.fireflies[i];
      const p = ff.progress;
      const coneR = Math.max(22, (1 - Math.min(1, p * 1.02)) * maxR);
      const r = coneR + ff.radiusOffset + Math.sin(this.time * ff.wobbleFreq + ff.phase) * ff.wobbleAmp;
      const ang = ff.baseAngle + this.treeAngle * 0.65 + this.time * ff.spiralSpeed + p * 3.6;
      const x = Math.cos(ang) * r;
      const z = Math.sin(ang) * r;
      const y = yStart - p * ySpan;

      const proj = this._project3D(x, y, z);
      if (!proj) continue;

      const lifeAlpha = Math.sin(p * Math.PI);
      const shimmer = 0.55 + 0.45 * Math.sin(this.time * 4.2 + ff.phase);
      const drawSize = ff.size * proj.scale * (2.4 + this.ambiance * 0.8);
      if (drawSize < 0.8) continue;

      ctx.globalAlpha = Math.min(0.88, lifeAlpha * shimmer * easeReveal * 0.82);
      ctx.drawImage(
        this.sprites[ff.sprite],
        proj.x - drawSize / 2,
        proj.y - drawSize / 2,
        drawSize,
        drawSize
      );
    }

    ctx.restore();
  }

  _drawParticleChristmasTree() {
    if (this.cakeReveal <= 0.01) return;

    const ctx = this.ctx;
    const reveal = this.cakeReveal;
    const easeReveal = 1 - Math.pow(1 - reveal, 3);
    const amb = this.ambiance;

    // Subtle ambiance sway for upper tiers & star
    const swayX = Math.sin(this.time * 1.15) * (2.6 + amb * 3.6);
    const swayZ = Math.cos(this.time * 0.92) * (1.8 + amb * 2.4);

    const spin = this.treeAngle;
    const swirlExtra = (1 - easeReveal) * 3.8;
    const totalAngle = spin + swirlExtra;
    const cosS = Math.cos(totalAngle);
    const sinS = Math.sin(totalAngle);
    const rScale = 1 + (1 - easeReveal) * 1.35;
    const yDrop = (1 - easeReveal) * 105;
    const breathScale = 1 + amb * 0.016 * Math.sin(this.time * 2.1);

    // Update centerpiece hit bounds
    const treeMid = this._project3D(0, -30, 0);
    if (treeMid) {
      this.cakeScreenBounds = {
        x: treeMid.x,
        y: treeMid.y,
        r: 152 * treeMid.scale,
        rx: 132 * treeMid.scale,
        ry: 196 * treeMid.scale
      };
      this.centerpieceScreenBounds = this.cakeScreenBounds;
    }

    // Project all tree layers once (O(N), zero per-frame allocations) for clean back-to-front 3D occlusion
    const projectItem = (p, useBreath) => {
      const swayAmt = p.heightFrac * p.heightFrac;
      const bs = useBreath ? breathScale : 1;
      const rx = (p.baseX * cosS - p.baseZ * sinS) * rScale * bs + swayX * swayAmt;
      const rz = (p.baseX * sinS + p.baseZ * cosS) * rScale * bs + swayZ * swayAmt;
      const ry = p.baseY + yDrop;
      p._proj = this._project3D(rx, ry, rz);
    };

    for (let i = 0; i < this.treeParticles.length; i++) projectItem(this.treeParticles[i], true);
    for (let i = 0; i < this.tinselParticles.length; i++) projectItem(this.tinselParticles[i], false);
    for (let i = 0; i < this.fairyLights.length; i++) projectItem(this.fairyLights[i], false);
    for (let i = 0; i < this.ornaments.length; i++) projectItem(this.ornaments[i], false);

    ctx.save();

    // Soft velvety emerald atmospheric glow behind the tree (subtle so green stays vivid!)
    if (treeMid) {
      ctx.globalCompositeOperation = "lighter";
      const auraR = 215 * treeMid.scale * (0.96 + amb * 0.08);
      const aura = ctx.createRadialGradient(
        treeMid.x,
        treeMid.y + 18 * treeMid.scale,
        14,
        treeMid.x,
        treeMid.y + 18 * treeMid.scale,
        auraR
      );
      aura.addColorStop(0, `rgba(24, 152, 82, ${(0.12 + amb * 0.04) * easeReveal})`);
      aura.addColorStop(0.5, `rgba(18, 108, 66, ${(0.06 + amb * 0.02) * easeReveal})`);
      aura.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = aura;
      ctx.beginPath();
      ctx.arc(treeMid.x, treeMid.y + 18 * treeMid.scale, auraR, 0, Math.PI * 2);
      ctx.fill();
    }

    // Snowy white & silver sparkle base ring hugging the bottom skirt
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < this.baseSnowParticles.length; i++) {
      const bs = this.baseSnowParticles[i];
      const rx = (bs.baseX * cosS - bs.baseZ * sinS) * rScale;
      const rz = (bs.baseX * sinS + bs.baseZ * cosS) * rScale;
      const proj = this._project3D(rx, bs.baseY + yDrop, rz);
      if (!proj) continue;
      const twinkle = 0.55 + 0.45 * Math.sin(this.time * bs.twinkle + bs.phase);
      const drawSize = bs.size * proj.scale * (this.isMobile ? 2.4 : 2.65);
      if (drawSize < 0.8) continue;
      ctx.globalAlpha = Math.min(0.88, twinkle * easeReveal * 0.78);
      ctx.drawImage(this.sprites[bs.sprite], proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
    }

    const foliageScale = this.isMobile ? 2.55 : 2.75;
    const tinselScale = this.isMobile ? 2.25 : 2.42;

    // Helper: draw emerald foliage half (back rz <= 0 first, then front rz > 0) using source-over
    // so dense emerald green stays rich, velvety, and unmistakable with ZERO white-out!
    const drawFoliageHalf = (frontHalf) => {
      ctx.globalCompositeOperation = "source-over";
      for (let i = 0; i < this.treeParticles.length; i++) {
        const p = this.treeParticles[i];
        const proj = p._proj;
        if (!proj) continue;
        if (frontHalf ? proj.rz <= 0 : proj.rz > 0) continue;

        const twinkle = 0.8 + 0.2 * Math.sin(this.time * p.twinkle + p.phase);
        const depthAlpha = frontHalf ? 0.88 : 0.58;
        const drawSize = p.size * proj.scale * foliageScale;
        if (drawSize < 0.8) continue;

        ctx.globalAlpha = Math.min(0.96, depthAlpha * twinkle * easeReveal);
        ctx.drawImage(this.sprites[p.sprite], proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
      }

      // Soft luminous mint rim shimmer on selected outer needles (controlled low alpha)
      if (frontHalf) {
        ctx.globalCompositeOperation = "lighter";
        for (let i = 0; i < this.treeParticles.length; i++) {
          const p = this.treeParticles[i];
          if (!p.isMintHighlight) continue;
          const proj = p._proj;
          if (!proj || proj.rz <= 0) continue;
          const twinkle = 0.55 + (0.35 + amb * 0.15) * Math.sin(this.time * p.twinkle + p.phase);
          const drawSize = p.size * proj.scale * (foliageScale * 0.92);
          ctx.globalAlpha = Math.min(0.55, twinkle * easeReveal * 0.44);
          ctx.drawImage(this.sprites.mint, proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
        }
      }
    };

    // Helper: draw bright white/silver snowy spiral tinsel garland half
    const drawTinselHalf = (frontHalf) => {
      ctx.globalCompositeOperation = frontHalf ? "lighter" : "source-over";
      for (let i = 0; i < this.tinselParticles.length; i++) {
        const g = this.tinselParticles[i];
        const proj = g._proj;
        if (!proj) continue;
        if (frontHalf ? proj.rz <= -6 : proj.rz > -6) continue;

        const wave = 0.5 + 0.5 * Math.sin(g.t * 22 - this.time * 3.0 + g.phase * 0.25);
        const coneGuard = 1 - g.heightFrac * 0.28;
        const drawSize = g.size * proj.scale * (tinselScale + wave * 0.35);
        if (drawSize < 0.75) continue;

        const baseAlpha = frontHalf ? 0.66 + wave * 0.22 : 0.36;
        ctx.globalAlpha = Math.min(0.88, baseAlpha * coneGuard * easeReveal);
        ctx.drawImage(this.sprites[g.sprite], proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
      }
    };

    // Helper: draw twinkling warm fairy-light sparkles half
    const drawFairyHalf = (frontHalf) => {
      ctx.globalCompositeOperation = "lighter";
      for (let i = 0; i < this.fairyLights.length; i++) {
        const fl = this.fairyLights[i];
        const proj = fl._proj;
        if (!proj) continue;
        if (frontHalf ? proj.rz <= 0 : proj.rz > 0) continue;

        const wave = Math.pow(0.5 + 0.5 * Math.sin(this.time * fl.twinkle + fl.phase), 2);
        const drawSize = fl.size * proj.scale * (2.3 + wave * 1.4 + amb * 0.6);
        if (drawSize < 0.8) continue;

        ctx.globalAlpha = Math.min(0.95, (frontHalf ? 0.32 + wave * 0.68 : 0.2 + wave * 0.3) * easeReveal);
        ctx.drawImage(this.sprites[fl.sprite], proj.x - drawSize / 2, proj.y - drawSize / 2, drawSize, drawSize);
      }
    };

    // Helper: draw small red, white & gold glowing baubles half
    const drawBaublesHalf = (frontHalf) => {
      for (let i = 0; i < this.ornaments.length; i++) {
        const o = this.ornaments[i];
        const proj = o._proj;
        if (!proj) continue;
        if (frontHalf ? proj.rz <= -4 : proj.rz > -4) continue;

        const wave = 0.5 + 0.5 * Math.sin(this.time * o.twinkle + o.phase);
        const shade = frontHalf ? 1.0 : 0.55;
        const glowSize = o.radius * proj.scale * (3.2 + amb * 0.7);
        const ballR = o.radius * proj.scale * 0.82;

        // Soft colored bauble halo
        ctx.globalCompositeOperation = "lighter";
        ctx.globalAlpha = Math.min(0.74, (0.48 + wave * 0.25) * shade * easeReveal);
        ctx.drawImage(this.sprites[o.sprite], proj.x - glowSize / 2, proj.y - glowSize / 2, glowSize, glowSize);

        // Glossy shaded red / white / gold glass sphere
        if (ballR > 1.1) {
          ctx.globalCompositeOperation = "source-over";
          ctx.globalAlpha = Math.min(0.98, 0.94 * shade * easeReveal);
          const orbGrad = ctx.createRadialGradient(
            proj.x - ballR * 0.32,
            proj.y - ballR * 0.32,
            ballR * 0.08,
            proj.x,
            proj.y,
            ballR
          );
          orbGrad.addColorStop(0, o.core);
          orbGrad.addColorStop(0.55, o.rim);
          orbGrad.addColorStop(1, o.deep);
          ctx.fillStyle = orbGrad;
          ctx.beginPath();
          ctx.arc(proj.x, proj.y, ballR, 0, Math.PI * 2);
          ctx.fill();
        }

        // Crisp 4-point diamond sparkle on front baubles
        if (frontHalf && o.hasFlare && proj.rz > 16 && wave > 0.66) {
          const flareStrength = ((wave - 0.66) / 0.34) * easeReveal;
          const flareArm = (5.5 + amb * 4.5) * proj.scale * flareStrength;
          ctx.globalCompositeOperation = "lighter";
          ctx.globalAlpha = Math.min(0.9, flareStrength * 0.85);
          ctx.strokeStyle = o.flare;
          ctx.lineWidth = Math.max(0.85, 1.1 * proj.scale);
          ctx.beginPath();
          ctx.moveTo(proj.x - flareArm, proj.y);
          ctx.lineTo(proj.x + flareArm, proj.y);
          ctx.moveTo(proj.x, proj.y - flareArm);
          ctx.lineTo(proj.x, proj.y + flareArm);
          ctx.stroke();
        }
      }
    };

    // Back-to-front 3D occlusion passes: back tinsel/baubles tuck behind the lush green tree!
    drawFoliageHalf(false);
    drawTinselHalf(false);
    drawFairyHalf(false);
    drawBaublesHalf(false);

    drawFoliageHalf(true);
    drawTinselHalf(true);
    drawFairyHalf(true);
    drawBaublesHalf(true);

    // Small crisp gold star topper crowning the lush emerald Christmas tree
    ctx.globalCompositeOperation = "lighter";
    const starProj = this._project3D(swayX, this.treeMetrics.yTop + yDrop, swayZ);
    if (starProj) {
      this._drawGoldenStarTopper(starProj, easeReveal, amb);
    }

    ctx.restore();

    // Gentle rising golden & emerald fireflies around the tree
    this._drawRisingFireflies(easeReveal);
  }

  _drawGoldenStarTopper(proj, revealAlpha, amb) {
    const ctx = this.ctx;
    const s = proj.scale;
    const pulse = 1 + Math.sin(this.time * 2.9) * 0.07 + amb * 0.16;

    ctx.save();
    ctx.translate(proj.x, proj.y);
    ctx.globalCompositeOperation = "lighter";

    // Soft refined warm golden halo right behind the small star
    const bloomR = 46 * s * pulse;
    const bloom = ctx.createRadialGradient(0, 0, 2, 0, 0, bloomR);
    bloom.addColorStop(0, `rgba(255, 250, 224, ${0.88 * revealAlpha})`);
    bloom.addColorStop(0.3, `rgba(255, 218, 118, ${0.52 * revealAlpha})`);
    bloom.addColorStop(0.65, `rgba(255, 180, 68, ${0.16 * revealAlpha})`);
    bloom.addColorStop(1, "rgba(255, 150, 30, 0)");
    ctx.fillStyle = bloom;
    ctx.beginPath();
    ctx.arc(0, 0, bloomR, 0, Math.PI * 2);
    ctx.fill();

    // Subtle crisp starlight glint rays
    const rayLenMain = (26 + amb * 12) * s * pulse;
    const rayLenSub = (15 + amb * 7) * s * pulse;
    ctx.save();
    ctx.rotate(Math.sin(this.time * 0.65) * 0.1);
    ctx.strokeStyle = `rgba(255, 245, 200, ${0.72 * revealAlpha})`;
    ctx.lineWidth = Math.max(1.0, 1.45 * s);
    ctx.beginPath();
    ctx.moveTo(-rayLenMain, 0);
    ctx.lineTo(rayLenMain, 0);
    ctx.moveTo(0, -rayLenMain);
    ctx.lineTo(0, rayLenMain);
    ctx.stroke();

    ctx.strokeStyle = `rgba(255, 224, 145, ${0.44 * revealAlpha})`;
    ctx.lineWidth = Math.max(0.8, 1.05 * s);
    const diag = rayLenSub * 0.707;
    ctx.beginPath();
    ctx.moveTo(-diag, -diag);
    ctx.lineTo(diag, diag);
    ctx.moveTo(-diag, diag);
    ctx.lineTo(diag, -diag);
    ctx.stroke();
    ctx.restore();

    // Small, crisp 5-point gold star matching the reference proportion
    const starTurn = Math.cos(this.treeAngle * 0.9);
    const xSquash = 0.8 + 0.2 * Math.abs(starTurn);
    const outerR = 14.5 * s * (0.96 + amb * 0.07);
    const innerR = 6.1 * s * (0.96 + amb * 0.07);

    ctx.save();
    ctx.scale(xSquash, 1);
    ctx.globalCompositeOperation = "source-over";
    ctx.globalAlpha = Math.min(1, revealAlpha);

    ctx.beginPath();
    for (let i = 0; i < 10; i++) {
      const r = i % 2 === 0 ? outerR : innerR;
      const a = (i * Math.PI) / 5 - Math.PI / 2;
      const px = Math.cos(a) * r;
      const py = Math.sin(a) * r;
      if (i === 0) ctx.moveTo(px, py);
      else ctx.lineTo(px, py);
    }
    ctx.closePath();

    const starFill = ctx.createRadialGradient(-2 * s, -2.5 * s, 1, 0, 0, outerR);
    starFill.addColorStop(0, "#ffffff");
    starFill.addColorStop(0.36, "#fff1b5");
    starFill.addColorStop(0.76, "#f7c442");
    starFill.addColorStop(1, "#d49116");
    ctx.fillStyle = starFill;
    ctx.fill();

    ctx.strokeStyle = "rgba(255, 252, 232, 0.92)";
    ctx.lineWidth = Math.max(0.9, 1.15 * s);
    ctx.stroke();
    ctx.restore();

    ctx.restore();
  }

  _drawBurstParticles() {
    if (this.burstParticles.length === 0) return;
    const ctx = this.ctx;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";
    for (let i = 0; i < this.burstParticles.length; i++) {
      const b = this.burstParticles[i];
      const proj = this._project3D(b.x, b.y, b.z);
      if (!proj) continue;
      const alpha = Math.max(0, 1 - b.life / b.maxLife);
      const drawSize = b.size * proj.scale * 3.0;
      ctx.globalAlpha = alpha;
      ctx.drawImage(
        this.sprites[b.sprite],
        proj.x - drawSize / 2,
        proj.y - drawSize / 2,
        drawSize,
        drawSize
      );
    }
    ctx.restore();
  }

  _drawParticleTypography() {
    const ctx = this.ctx;
    const sizeMult = this.isMobile ? 2.3 : 3.15;
    ctx.save();
    ctx.globalCompositeOperation = "lighter";

    // 1. Falling snow-dissolved word particles drifting gently down toward the floor
    for (let i = 0; i < this.fallingWordParticles.length; i++) {
      const fp = this.fallingWordParticles[i];
      const lifeFrac = Math.max(0, Math.min(1, fp.age / fp.maxAge));
      // Smooth fade + gentle shrink as particles drift down and visually merge into snow
      const fade = (1 - Math.pow(lifeFrac, 1.35)) * fp.alpha;
      if (fade <= 0.01) continue;
      const twinkle = 0.65 + 0.35 * Math.sin(this.time * 6.5 + fp.phase);
      const shrink = 1 - lifeFrac * 0.45;
      const drawSize = fp.size * sizeMult * shrink;
      ctx.globalAlpha = fade * twinkle;
      ctx.drawImage(
        this.sprites[fp.sprite],
        fp.x - drawSize / 2,
        fp.y - drawSize / 2,
        drawSize,
        drawSize
      );
    }

    // 2. Currently gathering / active word particles
    for (let i = 0; i < this.textParticles.length; i++) {
      const p = this.textParticles[i];
      if (p.alpha <= 0.01) continue;
      const shimmer = 0.74 + 0.26 * Math.sin(this.time * 5.2 + p.phase);
      const drawSize = p.size * sizeMult;
      ctx.globalAlpha = p.alpha * shimmer;
      ctx.drawImage(
        this.sprites[p.sprite],
        p.x - drawSize / 2,
        p.y - drawSize / 2,
        drawSize,
        drawSize
      );
    }
    ctx.restore();
  }

  _loop(now) {
    const dt = Math.min(0.05, Math.max(0.001, (now - this.lastFrame) / 1000));
    this.lastFrame = now;

    this._update(dt);
    this._drawBackground();
    this._drawGalaxyFloor();

    // Distant snow layer behind the centerpiece
    this._drawSnowflakes(false);

    if (this.state === "gift" || this.state === "opening") {
      this._draw3DGiftBox();
    }
    if (this.cakeReveal > 0.01) {
      this._drawParticleChristmasTree();
    }

    this._drawBurstParticles();

    // Closer bokeh snow layer drifting softly in front
    this._drawSnowflakes(true);

    this._drawParticleTypography();

    // Interactive cursor feedback
    if (this.dragState.active) {
      this.canvas.style.cursor = "grabbing";
    } else if (this.state === "gift" && this.isHoveringGift) {
      this.canvas.style.cursor = "pointer";
    } else if (this.state === "hub" && this.isPointOnCake(this.pointer.rawX, this.pointer.rawY)) {
      this.canvas.style.cursor = "grab";
    } else {
      this.canvas.style.cursor = "default";
    }

    requestAnimationFrame(this._loop);
  }
}

window.CosmicBirthdayScene = CosmicBirthdayScene;
