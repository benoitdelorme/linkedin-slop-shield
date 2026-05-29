(() => {
  const EXTENSION_NAME = "LinkedIn AI Hider";
  const API_NAME = "__linkedinAiHider";
  const HIDDEN_CLASS = "linkedin-ai-filter-hidden";
  const TEXT_SELECTOR = "[data-display-contents]";
  const FEED_SELECTOR = "main, [role='main'], .scaffold-finite-scroll__content";
  const POST_SELECTORS = [
    "[data-view-name='feed-full-update']",
    ".feed-shared-update-v2",
    "[data-finite-scroll-hotkey-item]",
    ".occludable-update",
    "article",
    "[role='article']",
    "[data-urn*='urn:li:activity']",
    "[data-id*='urn:li:activity']",
    "[data-urn*='urn:li:share']",
    "[data-id*='urn:li:share']"
  ];
  const FALLBACK_POST_SELECTOR = ".scaffold-finite-scroll__content > div";
  const DEBUG =
    window.localStorage.getItem("linkedin-ai-filter-debug") === "1";

  const AI_PATTERNS = [
    /(^|[^\p{L}\p{N}_])#?AI(?=$|[^\p{L}\p{N}_])/u,
    /(^|[^\p{L}\p{N}_])#?IA(?=$|[^\p{L}\p{N}_])/u,
    /(^|[^\p{L}\p{N}_])A\.I\.(?=$|[^\p{L}\p{N}_])/u,
    /(^|[^\p{L}\p{N}_])I\.A\.(?=$|[^\p{L}\p{N}_])/u,
    /(^|[^\p{L}\p{N}_])#(?:ai|ia)(?=$|[^\p{L}\p{N}_])/iu,
    /\bGenAI\b/i,
    /\bLLM\b/i,
    /\bGPT(?:-\d+[a-z]?(?:\.\d+)?)?\b/i,
    /\bChatGPT\b/i,
    /\bOpenAI\b/i,
    /\bClaude\b/i,
    /\bGemini\b/i,
    /\bCopilot\b/i,
    /\bMistral\b/i,
    /\bMidjourney\b/i,
    /\bDALL[\s.-]?E\b/i,
    /\bStable Diffusion\b/i,
    /\bartificial intelligence\b/i,
    /\bintelligence artificielle\b/i,
    /\bmachine learning\b/i,
    /\bdeep learning\b/i,
    /\bgenerative AI\b/i,
    /\bAI generative\b/i,
    /\bIA generative\b/i,
    /\bAI agent(?:s)?\b/i,
    /\bagents? IA\b/i,
    /\blarge language model(?:s)?\b/i,
    /\bmodele(?:s)? de langage\b/i
  ];

  const lastScannedText = new WeakMap();
  let scanTimer = 0;
  let observer = null;
  let totalHidden = 0;
  let scanNumber = 0;
  let verboseScansRemaining = 4;

  function log(...args) {
    console.info(`[${EXTENSION_NAME}]`, ...args);
  }

  function debug(...args) {
    if (DEBUG) log(...args);
  }

  function installStyle() {
    if (document.getElementById("linkedin-ai-filter-style")) return;

    const style = document.createElement("style");
    style.id = "linkedin-ai-filter-style";
    style.textContent = `
      .${HIDDEN_CLASS} {
        display: none !important;
      }
    `;
    (document.head || document.documentElement).append(style);
  }

  function normalizeText(text) {
    return text.normalize("NFD").replace(/[\u0300-\u036f]/g, "");
  }

  function isAiPost(text) {
    const normalizedText = normalizeText(text);
    return AI_PATTERNS.some((pattern) => pattern.test(normalizedText));
  }

  function isInsideFeed(element) {
    return Boolean(element?.closest(FEED_SELECTOR));
  }

  function getPostFromKnownSelectors(element) {
    for (const selector of POST_SELECTORS) {
      const post = element.closest(selector);
      if (post && isInsideFeed(post)) return post;
    }

    return null;
  }

  function getFallbackPost(element) {
    const fallbackPost = element.closest(FALLBACK_POST_SELECTOR);
    if (fallbackPost && isInsideFeed(fallbackPost)) return fallbackPost;

    let current = element.parentElement;
    let candidate = null;

    for (let depth = 0; current && depth < 12; depth += 1) {
      if (
        current === document.body ||
        current === document.documentElement ||
        current.matches("aside, header, nav, footer")
      ) {
        break;
      }

      if (isInsideFeed(current) && current.querySelector(TEXT_SELECTOR)) {
        const rect = current.getBoundingClientRect();
        const textLength = current.textContent.trim().length;
        const looksLikePost =
          current.matches("li, .artdeco-card, [data-id], [data-urn]") ||
          (rect.width >= 300 && (rect.height >= 120 || textLength >= 180));

        if (looksLikePost) candidate = current;

        if (current.parentElement?.matches(".scaffold-finite-scroll__content")) {
          return current;
        }
      }

      current = current.parentElement;
    }

    return candidate;
  }

  function getPost(element) {
    return getPostFromKnownSelectors(element) || getFallbackPost(element);
  }

  function getTextBlocks(root) {
    if (root.nodeType !== Node.ELEMENT_NODE && root !== document) return [];

    if (root !== document && root.matches?.(TEXT_SELECTOR)) {
      return [root];
    }

    return Array.from(root.querySelectorAll?.(TEXT_SELECTOR) || []);
  }

  function hidePost(post, text) {
    post.classList.add(HIDDEN_CLASS);
    totalHidden += 1;
    log(`post masque #${totalHidden}`, text.slice(0, 180));
  }

  function scan(root = document, options = {}) {
    installStyle();
    scanNumber += 1;

    const textBlocks = getTextBlocks(root);
    const posts = new Set();
    let unresolvedTextBlocks = 0;

    for (const block of textBlocks) {
      const post = getPost(block);
      if (post) {
        posts.add(post);
      } else {
        unresolvedTextBlocks += 1;
      }
    }

    let hiddenThisScan = 0;
    for (const post of posts) {
      if (post.classList.contains(HIDDEN_CLASS)) continue;

      const text = post.textContent.trim();
      if (!text || lastScannedText.get(post) === text) continue;

      lastScannedText.set(post, text);

      if (isAiPost(text)) {
        hidePost(post, text);
        hiddenThisScan += 1;
      }
    }

    const summary = {
      scan: scanNumber,
      dataDisplayContents: textBlocks.length,
      resolvedPosts: posts.size,
      unresolvedTextBlocks,
      hiddenThisScan,
      totalHidden
    };

    if (options.forceLog || verboseScansRemaining > 0 || DEBUG) {
      log("scan", summary);
      verboseScansRemaining = Math.max(0, verboseScansRemaining - 1);
    }

    return summary;
  }

  function scheduleScan(root = document, delay = 300) {
    window.clearTimeout(scanTimer);
    scanTimer = window.setTimeout(() => scan(root), delay);
  }

  function observeFeed() {
    if (observer || !document.body) return;

    observer = new MutationObserver((mutations) => {
      for (const mutation of mutations) {
        for (const node of mutation.addedNodes) {
          if (
            node.nodeType === Node.ELEMENT_NODE &&
            (node.matches?.(TEXT_SELECTOR) || node.querySelector?.(TEXT_SELECTOR))
          ) {
            scheduleScan(document, 600);
            return;
          }
        }
      }
    });

    observer.observe(document.body, {
      childList: true,
      subtree: true
    });
  }

  function getDiagnostics() {
    installStyle();

    const textBlocks = getTextBlocks(document);
    const rows = textBlocks.slice(0, 30).map((block, index) => {
      const text = block.textContent.trim();
      const post = getPost(block);

      return {
        index,
        textLength: text.length,
        aiMatch: isAiPost(text),
        postFound: Boolean(post),
        postTag: post?.tagName?.toLowerCase() || null,
        postClass: post?.className?.toString().slice(0, 100) || null,
        sample: text.slice(0, 120)
      };
    });

    const diagnostics = {
      url: window.location.href,
      dataDisplayContents: textBlocks.length,
      resolvedPosts: rows.filter((row) => row.postFound).length,
      aiTextBlocks: rows.filter((row) => row.aiMatch).length,
      sampledRows: rows
    };

    log("diagnostic", diagnostics);
    if (console.table) console.table(rows);

    return diagnostics;
  }

  function exposeApi() {
    window[API_NAME] = {
      diagnose: getDiagnostics,
      scan: () => scan(document, { forceLog: true }),
      count: () => document.querySelectorAll(TEXT_SELECTOR).length,
      selector: TEXT_SELECTOR
    };
  }

  function start() {
    log("active on linkedin.com");
    exposeApi();

    window.setTimeout(() => scan(document), 2500);
    window.setTimeout(() => scan(document), 5000);
    window.setTimeout(() => scan(document), 9000);
    window.setTimeout(() => scan(document), 15000);
    window.setTimeout(observeFeed, 5000);

    window.addEventListener(
      "scroll",
      () => {
        scheduleScan(document, 800);
      },
      { passive: true }
    );
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", start, { once: true });
  } else {
    start();
  }
})();
