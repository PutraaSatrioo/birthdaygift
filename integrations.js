(function (global) {
  "use strict";

  // Public Supabase project configuration (publishable key ONLY — never put secret keys here!)
  const SUPABASE_URL = "https://ymxclyktthufjgourztt.supabase.co";
  const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_uWV0xfordcQdxdjSOKIhXw_2fad7NQz";
  const WISHES_TABLE = "birthday_wishes";
  const STORAGE_BUCKET = "wishes";

  // Public Google Apps Script Web App & Drive Folder discovered in `pixorabooth`
  // (No OAuth client_secret or refresh_token is ever placed in client-side JS.)
  const DEFAULT_DRIVE_GAS_WEBHOOK_URL =
    "https://script.google.com/macros/s/AKfycbxZplDLZKWz9I0Feq4STTjzMzKOBGS58v-nIUxrr4FjsFNFgsZHDaiWCGZb5TPaOg_f/exec";
  const DEFAULT_DRIVE_FOLDER_ID = "1UGrNGDPlzmXrKb9IHTIW5jhSZ_G0kbUC";

  const LOCAL_WISHES_KEY = "cosmic_birthday_wishes_v1";
  const LOCAL_DRIVE_WEBHOOK_KEY = "cosmic_birthday_drive_webhook_url";
  const LOCAL_DRIVE_FOLDER_KEY = "cosmic_birthday_drive_folder_id";
  const DRIVE_TIMEOUT_MS = 25000;
  const SUPABASE_TIMEOUT_MS = 12000;

  function safeStorageGet(key) {
    try {
      return global.localStorage ? global.localStorage.getItem(key) : null;
    } catch (_) {
      return null;
    }
  }

  function safeStorageSet(key, value) {
    try {
      if (global.localStorage) {
        global.localStorage.setItem(key, value);
        return true;
      }
    } catch (_) {
      return false;
    }
    return false;
  }

  function getDriveWebhookUrl() {
    const runtimeOverride =
      typeof global.GIFT_DRIVE_WEBHOOK_URL === "string"
        ? global.GIFT_DRIVE_WEBHOOK_URL.trim()
        : "";
    const storedOverride = (safeStorageGet(LOCAL_DRIVE_WEBHOOK_KEY) || "").trim();
    return runtimeOverride || storedOverride || DEFAULT_DRIVE_GAS_WEBHOOK_URL;
  }

  function getDriveFolderId() {
    const runtimeOverride =
      typeof global.GIFT_DRIVE_FOLDER_ID === "string"
        ? global.GIFT_DRIVE_FOLDER_ID.trim()
        : "";
    const storedOverride = (safeStorageGet(LOCAL_DRIVE_FOLDER_KEY) || "").trim();
    return runtimeOverride || storedOverride || DEFAULT_DRIVE_FOLDER_ID;
  }

  function generateUuid() {
    if (global.crypto && typeof global.crypto.randomUUID === "function") {
      return global.crypto.randomUUID();
    }
    return "xxxxxxxx-xxxx-4xxx-yxxx-xxxxxxxxxxxx".replace(/[xy]/g, function (c) {
      const r = (Math.random() * 16) | 0;
      const v = c === "x" ? r : (r & 0x3) | 0x8;
      return v.toString(16);
    });
  }

  function fetchWithTimeout(url, options, timeoutMs) {
    const controller =
      typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = controller
      ? setTimeout(function () {
          controller.abort();
        }, timeoutMs)
      : null;

    const mergedOptions = Object.assign({}, options || {});
    if (controller) {
      mergedOptions.signal = controller.signal;
    }

    return fetch(url, mergedOptions).finally(function () {
      if (timer) clearTimeout(timer);
    });
  }

  function supabaseHeaders(extra) {
    return Object.assign(
      {
        apikey: SUPABASE_PUBLISHABLE_KEY,
        Authorization: "Bearer " + SUPABASE_PUBLISHABLE_KEY,
        Accept: "application/json",
      },
      extra || {}
    );
  }

  function parseDataUrl(dataUrl) {
    if (typeof dataUrl !== "string") return null;
    const trimmed = dataUrl.trim();
    const match = trimmed.match(/^data:([^;,]+);base64,(.+)$/i);
    if (!match) return null;
    return {
      mimeType: match[1].toLowerCase(),
      base64: match[2],
      dataUrl: trimmed,
    };
  }

  function base64ToBlob(base64, mimeType) {
    const byteString = atob(base64);
    const len = byteString.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = byteString.charCodeAt(i);
    }
    return new Blob([bytes], { type: mimeType || "image/jpeg" });
  }

  function compressDataUrl(dataUrl, maxDim, quality) {
    return new Promise(function (resolve) {
      if (
        typeof document === "undefined" ||
        typeof Image === "undefined" ||
        typeof dataUrl !== "string" ||
        !dataUrl.startsWith("data:image/")
      ) {
        resolve(dataUrl || "");
        return;
      }

      const img = new Image();
      img.onload = function () {
        try {
          let width = img.naturalWidth || img.width || 1;
          let height = img.naturalHeight || img.height || 1;
          const limit = maxDim || 1080;
          if (width > limit || height > limit) {
            const ratio = Math.min(limit / width, limit / height);
            width = Math.max(1, Math.round(width * ratio));
            height = Math.max(1, Math.round(height * ratio));
          }
          const canvas = document.createElement("canvas");
          canvas.width = width;
          canvas.height = height;
          const ctx = canvas.getContext("2d");
          if (!ctx) {
            resolve(dataUrl);
            return;
          }
          ctx.drawImage(img, 0, 0, width, height);
          const out = canvas.toDataURL("image/jpeg", quality || 0.82);
          resolve(out && out.length > 32 ? out : dataUrl);
        } catch (_) {
          resolve(dataUrl);
        }
      };
      img.onerror = function () {
        resolve(dataUrl);
      };
      img.src = dataUrl;
    });
  }

  function sanitizeFilename(filename, fallbackExt) {
    const ext = fallbackExt || "jpg";
    const now = new Date();
    const stamp =
      now.getFullYear().toString() +
      String(now.getMonth() + 1).padStart(2, "0") +
      String(now.getDate()).padStart(2, "0") +
      "-" +
      String(now.getHours()).padStart(2, "0") +
      String(now.getMinutes()).padStart(2, "0") +
      String(now.getSeconds()).padStart(2, "0");
    if (!filename || typeof filename !== "string") {
      return "nuel-wish-" + stamp + "." + ext;
    }
    const clean = filename
      .trim()
      .replace(/[^a-zA-Z0-9._-]+/g, "-")
      .replace(/^-+|-+$/g, "");
    if (!clean) {
      return "nuel-wish-" + stamp + "." + ext;
    }
    return /\.(jpe?g|png|webp)$/i.test(clean) ? clean : clean + "." + ext;
  }

  function buildDriveImageUrl(fileId) {
    if (!fileId) return "";
    return "https://drive.google.com/thumbnail?id=" + encodeURIComponent(fileId) + "&sz=w1200";
  }

  function extractDriveMetadata(data) {
    if (!data || typeof data !== "object") {
      return { driveUrl: "", driveFileId: null, isFolder: false, renderableUrl: "" };
    }

    const rawUrl =
      data.viewUrl ||
      data.fileUrl ||
      data.webViewLink ||
      data.drive_url ||
      data.url ||
      data.folderUrl ||
      "";
    const directImageUrl =
      data.directUrl ||
      data.thumbnailUrl ||
      data.imageUrl ||
      (typeof rawUrl === "string" &&
      /lh3\.googleusercontent\.com|drive\.google\.com\/thumbnail/i.test(rawUrl)
        ? rawUrl
        : "");

    let fileId = data.fileId || data.file_id || data.id || null;
    let isFolder = false;

    if (!fileId && typeof rawUrl === "string") {
      const fileMatch = rawUrl.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
      const queryMatch = rawUrl.match(/[?&]id=([a-zA-Z0-9_-]+)/);
      const folderMatch = rawUrl.match(/\/folders\/([a-zA-Z0-9_-]+)/);
      if (fileMatch) {
        fileId = fileMatch[1];
      } else if (queryMatch) {
        fileId = queryMatch[1];
      } else if (folderMatch) {
        fileId = folderMatch[1];
        isFolder = true;
      }
    } else if (
      typeof rawUrl === "string" &&
      /\/folders\//i.test(rawUrl) &&
      !/\/file\/d\//i.test(rawUrl)
    ) {
      isFolder = true;
    }

    const renderableUrl = directImageUrl
      ? directImageUrl
      : fileId && !isFolder
      ? buildDriveImageUrl(fileId)
      : "";

    return {
      driveUrl: typeof rawUrl === "string" ? rawUrl : "",
      driveFileId: fileId ? (isFolder ? "folder:" + fileId : String(fileId)) : null,
      isFolder: isFolder,
      renderableUrl: renderableUrl,
    };
  }

  function normalizePhotoUrl(photoUrl, driveFileId) {
    if (typeof photoUrl === "string" && photoUrl.trim()) {
      const trimmed = photoUrl.trim();
      const driveFileMatch = trimmed.match(
        /^https?:\/\/drive\.google\.com\/file\/d\/([a-zA-Z0-9_-]+)/i
      );
      if (driveFileMatch) {
        return buildDriveImageUrl(driveFileMatch[1]);
      }
      return trimmed;
    }
    if (
      typeof driveFileId === "string" &&
      driveFileId.trim() &&
      !driveFileId.startsWith("folder:")
    ) {
      return buildDriveImageUrl(driveFileId.trim());
    }
    return "";
  }

  function normalizeWishRecord(row, source) {
    if (!row || typeof row !== "object") return null;
    const wishText = String(row.wish_text || row.wishText || "").trim();
    if (!wishText) return null;

    const driveFileId = row.drive_file_id || row.driveFileId || null;
    const photoUrl = normalizePhotoUrl(row.photo_url || row.photoUrl || "", driveFileId);
    const createdAt = row.created_at || row.createdAt || new Date().toISOString();

    return {
      id: String(row.id || generateUuid()),
      recipient_name: String(
        row.recipient_name || row.recipientName || "Fredericha Imanuella"
      ),
      sender_name: String(row.sender_name || row.senderName || "Putra"),
      wish_text: wishText,
      photo_url: photoUrl,
      drive_file_id: driveFileId ? String(driveFileId) : null,
      created_at: createdAt,
      source: source || row.source || "local",
    };
  }

  function readLocalWishes() {
    try {
      const raw = safeStorageGet(LOCAL_WISHES_KEY);
      if (!raw) return [];
      const parsed = JSON.parse(raw);
      if (!Array.isArray(parsed)) return [];
      return parsed
        .map(function (item) {
          return normalizeWishRecord(item, item && item.source ? item.source : "local");
        })
        .filter(Boolean);
    } catch (_) {
      return [];
    }
  }

  function writeLocalWishes(wishes) {
    const clean = (Array.isArray(wishes) ? wishes : [])
      .map(function (item) {
        return normalizeWishRecord(item, item && item.source ? item.source : "local");
      })
      .filter(Boolean)
      .slice(0, 60);

    if (safeStorageSet(LOCAL_WISHES_KEY, JSON.stringify(clean))) {
      return;
    }

    // If localStorage quota is tight due to inline base64 fallback images,
    // keep the newest inline photos and trim older inline payloads gracefully.
    const trimmed = clean.map(function (item, idx) {
      if (idx >= 5 && item.photo_url && item.photo_url.startsWith("data:image/")) {
        return Object.assign({}, item, { photo_url: "" });
      }
      return item;
    });
    if (safeStorageSet(LOCAL_WISHES_KEY, JSON.stringify(trimmed))) {
      return;
    }

    // Last resort: store newest 10 records only
    safeStorageSet(LOCAL_WISHES_KEY, JSON.stringify(trimmed.slice(0, 10)));
  }

  function mergeWishes(remoteWishes, localWishes) {
    const byId = new Map();
    const fingerprints = new Set();

    function fingerprint(w) {
      const timeBucket = Math.floor(new Date(w.created_at).getTime() / 60000);
      return (w.wish_text || "").trim().toLowerCase() + "|" + (isNaN(timeBucket) ? 0 : timeBucket);
    }

    (remoteWishes || []).forEach(function (w) {
      if (!w) return;
      byId.set(w.id, w);
      fingerprints.add(fingerprint(w));
    });

    (localWishes || []).forEach(function (w) {
      if (!w) return;
      if (byId.has(w.id)) {
        // Preserve local photo fallback if remote row happened to lack one
        const existing = byId.get(w.id);
        if (!existing.photo_url && w.photo_url) {
          byId.set(w.id, Object.assign({}, existing, { photo_url: w.photo_url }));
        }
        return;
      }
      if (fingerprints.has(fingerprint(w))) {
        return;
      }
      byId.set(w.id, w);
    });

    return Array.from(byId.values()).sort(function (a, b) {
      const ta = new Date(a.created_at).getTime() || 0;
      const tb = new Date(b.created_at).getTime() || 0;
      return tb - ta;
    });
  }

  async function uploadToSupabaseStorage(dataUrl, filename) {
    const parsed = parseDataUrl(dataUrl);
    if (!parsed) {
      return { ok: false, photoUrl: "", error: "Format data URL foto tidak valid." };
    }

    const ext = parsed.mimeType.includes("png")
      ? "png"
      : parsed.mimeType.includes("webp")
      ? "webp"
      : "jpg";
    const safeName = sanitizeFilename(filename, ext);
    const objectPath = "nuel/" + Date.now() + "-" + safeName;
    const uploadUrl =
      SUPABASE_URL + "/storage/v1/object/" + STORAGE_BUCKET + "/" + objectPath;

    try {
      const blob = base64ToBlob(parsed.base64, parsed.mimeType);
      const response = await fetchWithTimeout(
        uploadUrl,
        {
          method: "POST",
          headers: supabaseHeaders({
            "Content-Type": parsed.mimeType,
            "x-upsert": "true",
          }),
          body: blob,
        },
        SUPABASE_TIMEOUT_MS
      );

      if (!response.ok) {
        let errText = "HTTP " + response.status;
        try {
          const errBody = await response.json();
          errText = errBody.message || errBody.error || errText;
        } catch (_) {
          // ignore parse error
        }
        return { ok: false, photoUrl: "", error: "Supabase Storage: " + errText };
      }

      const publicUrl =
        SUPABASE_URL +
        "/storage/v1/object/public/" +
        STORAGE_BUCKET +
        "/" +
        objectPath;

      return { ok: true, photoUrl: publicUrl, error: null };
    } catch (err) {
      return {
        ok: false,
        photoUrl: "",
        error: "Supabase Storage gagal: " + (err && err.message ? err.message : String(err)),
      };
    }
  }

  async function uploadPhotoToDrive(photoDataUrl, filename) {
    if (!photoDataUrl || typeof photoDataUrl !== "string") {
      return {
        ok: false,
        photoUrl: "",
        driveFileId: null,
        provider: "none",
        error: "Tidak ada foto untuk diunggah.",
      };
    }

    // Optimize image size before upload (mobile cameras can output 12MP+)
    const optimizedDataUrl = await compressDataUrl(photoDataUrl, 1200, 0.84);
    const parsed = parseDataUrl(optimizedDataUrl);
    if (!parsed) {
      return {
        ok: false,
        photoUrl: photoDataUrl,
        driveFileId: null,
        provider: "raw-url",
        error: "Foto bukan format data URL base64.",
      };
    }

    const safeName = sanitizeFilename(filename, "jpg");
    const webhookUrl = getDriveWebhookUrl();
    const folderId = getDriveFolderId();
    let driveError = null;

    // 1. Primary: Google Drive via pixorabooth's public Google Apps Script Web App
    // Using Content-Type: text/plain avoids CORS preflight (OPTIONS) which GAS rejects.
    if (webhookUrl) {
      try {
        const jobId = "wish-" + Date.now().toString(36);
        const payload = {
          job_id: jobId,
          guest_name: "Fredericha Imanuella (Nuel)",
          guest_email: "",
          folder_id: folderId,
          filename: safeName,
          mimeType: parsed.mimeType,
          imageBase64: parsed.dataUrl,
          image_base64: parsed.base64,
          base64: parsed.base64,
          files: [
            {
              filename: safeName,
              mimeType: parsed.mimeType,
              base64: parsed.base64,
            },
          ],
        };

        const response = await fetchWithTimeout(
          webhookUrl,
          {
            method: "POST",
            mode: "cors",
            redirect: "follow",
            headers: {
              "Content-Type": "text/plain;charset=utf-8",
            },
            body: JSON.stringify(payload),
          },
          DRIVE_TIMEOUT_MS
        );

        const rawText = await response.text();
        let data = null;
        try {
          data = JSON.parse(rawText);
        } catch (_) {
          data = null;
        }

        if (response.ok && data && data.success !== false) {
          const meta = extractDriveMetadata(data);
          if (meta.driveUrl || meta.driveFileId || meta.renderableUrl) {
            let displayPhotoUrl = meta.renderableUrl;

            // If GAS only returned a Drive folder link (not directly renderable in <img>),
            // store a display copy in Supabase Storage or compact JPEG data URL while
            // keeping the Google Drive upload record intact.
            if (!displayPhotoUrl) {
              const supaBackup = await uploadToSupabaseStorage(optimizedDataUrl, safeName);
              if (supaBackup.ok && supaBackup.photoUrl) {
                displayPhotoUrl = supaBackup.photoUrl;
              } else {
                displayPhotoUrl = await compressDataUrl(optimizedDataUrl, 720, 0.72);
              }
            }

            return {
              ok: true,
              photoUrl: displayPhotoUrl,
              driveFileId: meta.driveFileId || meta.driveUrl || null,
              driveUrl: meta.driveUrl || null,
              provider: "google-drive-gas",
              error: null,
            };
          }
          driveError = "Google Apps Script merespons tanpa tautan file Drive.";
        } else {
          driveError =
            (data && (data.error || data.message)) ||
            "Google Drive webhook HTTP " + response.status;
        }
      } catch (err) {
        driveError =
          "Upload Google Drive tidak terjangkau dari browser (" +
          (err && err.message ? err.message : String(err)) +
          ")";
      }
    } else {
      driveError = "Endpoint Google Apps Script Drive belum diatur.";
    }

    // 2. Fallback: Supabase Storage public bucket `wishes`
    const supaResult = await uploadToSupabaseStorage(optimizedDataUrl, safeName);
    if (supaResult.ok && supaResult.photoUrl) {
      return {
        ok: true,
        photoUrl: supaResult.photoUrl,
        driveFileId: null,
        provider: "supabase-storage",
        error: driveError,
      };
    }

    // 3. Guaranteed fallback: compact JPEG data URL so the photo ALWAYS renders cleanly
    const compactDataUrl = await compressDataUrl(optimizedDataUrl, 720, 0.72);
    return {
      ok: true,
      photoUrl: compactDataUrl,
      driveFileId: null,
      provider: "data-url-fallback",
      error: driveError || supaResult.error || null,
    };
  }

  async function loadWishes() {
    const localWishes = readLocalWishes();
    const endpoint =
      SUPABASE_URL +
      "/rest/v1/" +
      WISHES_TABLE +
      "?select=id,recipient_name,sender_name,wish_text,photo_url,drive_file_id,created_at&order=created_at.desc&limit=100";

    try {
      const response = await fetchWithTimeout(
        endpoint,
        {
          method: "GET",
          headers: supabaseHeaders(),
        },
        SUPABASE_TIMEOUT_MS
      );

      if (!response.ok) {
        return mergeWishes([], localWishes);
      }

      const rows = await response.json();
      if (!Array.isArray(rows)) {
        return mergeWishes([], localWishes);
      }

      const remoteWishes = rows
        .map(function (row) {
          return normalizeWishRecord(row, "supabase");
        })
        .filter(Boolean)
        .sort(function (a, b) {
          const ta = new Date(a.created_at).getTime() || 0;
          const tb = new Date(b.created_at).getTime() || 0;
          return tb - ta;
        });

      // Supabase is the authoritative source of truth across all devices
      // so every device displays the exact same wishes and deletions sync automatically.
      writeLocalWishes(remoteWishes);
      return remoteWishes;
    } catch (_) {
      return mergeWishes([], localWishes);
    }
  }

  async function submitWishWithPhoto(params) {
    const input = params || {};
    const wishText = String(input.wishText || input.wish_text || "").trim();
    const recipientName = String(
      input.recipientName || input.recipient_name || "Fredericha Imanuella"
    ).trim();
    const senderName = String(
      input.senderName || input.sender_name || "Putra"
    ).trim();
    const photoDataUrl = input.photoDataUrl || input.photo_url || "";

    if (!wishText) {
      return {
        ok: false,
        record: null,
        driveUploaded: false,
        supabaseSaved: false,
        warning: "Tulis harapanmu dulu sebelum menyimpan.",
      };
    }

    const warnings = [];
    let uploadResult = {
      ok: false,
      photoUrl: "",
      driveFileId: null,
      provider: "none",
      error: null,
    };

    if (photoDataUrl) {
      const filename = sanitizeFilename("", "jpg");
      uploadResult = await uploadPhotoToDrive(photoDataUrl, filename);
      if (uploadResult.provider !== "google-drive-gas" && uploadResult.error) {
        warnings.push("Foto disimpan via cadangan (" + uploadResult.provider + ").");
      }
    }

    const driveUploaded = uploadResult.provider === "google-drive-gas";
    const rowPayload = {
      recipient_name: recipientName || "Fredericha Imanuella",
      sender_name: senderName || "Putra",
      wish_text: wishText,
      photo_url: uploadResult.photoUrl || null,
      drive_file_id: uploadResult.driveFileId || null,
    };

    let supabaseSaved = false;
    let finalRecord = null;

    try {
      const response = await fetchWithTimeout(
        SUPABASE_URL + "/rest/v1/" + WISHES_TABLE,
        {
          method: "POST",
          headers: supabaseHeaders({
            "Content-Type": "application/json",
            Prefer: "return=representation",
          }),
          body: JSON.stringify(rowPayload),
        },
        SUPABASE_TIMEOUT_MS
      );

      if (response.ok) {
        const inserted = await response.json();
        const first = Array.isArray(inserted) ? inserted[0] : inserted;
        finalRecord = normalizeWishRecord(
          first || Object.assign({ id: generateUuid(), created_at: new Date().toISOString() }, rowPayload),
          "supabase"
        );
        supabaseSaved = true;
      } else {
        let detail = "HTTP " + response.status;
        try {
          const errJson = await response.json();
          detail = errJson.message || errJson.hint || errJson.error || detail;
        } catch (_) {
          // ignore
        }
        if (response.status === 404) {
          warnings.push(
            "Tabel Supabase `birthday_wishes` belum dibuat (jalankan `supabase_setup.sql` di Supabase SQL Editor). Harapan tetap tersimpan di perangkat ini."
          );
        } else {
          warnings.push("Sinkronisasi Supabase tertunda (" + detail + "). Harapan tersimpan lokal.");
        }
      }
    } catch (_) {
      warnings.push("Sedang offline — harapan & foto tetap tersimpan aman di perangkat ini.");
    }

    if (!finalRecord) {
      finalRecord = normalizeWishRecord(
        Object.assign(
          {
            id: generateUuid(),
            created_at: new Date().toISOString(),
          },
          rowPayload
        ),
        "local"
      );
    }

    // Always merge into local cache so the keepsake card appears immediately
    const existing = readLocalWishes();
    const updated = mergeWishes([finalRecord], existing);
    writeLocalWishes(updated);

    return {
      ok: true,
      record: finalRecord,
      driveUploaded: driveUploaded,
      supabaseSaved: supabaseSaved,
      provider: uploadResult.provider,
      warning: warnings.length > 0 ? warnings.join(" ") : null,
    };
  }

  function getDriveStatus() {
    const webhookUrl = getDriveWebhookUrl();
    const folderId = getDriveFolderId();
    const configured = Boolean(webhookUrl);
    return {
      configured: configured,
      method: configured ? "google-apps-script-webhook" : "fallback-only",
      webhookUrl: webhookUrl,
      folderId: folderId,
      details: configured
        ? "Menggunakan Google Apps Script Web App dari pixorabooth (Folder Drive: " +
          folderId +
          ") dengan fallback otomatis ke Supabase Storage & data URL terkompresi."
        : "Google Drive webhook belum dikonfigurasi; menggunakan fallback Supabase Storage & penyimpanan lokal.",
    };
  }

  function configureDrive(options) {
    const opts = options || {};
    if (typeof opts.webhookUrl === "string") {
      safeStorageSet(LOCAL_DRIVE_WEBHOOK_KEY, opts.webhookUrl.trim());
    }
    if (typeof opts.folderId === "string") {
      safeStorageSet(LOCAL_DRIVE_FOLDER_KEY, opts.folderId.trim());
    }
    return getDriveStatus();
  }

  global.GiftIntegrations = {
    SUPABASE_URL: SUPABASE_URL,
    SUPABASE_PUBLISHABLE_KEY: SUPABASE_PUBLISHABLE_KEY,
    STORAGE_BUCKET: STORAGE_BUCKET,
    DRIVE_FOLDER_ID: DEFAULT_DRIVE_FOLDER_ID,
    loadWishes: loadWishes,
    uploadPhotoToDrive: uploadPhotoToDrive,
    submitWishWithPhoto: submitWishWithPhoto,
    getDriveStatus: getDriveStatus,
    configureDrive: configureDrive,
  };
})(window);
