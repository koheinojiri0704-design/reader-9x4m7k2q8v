(function () {
  "use strict";

  const STORAGE_PREFS_KEY = "yubisaki_reader_prefs_v1";
  const STORAGE_PROGRESS_KEY = "yubisaki_reader_progress_v1";
  const STORAGE_AUTH_KEY = "yubisaki_auth_v1";
  const PASS_SHA256 = "e6dcb453cca916aa4d7e73ea73384b0fb5be2b49f4c24de8a7eced7cfdfde2a3";

  const DEFAULT_PREFS = {
    theme: "light",
    fontSize: 17,
    lineHeight: 1.95,
    fontFamily: "serif",
    charLinks: true,
    showYukiRef: true
  };

  const state = {
    prefs: loadPrefs(),
    progress: loadProgress(),
    currentChapterId: null, // null = cover view
    activeEncyCharId: "erika",
    activeEncyTab: "profile",
    activeHandPhotoIdx: 0,
    portraitMode: "face", // "face" | "full"
    spoilerOpen: false,
    lightboxItems: [],
    lightboxIndex: 0
  };

  function loadPrefs() {
    try {
      const raw = localStorage.getItem(STORAGE_PREFS_KEY);
      return raw ? Object.assign({}, DEFAULT_PREFS, JSON.parse(raw)) : Object.assign({}, DEFAULT_PREFS);
    } catch (_) {
      return Object.assign({}, DEFAULT_PREFS);
    }
  }

  function savePrefs() {
    try {
      localStorage.setItem(STORAGE_PREFS_KEY, JSON.stringify(state.prefs));
    } catch (_) {}
  }

  function loadProgress() {
    try {
      const raw = localStorage.getItem(STORAGE_PROGRESS_KEY);
      return raw ? JSON.parse(raw) : { lastChapterId: null, scrollByChapter: {}, completed: [] };
    } catch (_) {
      return { lastChapterId: null, scrollByChapter: {}, completed: [] };
    }
  }

  function saveProgress() {
    try {
      localStorage.setItem(STORAGE_PROGRESS_KEY, JSON.stringify(state.progress));
    } catch (_) {}
  }

  function getChapters() {
    return (window.NOVEL_CHAPTERS || []).slice().sort((a, b) => a.number - b.number);
  }

  function getCharacters() {
    return window.NOVEL_CHARACTERS || [];
  }

  function getCharById(id) {
    return getCharacters().find((c) => c.id === id) || getCharacters()[0];
  }

  function countChapterChars(ch) {
    if (!ch || !Array.isArray(ch.blocks)) return 0;
    return ch.blocks.reduce((sum, b) => {
      if (b.type === "p" && b.text) {
        const plain = b.text.replace(/<rt>[^<]*<\/rt>/g, "").replace(/<[^>]+>/g, "");
        return sum + plain.length;
      }
      return sum;
    }, 0);
  }

  function escapeHtml(str) {
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
  }

  // DOM Cache
  const els = {
    html: document.documentElement,
    body: document.body,
    authGate: document.getElementById("authGate"),
    authForm: document.getElementById("authForm"),
    authInput: document.getElementById("authInput"),
    authError: document.getElementById("authError"),
    appShell: document.getElementById("appShell"),
    btnLockApp: document.getElementById("btnLockApp"),
    progressBar: document.getElementById("readingProgressBar"),
    btnToggleToc: document.getElementById("btnToggleToc"),
    btnGoCover: document.getElementById("btnGoCover"),
    btnOpenSeries: document.getElementById("btnOpenSeries"),
    btnOpenEncyclopedia: document.getElementById("btnOpenEncyclopedia"),
    btnToggleSettings: document.getElementById("btnToggleSettings"),
    settingsPopover: document.getElementById("settingsPopover"),
    btnToggleCharLinks: document.getElementById("btnToggleCharLinks"),
    tocBackdrop: document.getElementById("tocBackdrop"),
    tocDrawer: document.getElementById("tocDrawer"),
    btnCloseToc: document.getElementById("btnCloseToc"),
    btnTocGoCover: document.getElementById("btnTocGoCover"),
    tocTotalChars: document.getElementById("tocTotalChars"),
    tocList: document.getElementById("tocList"),
    btnTocOpenSeries: document.getElementById("btnTocOpenSeries"),
    coverView: document.getElementById("coverView"),
    coverSynopsis: document.getElementById("coverSynopsis"),
    coverWordCount: document.getElementById("coverWordCount"),
    btnStartReading: document.getElementById("btnStartReading"),
    btnResumeReading: document.getElementById("btnResumeReading"),
    btnCoverEncyclopedia: document.getElementById("btnCoverEncyclopedia"),
    btnCastSeeAll: document.getElementById("btnCastSeeAll"),
    btnCoverSeriesModal: document.getElementById("btnCoverSeriesModal"),
    coverCastGrid: document.getElementById("coverCastGrid"),
    coverChapterList: document.getElementById("coverChapterList"),
    readerView: document.getElementById("readerView"),
    btnBackToCoverTop: document.getElementById("btnBackToCoverTop"),
    readerChapterLabel: document.getElementById("readerChapterLabel"),
    readerChapterNumber: document.getElementById("readerChapterNumber"),
    readerChapterTitle: document.getElementById("readerChapterTitle"),
    readerChapterSubtitle: document.getElementById("readerChapterSubtitle"),
    readerChapterEpigraph: document.getElementById("readerChapterEpigraph"),
    readerBody: document.getElementById("readerBody"),
    chapterStatusNote: document.getElementById("chapterStatusNote"),
    btnPrevChapter: document.getElementById("btnPrevChapter"),
    prevChapterTitle: document.getElementById("prevChapterTitle"),
    btnNextChapter: document.getElementById("btnNextChapter"),
    nextChapterTitle: document.getElementById("nextChapterTitle"),
    vol1FinalePanel: document.getElementById("vol1FinalePanel"),
    btnFinaleSeries: document.getElementById("btnFinaleSeries"),
    btnFinaleEncyclopedia: document.getElementById("btnFinaleEncyclopedia"),
    encyclopediaModal: document.getElementById("encyclopediaModal"),
    btnCloseEncyclopedia: document.getElementById("btnCloseEncyclopedia"),
    encyRosterStrip: document.getElementById("encyRosterStrip"),
    tabHandLabel: document.getElementById("tabHandLabel"),
    encyContent: document.getElementById("encyContent"),
    seriesModal: document.getElementById("seriesModal"),
    btnCloseSeries: document.getElementById("btnCloseSeries"),
    seriesBody: document.getElementById("seriesBody"),
    lightboxModal: document.getElementById("lightboxModal"),
    btnLightboxClose: document.getElementById("btnLightboxClose"),
    btnLightboxPrev: document.getElementById("btnLightboxPrev"),
    btnLightboxNext: document.getElementById("btnLightboxNext"),
    lightboxImg: document.getElementById("lightboxImg"),
    lightboxCaption: document.getElementById("lightboxCaption")
  };

  /* ------------------------------------------------------------------------
     Preferences & Theme Engine
     ------------------------------------------------------------------------ */
  function applyPrefs() {
    const p = state.prefs;
    els.html.setAttribute("data-theme", p.theme);
    els.html.style.setProperty("--reader-font-size", p.fontSize + "px");
    els.html.style.setProperty("--reader-line-height", String(p.lineHeight));
    els.html.style.setProperty(
      "--reader-font-family",
      p.fontFamily === "sans" ? "var(--font-sans)" : "var(--font-serif)"
    );
    els.body.classList.toggle("disable-char-links", !p.charLinks);

    document.querySelectorAll("[data-theme-opt]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-theme-opt") === p.theme);
    });
    document.querySelectorAll("[data-size-opt]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-size-opt")) === p.fontSize);
    });
    document.querySelectorAll("[data-font-opt]").forEach((btn) => {
      btn.classList.toggle("is-active", btn.getAttribute("data-font-opt") === p.fontFamily);
    });
    document.querySelectorAll("[data-leading-opt]").forEach((btn) => {
      btn.classList.toggle("is-active", Number(btn.getAttribute("data-leading-opt")) === p.lineHeight);
    });
    els.btnToggleCharLinks.setAttribute("aria-pressed", p.charLinks ? "true" : "false");
    els.btnToggleCharLinks.textContent = p.charLinks ? "ON" : "OFF";
  }

  /* ------------------------------------------------------------------------
     Cover & TOC Rendering
     ------------------------------------------------------------------------ */
  function renderCoverAndToc() {
    const meta = window.NOVEL_META;
    const chapters = getChapters();
    const chars = getCharacters();

    if (meta) {
      els.coverSynopsis.textContent = meta.synopsis;
    }

    const totalChars = chapters.reduce((s, c) => s + countChapterChars(c), 0);
    const formattedTotal = totalChars.toLocaleString("ja-JP");
    els.coverWordCount.textContent = `全${chapters.length}編・約${formattedTotal}字（挿絵8枚）`;
    els.tocTotalChars.textContent = `計 約${formattedTotal}字`;

    // Resume button
    const lastId = state.progress.lastChapterId;
    const lastCh = chapters.find((c) => c.id === lastId);
    if (lastCh) {
      els.btnResumeReading.hidden = false;
      els.btnResumeReading.textContent = `続きから読む（${lastCh.label}）`;
    } else {
      els.btnResumeReading.hidden = true;
    }

    // Cast Grid
    els.coverCastGrid.innerHTML = "";
    chars.forEach((ch) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "cast-card";
      const specLine =
        ch.gender === "female"
          ? `${ch.height} / 中指 ${ch.middleFingerCm}cm`
          : `${ch.height} / 中指 ${ch.middleFingerCm}cm`;
      card.innerHTML = `
        <img class="cast-avatar" src="${escapeHtml(ch.faceImage)}" alt="${escapeHtml(ch.fullName)}" />
        <div class="cast-info">
          <div class="cast-role">${escapeHtml(ch.roleBadge)}</div>
          <div class="cast-name">${escapeHtml(ch.shortName)}<span style="font-size:12px;font-weight:400;color:var(--text-muted);margin-left:6px;">${escapeHtml(ch.fullName)}</span></div>
          <div class="cast-specs">${escapeHtml(specLine)}</div>
        </div>
      `;
      card.addEventListener("click", () => openEncyclopedia(ch.id, "profile"));
      els.coverCastGrid.appendChild(card);
    });

    // Cover Chapter List & TOC Drawer List
    els.coverChapterList.innerHTML = "";
    els.tocList.innerHTML = "";

    chapters.forEach((ch) => {
      const chLen = countChapterChars(ch).toLocaleString("ja-JP");
      const isDone = (state.progress.completed || []).includes(ch.id);

      // Cover card
      const row = document.createElement("button");
      row.type = "button";
      row.className = "chapter-index-card";
      row.innerHTML = `
        <div class="ch-idx-label">${escapeHtml(ch.label)}</div>
        <div>
          <div class="ch-idx-title">${escapeHtml(ch.title)}</div>
          <div class="ch-idx-summary">${escapeHtml(ch.summary || "")}</div>
        </div>
        <div class="ch-idx-meta">
          <div>約${chLen}字</div>
          ${isDone ? '<span class="ch-read-badge">読了</span>' : ""}
        </div>
      `;
      row.addEventListener("click", () => openChapter(ch.id));
      els.coverChapterList.appendChild(row);

      // Drawer item
      const item = document.createElement("button");
      item.type = "button";
      item.className = "toc-item";
      item.setAttribute("data-toc-id", ch.id);
      item.innerHTML = `
        <div class="toc-item-top">
          <span>${escapeHtml(ch.label)}</span>
          <span>${isDone ? "✓ 読了" : "約" + chLen + "字"}</span>
        </div>
        <div class="toc-item-title">${escapeHtml(ch.title)}</div>
        <div class="toc-item-meta">${escapeHtml(ch.subtitle || "")}</div>
      `;
      item.addEventListener("click", () => {
        closeToc();
        openChapter(ch.id);
      });
      els.tocList.appendChild(item);
    });

    updateActiveTocItem();
  }

  function updateActiveTocItem() {
    document.querySelectorAll(".toc-item").forEach((el) => {
      el.classList.toggle("is-active", el.getAttribute("data-toc-id") === state.currentChapterId);
    });
  }

  /* ------------------------------------------------------------------------
     Inline Character Linker (Text-Node Safe, Never Breaks HTML or <ruby>)
     ------------------------------------------------------------------------ */
  function buildInlineLinker() {
    const chars = getCharacters();
    const termToChar = new Map();
    const allTerms = [];
    chars.forEach((c) => {
      (c.matchTerms || []).forEach((t) => {
        termToChar.set(t, c);
        allTerms.push(t);
      });
    });
    // Sort longest first to avoid partial match collisions
    allTerms.sort((a, b) => b.length - a.length);
    const escaped = allTerms.map((t) => t.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"));
    const regex = escaped.length ? new RegExp("(" + escaped.join("|") + ")", "g") : null;
    return { regex, termToChar };
  }

  const inlineLinker = buildInlineLinker();

  function linkifyParagraphElement(pEl) {
    if (!inlineLinker.regex) return;
    const walker = document.createTreeWalker(pEl, NodeFilter.SHOW_TEXT, {
      acceptNode(node) {
        const parentTag = node.parentNode && node.parentNode.nodeName;
        if (!parentTag) return NodeFilter.FILTER_REJECT;
        if (["RUBY", "RT", "RP", "BUTTON", "A"].includes(parentTag)) {
          return NodeFilter.FILTER_REJECT;
        }
        return NodeFilter.FILTER_ACCEPT;
      }
    });

    const textNodes = [];
    while (walker.nextNode()) {
      textNodes.push(walker.currentNode);
    }

    textNodes.forEach((tNode) => {
      const val = tNode.nodeValue;
      if (!val) return;
      inlineLinker.regex.lastIndex = 0;
      if (!inlineLinker.regex.test(val)) return;

      inlineLinker.regex.lastIndex = 0;
      const frag = document.createDocumentFragment();
      let lastIdx = 0;
      let match;
      while ((match = inlineLinker.regex.exec(val)) !== null) {
        if (match.index > lastIdx) {
          frag.appendChild(document.createTextNode(val.slice(lastIdx, match.index)));
        }
        const matchedText = match[0];
        const ch = inlineLinker.termToChar.get(matchedText);
        if (ch) {
          const btn = document.createElement("button");
          btn.type = "button";
          btn.className = "char-inline-link";
          btn.textContent = matchedText;
          btn.title = `${ch.fullName}（${ch.shortName}）の図鑑を見る`;
          btn.addEventListener("click", (e) => {
            if (!state.prefs.charLinks) return;
            e.stopPropagation();
            openEncyclopedia(ch.id, "profile");
          });
          frag.appendChild(btn);
        } else {
          frag.appendChild(document.createTextNode(matchedText));
        }
        lastIdx = match.index + matchedText.length;
      }
      if (lastIdx < val.length) {
        frag.appendChild(document.createTextNode(val.slice(lastIdx)));
      }
      tNode.parentNode.replaceChild(frag, tNode);
    });
  }

  /* ------------------------------------------------------------------------
     Chapter Opening & Navigation
     ------------------------------------------------------------------------ */
  function showCover() {
    state.currentChapterId = null;
    els.readerView.hidden = true;
    els.coverView.hidden = false;
    els.progressBar.style.width = "0%";
    renderCoverAndToc();
    window.scrollTo({ top: 0, behavior: "instant" });
  }

  function openChapter(chapterId, restoreScroll) {
    const chapters = getChapters();
    const idx = chapters.findIndex((c) => c.id === chapterId);
    if (idx === -1) return;
    const ch = chapters[idx];

    state.currentChapterId = ch.id;
    state.progress.lastChapterId = ch.id;
    saveProgress();

    els.coverView.hidden = true;
    els.readerView.hidden = false;

    els.readerChapterLabel.textContent = ch.label;
    els.readerChapterNumber.textContent = ch.number === 0 ? "PROLOGUE" : `CHAPTER ${String(ch.number).padStart(2, "0")}`;
    els.readerChapterTitle.textContent = ch.title;
    els.readerChapterSubtitle.textContent = ch.subtitle || "";

    if (ch.epigraph) {
      els.readerChapterEpigraph.hidden = false;
      els.readerChapterEpigraph.textContent = ch.epigraph;
    } else {
      els.readerChapterEpigraph.hidden = true;
    }

    // Build prose & inline illustrations
    els.readerBody.innerHTML = "";
    const illustList = [];

    ch.blocks.forEach((blk) => {
      if (blk.type === "p") {
        const p = document.createElement("p");
        const trimmed = (blk.text || "").trim();
        if (trimmed.startsWith("「") || trimmed.startsWith("『") || trimmed.startsWith("（")) {
          p.classList.add("is-dialogue");
        }
        p.innerHTML = blk.text;
        linkifyParagraphElement(p);
        els.readerBody.appendChild(p);
      } else if (blk.type === "break") {
        const div = document.createElement("div");
        div.className = "scene-break";
        div.textContent = "* * *";
        els.readerBody.appendChild(div);
      } else if (blk.type === "illust") {
        const illustIdx = illustList.length;
        illustList.push({ src: blk.src, caption: blk.caption || blk.alt || "" });

        const fig = document.createElement("figure");
        fig.className = "novel-illust";

        const btn = document.createElement("button");
        btn.type = "button";
        btn.className = "novel-illust-btn";
        btn.setAttribute("aria-label", "挿絵を拡大表示");

        const img = document.createElement("img");
        img.src = blk.src;
        img.alt = blk.alt || blk.caption || ch.title;
        btn.appendChild(img);

        btn.addEventListener("click", () => {
          openLightbox(illustList, illustIdx);
        });

        const cap = document.createElement("figcaption");
        cap.className = "novel-illust-caption";
        cap.innerHTML = `<span>${escapeHtml(blk.caption || "")}</span><span class="zoom-hint">クリックで拡大</span>`;

        fig.appendChild(btn);
        fig.appendChild(cap);
        els.readerBody.appendChild(fig);
      }
    });

    // Prev / Next buttons
    const prev = idx > 0 ? chapters[idx - 1] : null;
    const next = idx < chapters.length - 1 ? chapters[idx + 1] : null;

    if (prev) {
      els.btnPrevChapter.disabled = false;
      els.prevChapterTitle.textContent = `${prev.label} ${prev.title}`;
      els.btnPrevChapter.onclick = () => openChapter(prev.id);
    } else {
      els.btnPrevChapter.disabled = true;
      els.prevChapterTitle.textContent = "これが最初の章です";
      els.btnPrevChapter.onclick = null;
    }

    if (next) {
      els.btnNextChapter.disabled = false;
      els.nextChapterTitle.textContent = `${next.label} ${next.title}`;
      els.btnNextChapter.onclick = () => openChapter(next.id);
    } else {
      els.btnNextChapter.disabled = true;
      els.nextChapterTitle.textContent = "第1巻・最終章";
      els.btnNextChapter.onclick = null;
    }

    els.vol1FinalePanel.hidden = idx !== chapters.length - 1;
    els.chapterStatusNote.textContent = `${ch.label}（約${countChapterChars(ch).toLocaleString("ja-JP")}字）`;

    updateActiveTocItem();

    if (restoreScroll && state.progress.scrollByChapter && state.progress.scrollByChapter[ch.id]) {
      setTimeout(() => {
        window.scrollTo({ top: state.progress.scrollByChapter[ch.id], behavior: "instant" });
        updateScrollProgress();
      }, 30);
    } else {
      window.scrollTo({ top: 0, behavior: "instant" });
      updateScrollProgress();
    }
  }

  function updateScrollProgress() {
    if (!state.currentChapterId) {
      els.progressBar.style.width = "0%";
      return;
    }
    const scrollTop = window.scrollY || document.documentElement.scrollTop;
    const docHeight = document.documentElement.scrollHeight - window.innerHeight;
    const pct = docHeight > 0 ? Math.min(100, Math.max(0, (scrollTop / docHeight) * 100)) : 100;
    els.progressBar.style.width = pct.toFixed(1) + "%";

    state.progress.scrollByChapter = state.progress.scrollByChapter || {};
    state.progress.scrollByChapter[state.currentChapterId] = Math.round(scrollTop);

    if (pct >= 88) {
      state.progress.completed = state.progress.completed || [];
      if (!state.progress.completed.includes(state.currentChapterId)) {
        state.progress.completed.push(state.currentChapterId);
      }
    }
    saveProgress();
  }

  /* ------------------------------------------------------------------------
     Interactive True-Scale SVG Hand Blueprint (Female Characters)
     ------------------------------------------------------------------------ */
  function buildFemaleHandSvg(ch) {
    const fMap = {};
    ch.hand.fingers.forEach((f) => {
      fMap[f.key] = f.mm;
    });
    const nail = ch.hand.nailColor || "#F6ECE8";
    const showRef = state.prefs.showYukiRef !== false;

    // Coordinate baseline: palm knuckle ridge along y = 195..210
    const scale = 1.5;
    const base = {
      pinky: { x: 86, baseY: 206, w: 17, mm: fMap.pinky },
      ring: { x: 120, baseY: 196, w: 19, mm: fMap.ring },
      middle: { x: 154, baseY: 192, w: 20, mm: fMap.middle },
      index: { x: 188, baseY: 198, w: 19, mm: fMap.index }
    };

    const yukiMidTopY = base.middle.baseY - 78 * scale; // Yuki 7.8cm reference line (~y=75)
    const midDiff = Math.round(fMap.middle - 78);

    const fingerRects = Object.entries(base)
      .map(([key, b]) => {
        const lenPx = b.mm * scale;
        const topY = b.baseY - lenPx;
        const r = b.w / 2;
        const nailH = Math.max(10, Math.round(b.w * 0.62));
        const isMid = key === "middle";
        return `
          <g>
            <rect x="${b.x - r}" y="${topY}" width="${b.w}" height="${lenPx + 14}" rx="${r}"
              fill="#F5DFD3" stroke="${isMid ? "var(--accent)" : "#C6A495"}" stroke-width="${isMid ? 2.2 : 1.3}" />
            <rect x="${b.x - r + 2.5}" y="${topY + 2}" width="${b.w - 5}" height="${nailH}" rx="${(b.w - 5) / 2}"
              fill="${nail}" stroke="#C9A89B" stroke-width="0.9" />
            <line x1="${b.x - r + 4}" y1="${topY + lenPx * 0.36}" x2="${b.x + r - 4}" y2="${topY + lenPx * 0.36}" stroke="#D8B6A8" stroke-width="1" />
            <line x1="${b.x - r + 4}" y1="${topY + lenPx * 0.68}" x2="${b.x + r - 4}" y2="${topY + lenPx * 0.68}" stroke="#D8B6A8" stroke-width="1" />
            <text x="${b.x}" y="${topY - 7}" text-anchor="middle" font-size="10.5" font-weight="700"
              fill="${isMid ? "var(--accent)" : "var(--text-muted)"}">${b.mm}mm</text>
          </g>
        `;
      })
      .join("");

    // Thumb angled smoothly on right side (viewer facing dorsal right hand)
    const thumbLen = fMap.thumb * scale * 0.9;
    const thumbTipX = 224 + thumbLen * 0.56;
    const thumbTipY = 246 - thumbLen * 0.8;

    const refSvg = showRef
      ? `
        <line x1="22" y1="${yukiMidTopY.toFixed(1)}" x2="226" y2="${yukiMidTopY.toFixed(1)}"
          stroke="var(--accent)" stroke-width="1.5" stroke-dasharray="5 4" />
        <rect x="14" y="14" width="154" height="20" rx="4" fill="var(--bg-subtle)" stroke="var(--accent)" stroke-width="0.8" />
        <text x="91" y="28" text-anchor="middle" font-size="10" font-weight="700" fill="var(--accent)">
          ユウキ中指基準 78mm (+${midDiff}mm)
        </text>
        <line x1="32" y1="34" x2="32" y2="${yukiMidTopY.toFixed(1)}" stroke="var(--accent)" stroke-width="1" stroke-dasharray="2 2" />
      `
      : "";

    return `
      <svg viewBox="0 0 330 330" width="100%" style="max-height:290px;display:block;margin:0 auto;" role="img" aria-label="${escapeHtml(ch.fullName)}の五指計測図">
        <!-- Subtle graph grid -->
        <g stroke="var(--border)" stroke-width="0.6" opacity="0.6">
          <line x1="24" y1="68" x2="306" y2="68" />
          <line x1="24" y1="128" x2="306" y2="128" />
          <line x1="24" y1="188" x2="306" y2="188" />
          <line x1="24" y1="248" x2="306" y2="248" />
        </g>

        <!-- Palm & Wrist -->
        <path d="M 76 202 C 74 245, 86 280, 96 314 L 196 314 C 206 286, 224 262, 232 242 C 218 224, 206 206, 198 196 C 174 188, 114 190, 76 202 Z"
          fill="#F5DFD3" stroke="#C6A495" stroke-width="1.5" />

        <!-- Thumb -->
        <line x1="204" y1="262" x2="${thumbTipX.toFixed(1)}" y2="${thumbTipY.toFixed(1)}"
          stroke="#C6A495" stroke-width="20" stroke-linecap="round" />
        <line x1="204" y1="262" x2="${thumbTipX.toFixed(1)}" y2="${thumbTipY.toFixed(1)}"
          stroke="#F5DFD3" stroke-width="17.5" stroke-linecap="round" />
        <circle cx="${thumbTipX.toFixed(1)}" cy="${thumbTipY.toFixed(1)}" r="6" fill="${nail}" stroke="#C9A89B" stroke-width="0.9" />
        <text x="${(thumbTipX + 2).toFixed(1)}" y="${(thumbTipY - 15).toFixed(1)}" text-anchor="middle" font-size="10.5" font-weight="700" fill="var(--text-muted)">親指 ${fMap.thumb}mm</text>

        <!-- Four Fingers -->
        ${fingerRects}

        <!-- Middle Finger Reference Baseline -->
        ${refSvg}

        <!-- Knuckle guide & Hand Length note -->
        <text x="146" y="302" text-anchor="middle" font-size="11" font-weight="700" fill="#7D5D52">
          手長 ${ch.hand.lengthCm}cm ／ 手幅 ${ch.hand.widthCm}cm
        </text>
      </svg>
    `;
  }

  /* ------------------------------------------------------------------------
     Character Encyclopedia Modal
     ------------------------------------------------------------------------ */
  function openEncyclopedia(charId, tab) {
    state.activeEncyCharId = charId || state.activeEncyCharId || "erika";
    state.activeEncyTab = tab || state.activeEncyTab || "profile";
    state.activeHandPhotoIdx = 0;
    state.spoilerOpen = false;
    els.encyclopediaModal.hidden = false;
    document.body.style.overflow = "hidden";
    renderEncyclopedia();
  }

  function closeEncyclopedia() {
    els.encyclopediaModal.hidden = true;
    document.body.style.overflow = "";
  }

  function renderEncyclopedia() {
    const chars = getCharacters();
    const ch = getCharById(state.activeEncyCharId);

    // Update Roster Strip
    els.encyRosterStrip.innerHTML = "";
    chars.forEach((item) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "roster-pill" + (item.id === ch.id ? " is-active" : "");
      btn.innerHTML = `
        <img src="${escapeHtml(item.faceImage)}" alt="${escapeHtml(item.shortName)}" />
        <div class="roster-pill-text">
          <div class="roster-pill-name">${escapeHtml(item.shortName)}</div>
          <div class="roster-pill-sub">${item.gender === "female" ? `中指 ${item.middleFingerCm}cm` : `中指 ${item.middleFingerCm}cm`}</div>
        </div>
      `;
      btn.addEventListener("click", () => {
        state.activeEncyCharId = item.id;
        state.activeHandPhotoIdx = 0;
        state.spoilerOpen = false;
        renderEncyclopedia();
      });
      els.encyRosterStrip.appendChild(btn);
    });

    // Update Tab label dynamically by gender
    els.tabHandLabel.textContent = ch.gender === "female" ? "手元・くすぐり詳細" : "耐性・弱点データ";

    document.querySelectorAll("[data-ency-tab]").forEach((tBtn) => {
      const tName = tBtn.getAttribute("data-ency-tab");
      const active = tName === state.activeEncyTab;
      tBtn.classList.toggle("is-active", active);
      tBtn.setAttribute("aria-selected", active ? "true" : "false");
    });

    // Render active tab body
    if (state.activeEncyTab === "profile") {
      renderProfileTab(ch);
    } else if (state.activeEncyTab === "hands") {
      renderHandsTab(ch);
    } else {
      renderGalleryTab(ch);
    }
  }

  function renderProfileTab(ch) {
    const isFace = state.portraitMode === "face";
    const activeSrc = isFace ? ch.faceImage : ch.fullImage;
    const activeCap = isFace
      ? `${ch.fullName} — 顔アップ（タップで拡大）`
      : `${ch.fullName} — 全身立ち絵（タップで拡大）`;

    els.encyContent.innerHTML = `
      <div class="profile-layout">
        <div class="portrait-stage">
          <div class="portrait-toggle-row">
            <button type="button" id="btnModeFace" class="portrait-mode-btn ${isFace ? "is-active" : ""}">顔アップ</button>
            <button type="button" id="btnModeFull" class="portrait-mode-btn ${!isFace ? "is-active" : ""}">全身立ち絵</button>
          </div>
          <button type="button" id="btnZoomPortrait" class="portrait-frame ${isFace ? "is-face" : ""}" aria-label="画像を拡大表示">
            <img src="${escapeHtml(activeSrc)}" alt="${escapeHtml(ch.fullName)}" />
          </button>
          <div class="portrait-caption">${escapeHtml(activeCap)}</div>
        </div>

        <div>
          <div class="profile-header-block">
            <span class="profile-role-pill">${escapeHtml(ch.roleBadge)}</span>
            <h2 id="encyCharName" class="profile-fullname">${escapeHtml(ch.fullName)}（${escapeHtml(ch.shortName)}）</h2>
            <div class="profile-reading">${escapeHtml(ch.reading)} ／ ${ch.age}歳 ／ 一人称「${escapeHtml(ch.firstPerson)}」</div>
          </div>

          <div class="vitals-grid">
            <div class="vital-item"><div class="vital-label">職業</div><div class="vital-val">${escapeHtml(ch.job)}</div></div>
            <div class="vital-item"><div class="vital-label">髪型・外見</div><div class="vital-val">${escapeHtml(ch.hair)}</div></div>
            <div class="vital-item"><div class="vital-label">身長 / 体重</div><div class="vital-val">${escapeHtml(ch.height)} / ${escapeHtml(ch.weight)}</div></div>
            <div class="vital-item"><div class="vital-label">股下 / 中指の長さ</div><div class="vital-val">${escapeHtml(ch.inseam)} / <strong style="color:var(--accent)">${ch.middleFingerCm}cm</strong></div></div>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">性格・立ち位置</div>
            <p class="dossier-text">${escapeHtml(ch.personality)}</p>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">特技・能力</div>
            <p class="dossier-text">${escapeHtml(ch.skills)}</p>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">詳細プロフィール</div>
            <p class="dossier-text">${escapeHtml(ch.details)}</p>
          </div>

          <div class="spoiler-box">
            <button type="button" id="btnToggleSpoiler" class="spoiler-toggle">
              <span>${state.spoilerOpen ? "▼ 第1巻の裏設定・ネタバレを隠す" : "▶ 第1巻の裏設定・秘密（ネタバレあり）を表示"}</span>
            </button>
            ${state.spoilerOpen ? `<div class="spoiler-body">${escapeHtml(ch.secretSpoiler)}</div>` : ""}
          </div>
        </div>
      </div>
    `;

    document.getElementById("btnModeFace").addEventListener("click", () => {
      state.portraitMode = "face";
      renderProfileTab(ch);
    });
    document.getElementById("btnModeFull").addEventListener("click", () => {
      state.portraitMode = "full";
      renderProfileTab(ch);
    });
    document.getElementById("btnZoomPortrait").addEventListener("click", () => {
      openLightbox(
        [
          { src: ch.faceImage, caption: `${ch.fullName} — 顔アップ` },
          { src: ch.fullImage, caption: `${ch.fullName} — 全身立ち絵（${ch.height}）` }
        ],
        isFace ? 0 : 1
      );
    });
    document.getElementById("btnToggleSpoiler").addEventListener("click", () => {
      state.spoilerOpen = !state.spoilerOpen;
      renderProfileTab(ch);
    });
  }

  function renderHandsTab(ch) {
    if (ch.gender !== "female") {
      const rp = ch.resistanceProfile;
      els.encyContent.innerHTML = `
        <div class="male-resist-box">
          <div class="profile-role-pill">MALE TARGET DATA — くすぐられ耐性プロファイル</div>
          <h3 class="profile-fullname" style="font-size:22px;margin-top:4px;">${escapeHtml(ch.fullName)}（${escapeHtml(ch.shortName)}）</h3>

          <div class="dossier-block" style="margin-top:16px;">
            <div class="dossier-heading">手のサイズ感</div>
            <p class="dossier-text">${escapeHtml(ch.maleHandSummary)}</p>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">くすぐり耐性スコア：${escapeHtml(rp.label)}</div>
            <div class="resist-meter"><div class="resist-fill" style="width:${rp.level}%"></div></div>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">急所・弱い部位</div>
            <div class="spot-tags">
              ${rp.weakSpots.map((s) => `<span class="spot-tag">${escapeHtml(s)}</span>`).join("")}
            </div>
          </div>

          <div class="dossier-block">
            <div class="dossier-heading">くすぐられた際の反応</div>
            <p class="dossier-text">${escapeHtml(rp.reaction)}</p>
          </div>
        </div>
      `;
      return;
    }

    const h = ch.hand;
    const midDiff = Math.round((ch.middleFingerCm - 7.8) * 10);
    const yukiMarkerPct = ((78 / 92) * 100).toFixed(2);
    const showRef = state.prefs.showYukiRef !== false;

    const fingerRowsHtml = h.fingers
      .map((f) => {
        const wPct = Math.min(100, (f.mm / 92) * 100).toFixed(2);
        const isMid = f.key === "middle";
        return `
          <div class="finger-row">
            <div class="finger-name">${escapeHtml(f.label)}</div>
            <div class="finger-track">
              <div class="finger-fill ${isMid ? "is-middle" : ""}" style="width:${wPct}%"></div>
              ${showRef ? `<div class="yuki-marker-line" style="left:${yukiMarkerPct}%" title="ユウキの中指: 7.8cm (78mm)"></div>` : ""}
            </div>
            <div class="finger-measure">${f.cm.toFixed(1)}cm <span>(${f.mm}mm)</span></div>
          </div>
        `;
      })
      .join("");

    const handPhotos = Array.isArray(ch.handPhotos) && ch.handPhotos.length
      ? ch.handPhotos
      : [{ id: "default", label: "実写手元", src: ch.handImage, note: ch.handImageNote || "" }];
    const activeIdx = Math.max(0, Math.min(state.activeHandPhotoIdx || 0, handPhotos.length - 1));
    const activePhoto = handPhotos[activeIdx];
    const hasMultiAngles = handPhotos.length > 1;

    const angleTabsHtml = hasMultiAngles
      ? `<div class="hand-angle-tabs" role="tablist" aria-label="手元アングル切替">
          ${handPhotos
            .map(
              (p, i) =>
                `<button type="button" class="hand-angle-btn ${i === activeIdx ? "is-active" : ""}" data-hand-angle-idx="${i}" role="tab" aria-selected="${i === activeIdx ? "true" : "false"}">${escapeHtml(p.label)}</button>`
            )
            .join("")}
        </div>`
      : "";

    const thumbStripHtml = hasMultiAngles
      ? `<div class="hand-thumb-strip">
          ${handPhotos
            .map(
              (p, i) => `
              <button type="button" class="hand-thumb-btn ${i === activeIdx ? "is-active" : ""}" data-hand-thumb-idx="${i}" aria-label="${escapeHtml(p.label)}を表示">
                <img src="${escapeHtml(p.src)}" alt="${escapeHtml(p.label)}" />
                <span>${escapeHtml(p.label)}</span>
              </button>`
            )
            .join("")}
        </div>`
      : "";

    els.encyContent.innerHTML = `
      <div class="hand-dossier-grid">
        <div>
          <div class="hand-photo-card">
            ${angleTabsHtml}
            <div class="hand-photo-stage">
              <button type="button" id="btnZoomHandPhoto" class="hand-photo-btn" aria-label="手元画像を拡大表示">
                <img src="${escapeHtml(activePhoto.src)}" alt="${escapeHtml(ch.fullName)}の手元クローズアップ（${escapeHtml(activePhoto.label)}）" />
              </button>
              ${hasMultiAngles ? `<span class="hand-angle-counter">${activeIdx + 1} / ${handPhotos.length}・${escapeHtml(activePhoto.label)}</span>` : ""}
            </div>
            ${thumbStripHtml}
            <div class="hand-photo-note">${escapeHtml(activePhoto.note || ch.handImageNote || "")}</div>
          </div>

          <div class="svg-hand-card">
            <div class="svg-hand-head">
              <span class="svg-hand-title">実寸比例・五指シルエット比較図</span>
              <button type="button" id="btnToggleYukiRef" class="ref-toggle-btn ${showRef ? "" : "is-off"}">
                ユウキ(78mm)比較線: ${showRef ? "表示中" : "OFF"}
              </button>
            </div>
            <div id="svgHandHost">${buildFemaleHandSvg(ch)}</div>
          </div>
        </div>

        <div>
          <div class="hand-dims-row">
            <div class="dim-box">
              <div class="dim-label">手長（手首〜中指先）</div>
              <div class="dim-val">${h.lengthCm} cm</div>
            </div>
            <div class="dim-box">
              <div class="dim-label">手幅（掌幅）</div>
              <div class="dim-val">${h.widthCm} cm</div>
            </div>
            <div class="dim-box">
              <div class="dim-label">最大開幅</div>
              <div class="dim-val">${h.maxSpanCm} cm</div>
            </div>
          </div>

          <div class="finger-bars-card">
            <div class="finger-bars-header">
              <span class="finger-bars-title">各指の長さ（全5本・cm / mm併記）</span>
              <span class="finger-diff-badge">ユウキの中指より +${midDiff}mm</span>
            </div>
            ${fingerRowsHtml}
          </div>

          <div class="tickle-spec-card">
            <div class="dossier-heading">質感・リーチ特徴</div>
            <p class="dossier-text" style="margin-bottom:14px;">${escapeHtml(h.reachNote)}。<br/>${escapeHtml(h.textureNote)}</p>

            <div class="dossier-heading">得意なくすぐる部位</div>
            <div class="spot-tags">
              ${h.tickleSpots.map((s) => `<span class="spot-tag">${escapeHtml(s)}</span>`).join("")}
            </div>

            <div class="dossier-heading">得意なくすぐり方・手の動かし方</div>
            <div class="style-cat-badge">${escapeHtml(h.tickleCategory)}</div>
            <p class="dossier-text">${escapeHtml(h.tickleStyle)}</p>
          </div>
        </div>
      </div>
    `;

    document.querySelectorAll("[data-hand-angle-idx], [data-hand-thumb-idx]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const raw = btn.getAttribute("data-hand-angle-idx") ?? btn.getAttribute("data-hand-thumb-idx");
        const nextIdx = Number(raw);
        if (!Number.isNaN(nextIdx)) {
          state.activeHandPhotoIdx = nextIdx;
          renderHandsTab(ch);
        }
      });
    });

    document.getElementById("btnZoomHandPhoto").addEventListener("click", () => {
      const lightboxPhotos = handPhotos.map((p) => ({
        src: p.src,
        caption: `${ch.fullName} — ${p.label}（中指 ${ch.middleFingerCm}cm）`
      }));
      openLightbox(lightboxPhotos, activeIdx);
    });
    document.getElementById("btnToggleYukiRef").addEventListener("click", () => {
      state.prefs.showYukiRef = !showRef;
      savePrefs();
      renderHandsTab(ch);
    });
  }

  function renderGalleryTab(ch) {
    const items = ch.gallery || [];
    els.encyContent.innerHTML = `<div id="encyGalleryGrid" class="gallery-grid"></div>`;
    const grid = document.getElementById("encyGalleryGrid");
    items.forEach((item, idx) => {
      const card = document.createElement("button");
      card.type = "button";
      card.className = "gallery-card";
      card.innerHTML = `
        <div class="gallery-thumb-wrap">
          <img src="${escapeHtml(item.src)}" alt="${escapeHtml(item.caption)}" />
        </div>
        <div class="gallery-meta">
          <div class="gallery-tag">${escapeHtml(item.tag)}</div>
          <div class="gallery-caption">${escapeHtml(item.caption)}</div>
        </div>
      `;
      card.addEventListener("click", () => openLightbox(items, idx));
      grid.appendChild(card);
    });
  }

  /* ------------------------------------------------------------------------
     Series Roadmap Modal
     ------------------------------------------------------------------------ */
  function openSeriesModal() {
    const meta = window.NOVEL_META;
    els.seriesBody.innerHTML = (meta.seriesArc || [])
      .map(
        (v) => `
      <div class="series-vol-card ${v.isCurrent ? "is-current" : ""}">
        <div class="series-vol-head">
          <span class="series-vol-num">${escapeHtml(v.vol)}</span>
          <span class="series-vol-status">${escapeHtml(v.status)}</span>
        </div>
        <h3 class="series-vol-title">『${escapeHtml(v.title)}』</h3>
        <p class="series-vol-summary">${escapeHtml(v.summary)}</p>
      </div>
    `
      )
      .join("");
    els.seriesModal.hidden = false;
    document.body.style.overflow = "hidden";
  }

  function closeSeriesModal() {
    els.seriesModal.hidden = true;
    document.body.style.overflow = "";
  }

  /* ------------------------------------------------------------------------
     Lightbox
     ------------------------------------------------------------------------ */
  function openLightbox(items, startIndex) {
    state.lightboxItems = items || [];
    state.lightboxIndex = Math.max(0, Math.min(startIndex || 0, state.lightboxItems.length - 1));
    renderLightbox();
    els.lightboxModal.hidden = false;
  }

  function closeLightbox() {
    els.lightboxModal.hidden = true;
  }

  function renderLightbox() {
    const item = state.lightboxItems[state.lightboxIndex];
    if (!item) return;
    els.lightboxImg.src = item.src;
    els.lightboxImg.alt = item.caption || "";
    els.lightboxCaption.textContent = item.caption || "";
    const multi = state.lightboxItems.length > 1;
    els.btnLightboxPrev.hidden = !multi;
    els.btnLightboxNext.hidden = !multi;
  }

  function stepLightbox(delta) {
    if (state.lightboxItems.length <= 1) return;
    state.lightboxIndex = (state.lightboxIndex + delta + state.lightboxItems.length) % state.lightboxItems.length;
    renderLightbox();
  }

  /* ------------------------------------------------------------------------
     TOC Drawer & Settings Popover Controls
     ------------------------------------------------------------------------ */
  function openToc() {
    els.tocBackdrop.hidden = false;
    els.tocDrawer.classList.add("is-open");
    els.tocDrawer.setAttribute("aria-hidden", "false");
  }

  function closeToc() {
    els.tocBackdrop.hidden = true;
    els.tocDrawer.classList.remove("is-open");
    els.tocDrawer.setAttribute("aria-hidden", "true");
  }

  function toggleSettings(forceOpen) {
    const willOpen = typeof forceOpen === "boolean" ? forceOpen : els.settingsPopover.hidden;
    els.settingsPopover.hidden = !willOpen;
    els.btnToggleSettings.setAttribute("aria-expanded", willOpen ? "true" : "false");
  }

  /* ------------------------------------------------------------------------
     Event Wiring & Boot
     ------------------------------------------------------------------------ */
  function bindEvents() {
    els.btnGoCover.addEventListener("click", showCover);
    els.btnBackToCoverTop.addEventListener("click", showCover);

    els.btnToggleToc.addEventListener("click", openToc);
    els.btnCloseToc.addEventListener("click", closeToc);
    els.tocBackdrop.addEventListener("click", closeToc);
    els.btnTocGoCover.addEventListener("click", () => {
      closeToc();
      showCover();
    });
    els.btnTocOpenSeries.addEventListener("click", () => {
      closeToc();
      openSeriesModal();
    });

    els.btnToggleSettings.addEventListener("click", (e) => {
      e.stopPropagation();
      toggleSettings();
    });
    els.settingsPopover.addEventListener("click", (e) => e.stopPropagation());
    document.addEventListener("click", () => {
      if (!els.settingsPopover.hidden) {
        toggleSettings(false);
      }
    });

    document.querySelectorAll("[data-theme-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.prefs.theme = btn.getAttribute("data-theme-opt");
        savePrefs();
        applyPrefs();
      });
    });
    document.querySelectorAll("[data-size-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.prefs.fontSize = Number(btn.getAttribute("data-size-opt"));
        savePrefs();
        applyPrefs();
      });
    });
    document.querySelectorAll("[data-font-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.prefs.fontFamily = btn.getAttribute("data-font-opt");
        savePrefs();
        applyPrefs();
      });
    });
    document.querySelectorAll("[data-leading-opt]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.prefs.lineHeight = Number(btn.getAttribute("data-leading-opt"));
        savePrefs();
        applyPrefs();
      });
    });
    els.btnToggleCharLinks.addEventListener("click", () => {
      state.prefs.charLinks = !state.prefs.charLinks;
      savePrefs();
      applyPrefs();
    });

    els.btnStartReading.addEventListener("click", () => {
      const chs = getChapters();
      if (chs.length) openChapter(chs[0].id, false);
    });
    els.btnResumeReading.addEventListener("click", () => {
      if (state.progress.lastChapterId) openChapter(state.progress.lastChapterId, true);
    });
    els.btnCoverEncyclopedia.addEventListener("click", () => openEncyclopedia("erika", "profile"));
    els.btnCastSeeAll.addEventListener("click", () => openEncyclopedia("erika", "hands"));
    els.btnOpenEncyclopedia.addEventListener("click", () => openEncyclopedia(state.activeEncyCharId, state.activeEncyTab));
    els.btnCloseEncyclopedia.addEventListener("click", closeEncyclopedia);
    els.encyclopediaModal.addEventListener("click", (e) => {
      if (e.target === els.encyclopediaModal) closeEncyclopedia();
    });

    document.querySelectorAll("[data-ency-tab]").forEach((btn) => {
      btn.addEventListener("click", () => {
        state.activeEncyTab = btn.getAttribute("data-ency-tab");
        renderEncyclopedia();
      });
    });

    els.btnOpenSeries.addEventListener("click", openSeriesModal);
    els.btnCoverSeriesModal.addEventListener("click", openSeriesModal);
    els.btnFinaleSeries.addEventListener("click", openSeriesModal);
    els.btnFinaleEncyclopedia.addEventListener("click", () => {
      state.spoilerOpen = true;
      openEncyclopedia("erika", "profile");
    });
    els.btnCloseSeries.addEventListener("click", closeSeriesModal);
    els.seriesModal.addEventListener("click", (e) => {
      if (e.target === els.seriesModal) closeSeriesModal();
    });

    els.btnLightboxClose.addEventListener("click", closeLightbox);
    els.btnLightboxPrev.addEventListener("click", () => stepLightbox(-1));
    els.btnLightboxNext.addEventListener("click", () => stepLightbox(1));
    els.lightboxModal.addEventListener("click", (e) => {
      if (e.target === els.lightboxModal) closeLightbox();
    });

    els.btnLockApp.addEventListener("click", lockApp);

    window.addEventListener("scroll", updateScrollProgress, { passive: true });
    document.addEventListener("keydown", (e) => {
      if (!els.authGate.hidden) return;
      if (!els.lightboxModal.hidden) {
        if (e.key === "Escape") closeLightbox();
        if (e.key === "ArrowLeft") stepLightbox(-1);
        if (e.key === "ArrowRight") stepLightbox(1);
        return;
      }
      if (e.key === "Escape") {
        if (!els.encyclopediaModal.hidden) closeEncyclopedia();
        else if (!els.seriesModal.hidden) closeSeriesModal();
        else if (els.tocDrawer.classList.contains("is-open")) closeToc();
        else if (!els.settingsPopover.hidden) toggleSettings(false);
      }
    });
  }

  function preloadAllImages() {
    const urls = new Set();
    getCharacters().forEach((c) => {
      if (c.faceImage) urls.add(c.faceImage);
      if (c.fullImage) urls.add(c.fullImage);
      if (c.handImage) urls.add(c.handImage);
      (c.handPhotos || []).forEach((p) => {
        if (p.src) urls.add(p.src);
      });
      (c.gallery || []).forEach((g) => {
        if (g.src) urls.add(g.src);
      });
    });
    getChapters().forEach((ch) => {
      (ch.blocks || []).forEach((b) => {
        if (b.type === "illust" && b.src) urls.add(b.src);
      });
    });
    const queue = Array.from(urls);
    function pump() {
      if (!queue.length || els.appShell.hidden) return;
      const src = queue.shift();
      const img = new Image();
      img.onload = img.onerror = () => setTimeout(pump, 20);
      img.src = src;
    }
    setTimeout(() => {
      pump();
      pump();
    }, 150);
  }

  function sha256FallbackHex(ascii) {
    function rightRotate(value, amount) {
      return (value >>> amount) | (value << (32 - amount));
    }
    const maxWord = Math.pow(2, 32);
    const words = [];
    const bytes = unescape(encodeURIComponent(ascii));
    const bitLen = bytes.length * 8;
    const hash = [
      0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
      0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
    ];
    const k = [
      0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
      0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
      0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
      0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
      0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
      0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
      0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
      0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
    ];
    for (let i = 0; i < bytes.length; i++) {
      words[i >> 2] |= bytes.charCodeAt(i) << ((3 - (i % 4)) * 8);
    }
    words[bytes.length >> 2] |= 0x80 << ((3 - (bytes.length % 4)) * 8);
    const paddedLen = (((bytes.length + 8) >> 6) + 1) * 16;
    while (words.length < paddedLen) words.push(0);
    words[paddedLen - 1] = bitLen % maxWord;
    words[paddedLen - 2] = Math.floor(bitLen / maxWord);
    const w = new Array(64);
    for (let i = 0; i < paddedLen; i += 16) {
      for (let t = 0; t < 16; t++) w[t] = words[i + t] | 0;
      for (let t = 16; t < 64; t++) {
        const s0 = rightRotate(w[t - 15], 7) ^ rightRotate(w[t - 15], 18) ^ (w[t - 15] >>> 3);
        const s1 = rightRotate(w[t - 2], 17) ^ rightRotate(w[t - 2], 19) ^ (w[t - 2] >>> 10);
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      let [a, b, c, d, e, f, g, h] = hash;
      for (let t = 0; t < 64; t++) {
        const S1 = rightRotate(e, 6) ^ rightRotate(e, 11) ^ rightRotate(e, 25);
        const ch = (e & f) ^ (~e & g);
        const temp1 = (h + S1 + ch + k[t] + w[t]) | 0;
        const S0 = rightRotate(a, 2) ^ rightRotate(a, 13) ^ rightRotate(a, 22);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + temp1) | 0;
        d = c; c = b; b = a; a = (temp1 + temp2) | 0;
      }
      hash[0] = (hash[0] + a) | 0; hash[1] = (hash[1] + b) | 0;
      hash[2] = (hash[2] + c) | 0; hash[3] = (hash[3] + d) | 0;
      hash[4] = (hash[4] + e) | 0; hash[5] = (hash[5] + f) | 0;
      hash[6] = (hash[6] + g) | 0; hash[7] = (hash[7] + h) | 0;
    }
    return hash.map((v) => (v >>> 0).toString(16).padStart(8, "0")).join("");
  }

  async function sha256Hex(str) {
    try {
      if (window.crypto && window.crypto.subtle) {
        const buf = new TextEncoder().encode(str);
        const digest = await window.crypto.subtle.digest("SHA-256", buf);
        return Array.from(new Uint8Array(digest))
          .map((b) => b.toString(16).padStart(2, "0"))
          .join("");
      }
    } catch (_) {}
    return sha256FallbackHex(str);
  }

  let appBooted = false;

  function unlockApp() {
    try {
      sessionStorage.setItem(STORAGE_AUTH_KEY, "1");
    } catch (_) {}
    els.authError.hidden = true;
    els.authGate.hidden = true;
    els.appShell.hidden = false;
    if (!appBooted) {
      appBooted = true;
      applyPrefs();
      renderCoverAndToc();
      bindEvents();
      preloadAllImages();
    }
  }

  function lockApp() {
    try {
      sessionStorage.removeItem(STORAGE_AUTH_KEY);
    } catch (_) {}
    closeLightbox();
    closeEncyclopedia();
    closeSeriesModal();
    closeToc();
    toggleSettings(false);
    els.appShell.hidden = true;
    els.authGate.hidden = false;
    els.authError.hidden = true;
    els.authInput.value = "";
    els.authInput.focus();
  }

  function wireAuthGate() {
    els.authForm.addEventListener("submit", async (e) => {
      e.preventDefault();
      const entered = (els.authInput.value || "").trim();
      const digest = await sha256Hex(entered);
      if (digest === PASS_SHA256) {
        unlockApp();
      } else {
        els.authError.hidden = false;
        els.authInput.value = "";
        els.authInput.focus();
        const card = els.authGate.querySelector(".auth-card");
        if (card) {
          card.classList.remove("is-shake");
          void card.offsetWidth;
          card.classList.add("is-shake");
        }
      }
    });
  }

  function init() {
    wireAuthGate();
    let unlocked = false;
    try {
      unlocked = sessionStorage.getItem(STORAGE_AUTH_KEY) === "1";
    } catch (_) {}
    if (unlocked) {
      unlockApp();
    } else {
      els.appShell.hidden = true;
      els.authGate.hidden = false;
      els.authInput.focus();
    }
  }

  init();
})();
