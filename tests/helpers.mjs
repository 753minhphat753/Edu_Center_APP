import { createRequire } from "node:module";
import http from "node:http";
import fs from "node:fs";
import path from "node:path";

export const REPO_ROOT = path.resolve(import.meta.dirname, "..");
export const E2E_DEPS_DIR =
  process.env.CLP_E2E_DEPS ||
  "C:\\Users\\ROG\\.gemini\\antigravity\\scratch\\teamwork\\dcce698f-8222-408e-a211-fafce4e4e95d\\e2e_deps";

export class HarnessInfraError extends Error {
  constructor(message, cause) {
    super(message);
    this.name = "HarnessInfraError";
    this.cause = cause;
  }
}

export function assert(condition, message) {
  if (!condition) {
    throw new Error(message || "Assertion failed");
  }
}

export function assertMatch(text, regex, message) {
  const s = String(text ?? "");
  if (!regex.test(s)) {
    throw new Error(`${message || "Pattern mismatch"}: expected ${regex} to match "${s.slice(0, 220)}"`);
  }
}

export function assertIncludes(haystack, needle, message) {
  const s = String(haystack ?? "");
  if (!s.includes(needle)) {
    throw new Error(`${message || "Substring missing"}: expected "${needle}" in "${s.slice(0, 220)}"`);
  }
}

export function loadPlaywright() {
  try {
    const pkgPath = path.join(E2E_DEPS_DIR, "package.json");
    if (!fs.existsSync(pkgPath)) {
      throw new Error(`Missing ${pkgPath}`);
    }
    const requireFromDeps = createRequire(pkgPath);
    return requireFromDeps("playwright-core");
  } catch (err) {
    throw new HarnessInfraError(
      `Cannot load playwright-core from ${E2E_DEPS_DIR}: ${err.message}`,
      err
    );
  }
}

const BROWSER_CANDIDATES = [
  process.env.CLP_BROWSER_PATH,
  "C:\\Program Files (x86)\\Google\\Chrome\\Application\\chrome.exe",
  "C:\\Program Files\\Google\\Chrome\\Application\\chrome.exe",
  process.env.LOCALAPPDATA
    ? path.join(process.env.LOCALAPPDATA, "Google\\Chrome\\Application\\chrome.exe")
    : null,
  "C:\\Program Files (x86)\\Microsoft\\Edge\\Application\\msedge.exe",
  "C:\\Program Files\\Microsoft\\Edge\\Application\\msedge.exe"
].filter(Boolean);

export function resolveBrowserExecutable() {
  for (const candidate of BROWSER_CANDIDATES) {
    if (fs.existsSync(candidate)) return candidate;
  }
  throw new HarnessInfraError(
    `No Chrome/Edge binary found. Checked: ${BROWSER_CANDIDATES.join(", ")}`
  );
}

export async function launchBrowser({ headed = false } = {}) {
  const pw = loadPlaywright();
  const executablePath = resolveBrowserExecutable();
  try {
    return await pw.chromium.launch({
      executablePath,
      headless: !headed,
      args: [
        "--disable-gpu",
        "--no-first-run",
        "--no-default-browser-check",
        "--disable-background-timer-throttling"
      ]
    });
  } catch (err) {
    throw new HarnessInfraError(
      `Failed to launch browser at ${executablePath}: ${err.message}`,
      err
    );
  }
}

const MIME_MAP = {
  ".html": "text/html; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".js": "application/javascript; charset=utf-8",
  ".mjs": "application/javascript; charset=utf-8",
  ".md": "text/markdown; charset=utf-8",
  ".markdown": "text/markdown; charset=utf-8",
  ".json": "application/json; charset=utf-8",
  ".svg": "image/svg+xml",
  ".png": "image/png",
  ".jpg": "image/jpeg",
  ".jpeg": "image/jpeg",
  ".gif": "image/gif",
  ".webp": "image/webp",
  ".txt": "text/plain; charset=utf-8",
  ".csv": "text/csv; charset=utf-8",
  ".doc": "application/msword"
};

export async function startStaticServer(rootDir = REPO_ROOT) {
  const normalizedRoot = path.resolve(rootDir);
  const server = http.createServer((req, res) => {
    try {
      const reqUrl = new URL(req.url || "/", "http://127.0.0.1");
      let relPath = decodeURIComponent(reqUrl.pathname);
      if (relPath === "/") relPath = "/index.html";
      const filePath = path.resolve(normalizedRoot, "." + relPath);
      if (
        filePath !== normalizedRoot &&
        !filePath.startsWith(normalizedRoot + path.sep)
      ) {
        res.writeHead(403, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Forbidden");
        return;
      }
      if (relPath === "/favicon.ico" && !fs.existsSync(filePath)) {
        res.writeHead(204, { "Cache-Control": "no-store" });
        res.end();
        return;
      }
      if (!fs.existsSync(filePath) || fs.statSync(filePath).isDirectory()) {
        res.writeHead(404, { "Content-Type": "text/plain; charset=utf-8" });
        res.end("Not Found");
        return;
      }
      const ext = path.extname(filePath).toLowerCase();
      const mime = MIME_MAP[ext] || "application/octet-stream";
      res.writeHead(200, {
        "Content-Type": mime,
        "Cache-Control": "no-store"
      });
      fs.createReadStream(filePath).pipe(res);
    } catch (err) {
      res.writeHead(500, { "Content-Type": "text/plain; charset=utf-8" });
      res.end("Internal Server Error: " + err.message);
    }
  });

  await new Promise((resolve, reject) => {
    server.once("error", (err) => {
      reject(new HarnessInfraError(`Static server failed to bind: ${err.message}`, err));
    });
    server.listen(0, "127.0.0.1", () => resolve());
  });

  const addr = server.address();
  const baseUrl = `http://127.0.0.1:${addr.port}`;

  return {
    server,
    baseUrl,
    async close() {
      server.closeAllConnections?.();
      await new Promise((resolve) => server.close(() => resolve()));
    }
  };
}

export async function runBrowserTest(browser, baseUrl, optionsOrFn, maybeFn) {
  const options = typeof optionsOrFn === "function" ? {} : (optionsOrFn || {});
  const fn = typeof optionsOrFn === "function" ? optionsOrFn : maybeFn;
  const viewport = options.viewport || { width: 1280, height: 800 };

  const context = await browser.newContext({
    viewport,
    acceptDownloads: true
  });

  if (options.preInitScript) {
    await context.addInitScript(options.preInitScript);
  }

  const consoleErrors = [];
  const pageErrors = [];
  const page = await context.newPage();
  page.setDefaultTimeout(12000);

  page.on("console", (msg) => {
    if (msg.type() === "error") {
      consoleErrors.push(msg.text());
    }
  });
  page.on("pageerror", (err) => {
    pageErrors.push(err?.message || String(err));
  });

  try {
    await page.goto(`${baseUrl}/index.html`, { waitUntil: "domcontentloaded" });
    await page.waitForFunction(
      () => {
        const main = document.getElementById("main-content");
        return Boolean(main && main.children.length > 0);
      },
      { timeout: 10000 }
    );

    const ctx = {
      baseUrl,
      context,
      consoleErrors,
      pageErrors
    };

    await fn(page, ctx);

    if (!options.allowConsoleErrors && consoleErrors.length > 0) {
      throw new Error(`Console errors detected (${consoleErrors.length}): ${consoleErrors.join(" | ")}`);
    }
    if (!options.allowPageErrors && pageErrors.length > 0) {
      throw new Error(`Uncaught pageerror detected (${pageErrors.length}): ${pageErrors.join(" | ")}`);
    }
  } finally {
    await context.close();
  }
}

export async function reloadAndWait(page) {
  await page.reload({ waitUntil: "domcontentloaded" });
  await page.waitForFunction(
    () => {
      const main = document.getElementById("main-content");
      return Boolean(main && main.children.length > 0);
    },
    { timeout: 10000 }
  );
}

const ROLE_LABELS = {
  admin: /Quản lý chi nhánh|Quản lý/i,
  teacher: /Giáo viên/i,
  student: /Học sinh/i,
  parent: /Phụ huynh/i
};

export async function getCurrentRoleOpaque(page) {
  return await page.evaluate(() => {
    const activeBtn = document.querySelector(".role-switcher .role-btn.active[data-role]");
    if (activeBtn) {
      const style = window.getComputedStyle(activeBtn);
      if (style.display !== "none" && style.visibility !== "hidden") {
        return activeBtn.getAttribute("data-role");
      }
    }
    const profileTag = document.querySelector("#sidebar-profile .sidebar-role-tag")?.textContent || "";
    const headerTxt = document.querySelector("header")?.textContent || "";
    const navTxt = (document.querySelector("#sidebar-nav")?.textContent || "") + " " + (document.querySelector("#mobile-nav")?.textContent || "");
    const combined = `${profileTag} ${headerTxt}`;
    if (document.querySelector("#btn-upload-material") || /Kết quả & nhận xét/i.test(navTxt)) return "teacher";
    if (/Quản lý chi nhánh/i.test(profileTag) || /Công & Lương/i.test(navTxt)) return "admin";
    if (/Phụ huynh/i.test(profileTag) || /Tổng quan của con/i.test(navTxt)) return "parent";
    if (/Học sinh/i.test(profileTag) || /Bài học/i.test(navTxt)) return "student";
    if (/Chế độ:\s*Học sinh/i.test(combined)) return "student";
    return null;
  });
}

export async function switchRoleOpaque(page, targetRole) {
  const directBtn = page.locator(`.role-switcher .role-btn[data-role="${targetRole}"]`).first();
  if (await directBtn.isVisible().catch(() => false)) {
    await directBtn.click();
    await page.waitForTimeout(100);
    return;
  }

  // Try compact role switcher select in header
  const headerSelect = page.locator('header select[aria-label*="vai trò" i], header select[data-role-select], header select#compact-role-select').first();
  if (await headerSelect.isVisible().catch(() => false)) {
    await headerSelect.selectOption(targetRole);
    await page.waitForTimeout(100);
    return;
  }

  // Try compact role switcher button/dropdown trigger in header
  const triggerCandidates = [
    page.locator("header [data-role-switcher-toggle]").first(),
    page.locator("header [data-compact-role-btn]").first(),
    page.locator("header [data-role-menu-trigger]").first(),
    page.locator('header button[aria-label*="vai trò" i]').first(),
    page.locator("header .compact-role-btn, header .role-compact-btn, header .role-dropdown-btn").first(),
    page.locator("header button").filter({ hasText: /Vai trò|Đổi vai trò|Chuyển vai trò|Học sinh|Giáo viên|Quản lý|Phụ huynh/i }).first()
  ];

  let opened = false;
  for (const trig of triggerCandidates) {
    if (await trig.isVisible().catch(() => false)) {
      await trig.click();
      opened = true;
      await page.waitForTimeout(80);
      break;
    }
  }

  if (!opened) {
    throw new Error(`Could not find visible role switcher or compact trigger to switch to role "${targetRole}"`);
  }

  const labelRegex = ROLE_LABELS[targetRole] || new RegExp(targetRole, "i");
  const optionCandidates = [
    page.locator(`[data-role="${targetRole}"]:visible`).first(),
    page.locator(`header [role="menuitem"]:visible, [role="menu"] button:visible, .role-menu button:visible, .role-dropdown button:visible, .compact-role-menu button:visible`).filter({ hasText: labelRegex }).first(),
    page.locator(`header button:visible`).filter({ hasText: labelRegex }).first()
  ];

  for (const opt of optionCandidates) {
    if (await opt.isVisible().catch(() => false)) {
      await opt.click();
      await page.waitForTimeout(100);
      return;
    }
  }

  throw new Error(`Compact role switcher opened, but could not find option for role "${targetRole}"`);
}

async function getActiveNavContainer(page) {
  const mobileNav = page.locator("#mobile-nav");
  const sidebarNav = page.locator("#sidebar-nav");
  if (await mobileNav.isVisible().catch(() => false)) {
    return mobileNav;
  }
  if (await sidebarNav.isVisible().catch(() => false)) {
    return sidebarNav;
  }
  return page.locator("body");
}

export async function clickNavOpaque(page, screenIds = [], labelPattern = null) {
  const nav = await getActiveNavContainer(page);
  for (const id of screenIds) {
    const byId = nav.locator(`[data-screen="${id}"]`).first();
    if (await byId.isVisible().catch(() => false)) {
      await byId.click();
      await page.waitForTimeout(80);
      return;
    }
  }
  if (labelPattern) {
    const byText = nav.locator("button, a").filter({ hasText: labelPattern }).first();
    if (await byText.isVisible().catch(() => false)) {
      await byText.click();
      await page.waitForTimeout(80);
      return;
    }
  }
  const available = await nav.locator("button, a").allInnerTexts().catch(() => []);
  throw new Error(
    `Navigation item not found (ids=${JSON.stringify(screenIds)}, label=${labelPattern}). Available nav items: ${JSON.stringify(available)}`
  );
}

export async function clickStudentNav(page, target) {
  const map = {
    lessons: { ids: ["lessons"], label: /Bài học/i },
    homework: { ids: ["homework"], label: /Bài tập/i },
    practice: { ids: ["practice"], label: /Luyện tập/i },
    review: {
      ids: ["review", "reviewed", "submitted", "history", "progress"],
      label: /Xem lại bài đã làm|Xem lại|Bài đã làm|Lịch sử|Tiến độ/i
    }
  };
  const cfg = map[target];
  if (!cfg) throw new Error(`Unknown student nav target: ${target}`);
  await clickNavOpaque(page, cfg.ids, cfg.label);
}

export async function clickTeacherNav(page, screen) {
  const map = {
    materials: { ids: ["materials"], label: /Học liệu/i },
    assignments: { ids: ["assignments"], label: /Bài tập/i },
    results: { ids: ["results"], label: /Kết quả/i },
    "my-classes": { ids: ["my-classes"], label: /Lớp dạy/i },
    "my-attendance": { ids: ["my-attendance"], label: /Chấm công/i }
  };
  const cfg = map[screen];
  if (!cfg) throw new Error(`Unknown teacher nav target: ${screen}`);
  await clickNavOpaque(page, cfg.ids, cfg.label);
}

export async function clickReviewButton(container, rowText) {
  const row = container.locator("tr, .item-card", { hasText: rowText }).first();
  assert((await row.count()) > 0, `Submitted item "${rowText}" not found in review list`);
  const btn = row.locator("button, a").filter({ hasText: /Xem lại/i }).first();
  assert((await btn.count()) > 0, `Missing 1-click "Xem lại" action for "${rowText}"`);
  await btn.click();
}

export async function acceptNextDialog(page, actionFn) {
  let dialogSeen = false;
  let dialogMessage = "";
  const handler = async (dialog) => {
    dialogSeen = true;
    dialogMessage = dialog.message();
    await dialog.accept();
  };
  page.once("dialog", handler);
  try {
    await actionFn();
  } finally {
    page.off("dialog", handler);
  }
  return { dialogSeen, dialogMessage };
}

export async function waitForPreviewReady(containerLocator, timeout = 6000) {
  const loading = containerLocator.locator(".file-preview-loading");
  if ((await loading.count()) > 0) {
    await loading.first().waitFor({ state: "detached", timeout }).catch(() => {});
  }
  await containerLocator.page().waitForTimeout(120);
}

export async function waitToast(page, pattern = null) {
  const toast = page.locator("#toast");
  if (!pattern) {
    await toast.waitFor({ state: "visible", timeout: 5000 });
    return (await toast.innerText()).trim();
  }
  try {
    await page.waitForFunction(
      ({ src, flags }) => {
        const el = document.getElementById("toast");
        if (!el || el.classList.contains("hidden")) return false;
        return new RegExp(src, flags).test(el.textContent || "");
      },
      { src: pattern.source, flags: pattern.flags },
      { timeout: 5000 }
    );
  } catch {
    const actual = (await toast.innerText().catch(() => "")) || "(hidden)";
    throw new Error(`Toast mismatch: expected ${pattern}, got "${actual.trim()}"`);
  }
  return (await toast.innerText()).trim();
}

export async function assertNoOverflowOrOverlap(page, options = {}) {
  const checkBottomOcclusion = options.checkBottomOcclusion !== false;
  if (checkBottomOcclusion) {
    // Scroll to bottom briefly to verify fixed mobile nav doesn't permanently hide last button
    await page.evaluate(() => window.scrollTo(0, document.body.scrollHeight));
    await page.waitForTimeout(50);
  }

  const report = await page.evaluate(() => {
    const issues = [];
    const vw = window.innerWidth;
    const vh = window.innerHeight;
    const sw = document.documentElement.scrollWidth;
    if (sw > vw + 1) {
      issues.push(`Horizontal overflow: documentElement.scrollWidth (${sw}) > window.innerWidth (${vw})`);
    }

    function isVisible(el) {
      if (!el) return false;
      const st = window.getComputedStyle(el);
      if (st.display === "none" || st.visibility === "hidden" || parseFloat(st.opacity) === 0) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0.5 && r.height > 0.5;
    }

    function rectOverlap(a, b, pad = 2) {
      return !(
        a.right <= b.left + pad ||
        b.right <= a.left + pad ||
        a.bottom <= b.top + pad ||
        b.bottom <= a.top + pad
      );
    }

    // Check key containers don't extend beyond viewport width
    const boundSelectors = [
      "header.app-header",
      ".brand",
      ".header-controls",
      ".page-header",
      "#main-content .card",
      "#mobile-nav",
      "#modal-backdrop:not(.hidden) .modal-dialog"
    ];
    for (const sel of boundSelectors) {
      document.querySelectorAll(sel).forEach((el) => {
        if (!isVisible(el)) return;
        const r = el.getBoundingClientRect();
        if (r.right > vw + 2) {
          issues.push(`Element "${sel}" overflows right edge (${Math.round(r.right)} > ${vw})`);
        }
        if (r.left < -2) {
          issues.push(`Element "${sel}" overflows left edge (${Math.round(r.left)} < 0)`);
        }
      });
    }

    // Check <select> elements fit inside parent container & viewport
    document.querySelectorAll("#main-content select, #modal-backdrop:not(.hidden) select").forEach((sel) => {
      if (!isVisible(sel)) return;
      const sr = sel.getBoundingClientRect();
      if (sr.right > vw + 2) {
        issues.push(`Select #${sel.id || "(anon)"} overflows viewport (${Math.round(sr.right)} > ${vw})`);
      }
      const parentCard = sel.closest(".card, .branch-bar, .modal-dialog");
      if (parentCard && isVisible(parentCard)) {
        const pr = parentCard.getBoundingClientRect();
        if (sr.right > pr.right + 2) {
          issues.push(`Select #${sel.id || "(anon)"} overflows parent container (${Math.round(sr.right)} > ${Math.round(pr.right)})`);
        }
      }
    });

    // Check header brand vs header controls collision
    const brand = document.querySelector("header .brand");
    const controls = document.querySelector("header .header-controls");
    if (isVisible(brand) && isVisible(controls)) {
      if (rectOverlap(brand.getBoundingClientRect(), controls.getBoundingClientRect(), 1)) {
        issues.push("Header .brand overlaps .header-controls");
      }
    }

    // Check header vs main content collision when at top (scrollY == 0)
    const header = document.querySelector("header.app-header");
    const main = document.querySelector("#main-content");
    if (window.scrollY === 0 && isVisible(header) && isVisible(main)) {
      const hr = header.getBoundingClientRect();
      const mr = main.getBoundingClientRect();
      if (hr.bottom > mr.top + 2) {
        issues.push(`Header bottom (${Math.round(hr.bottom)}) overlaps #main-content top (${Math.round(mr.top)})`);
      }
    }

    // Check sibling overlap in #mobile-nav
    const mobileNav = document.querySelector("#mobile-nav");
    if (isVisible(mobileNav)) {
      const mBtns = Array.from(mobileNav.querySelectorAll("button, a")).filter(isVisible);
      for (let i = 0; i < mBtns.length; i++) {
        for (let j = i + 1; j < mBtns.length; j++) {
          if (rectOverlap(mBtns[i].getBoundingClientRect(), mBtns[j].getBoundingClientRect(), 1)) {
            issues.push(`Mobile nav buttons overlap: "${mBtns[i].textContent.trim()}" & "${mBtns[j].textContent.trim()}"`);
          }
        }
      }
      // Check last actionable button in #main-content is not occluded by fixed mobile-nav at max scroll
      const mNavRect = mobileNav.getBoundingClientRect();
      const actionBtns = Array.from(document.querySelectorAll("#main-content button, #main-content a.btn")).filter(isVisible);
      if (actionBtns.length > 0 && window.scrollY + vh >= document.documentElement.scrollHeight - 4) {
        const lastBtn = actionBtns[actionBtns.length - 1];
        const lRect = lastBtn.getBoundingClientRect();
        if (lRect.bottom > mNavRect.top + 2 && lRect.top < mNavRect.bottom) {
          issues.push(`Last main button "${lastBtn.textContent.trim()}" occluded by #mobile-nav (${Math.round(lRect.bottom)} > ${Math.round(mNavRect.top)})`);
        }
      }
    }

    // Check sibling .item-card-actions > button collisions inside same card
    document.querySelectorAll(".item-card-actions").forEach((group) => {
      const btns = Array.from(group.querySelectorAll("button, a")).filter(isVisible);
      for (let i = 0; i < btns.length; i++) {
        for (let j = i + 1; j < btns.length; j++) {
          if (rectOverlap(btns[i].getBoundingClientRect(), btns[j].getBoundingClientRect(), 1)) {
            issues.push(`Action buttons overlap: "${btns[i].textContent.trim()}" & "${btns[j].textContent.trim()}"`);
          }
        }
      }
    });

    // Check sibling .item-card collisions within same list
    document.querySelectorAll(".item-list").forEach((list) => {
      const cards = Array.from(list.children).filter((c) => c.classList.contains("item-card") && isVisible(c));
      for (let i = 0; i < cards.length - 1; i++) {
        if (rectOverlap(cards[i].getBoundingClientRect(), cards[i + 1].getBoundingClientRect(), 1)) {
          issues.push(`Sibling .item-card elements overlap at index ${i}`);
        }
      }
    });

    // Check open modal fits inside viewport
    const modalDialog = document.querySelector("#modal-backdrop:not(.hidden) .modal-dialog");
    if (isVisible(modalDialog)) {
      const mr = modalDialog.getBoundingClientRect();
      if (mr.width > vw + 2) {
        issues.push(`Modal dialog width (${Math.round(mr.width)}) > viewport (${vw})`);
      }
      if (mr.height > vh + 2) {
        issues.push(`Modal dialog height (${Math.round(mr.height)}) > viewport (${vh})`);
      }
    }

    return issues;
  });

  if (checkBottomOcclusion) {
    await page.evaluate(() => window.scrollTo(0, 0));
  }

  assert(report.length === 0, `Layout/geometry defects detected:\n- ${report.join("\n- ")}`);
}

// ============================================================================
// Markdown Validation Helpers (Features #10 & #11)
// ============================================================================

export function readMdFileChecked(filename) {
  const fullPath = path.join(REPO_ROOT, filename);
  assert(fs.existsSync(fullPath), `Required Markdown file missing: ${fullPath}`);
  const raw = fs.readFileSync(fullPath);
  const text = raw.toString("utf8");
  assert(!text.includes("\uFFFD"), `UTF-8 corruption (replacement char U+FFFD) detected in ${filename}`);
  return { fullPath, raw, text, lines: text.replace(/\r\n/g, "\n").split("\n") };
}

export function stripCodeBlocks(text) {
  // Remove fenced code blocks and inline code spans
  return text
    .replace(/```[\s\S]*?```/g, "")
    .replace(/`[^`\n]*`/g, "");
}

export function checkLatexDelimiters(text) {
  const clean = stripCodeBlocks(text);
  const issues = [];

  // Count $$ block delimiters
  const blockMatches = clean.match(/\$\$/g) || [];
  if (blockMatches.length % 2 !== 0) {
    issues.push(`Unbalanced $$ display math delimiters (count = ${blockMatches.length})`);
  }

  // Strip $$...$$ blocks before checking single $
  const withoutDisplay = clean.replace(/\$\$[\s\S]*?\$\$/g, "");
  // Remove escaped \$
  const withoutEscaped = withoutDisplay.replace(/\\\$/g, "");
  const singleMatches = withoutEscaped.match(/\$/g) || [];
  if (singleMatches.length % 2 !== 0) {
    issues.push(`Unbalanced inline $ math delimiters (count = ${singleMatches.length})`);
  }

  // Check each paragraph for unbalanced inline $ and leading/trailing spaces inside $...$
  const paragraphs = withoutDisplay.split(/\n\s*\n/);
  paragraphs.forEach((para, idx) => {
    const pClean = para.replace(/\\\$/g, "");
    const count = (pClean.match(/\$/g) || []).length;
    if (count % 2 !== 0) {
      issues.push(`Unbalanced $ in paragraph ${idx + 1}: "${pClean.slice(0, 100)}..."`);
    } else if (count > 0) {
      const inlineTokens = pClean.match(/\$[^$]*\$/g) || [];
      for (const tok of inlineTokens) {
        const inner = tok.slice(1, -1);
        if (inner.length === 0) {
          issues.push(`Empty $$ inside inline scan at paragraph ${idx + 1}`);
        } else if (/^\s|\s$/.test(inner)) {
          issues.push(`Malformed whitespace inside inline math "${tok}" at paragraph ${idx + 1}`);
        }
      }
    }
  });

  return issues;
}

export function scanMdPlaceholders(text) {
  const issues = [];
  const clean = stripCodeBlocks(text);
  const placeholderRegexes = [
    /\bTODO\b/i,
    /\bTBD\b/i,
    /\bFIXME\b/i,
    /Lorem ipsum/i,
    /\bplaceholder\b/i,
    /\[chờ cập nhật\]/i,
    /\[đang cập nhật\]/i,
    /\[\.\.\.\]/
  ];
  for (const rx of placeholderRegexes) {
    const m = clean.match(rx);
    if (m) {
      issues.push(`Placeholder token matched (${rx}): "${m[0]}"`);
    }
  }

  // Empty headings check: heading followed immediately by another heading of same/higher level (or EOF)
  const lines = clean.replace(/\r\n/g, "\n").split("\n");
  for (let i = 0; i < lines.length; i++) {
    const hm = lines[i].match(/^(#{1,6})\s+(.+)$/);
    if (!hm) continue;
    const level = hm[1].length;
    let hasContent = false;
    let nextHeadingLevel = null;
    for (let j = i + 1; j < lines.length; j++) {
      const next = lines[j].trim();
      if (!next) continue;
      const nh = next.match(/^(#{1,6})\s+/);
      if (nh) {
        nextHeadingLevel = nh[1].length;
        break;
      }
      hasContent = true;
      break;
    }
    if (!hasContent && (nextHeadingLevel === null || nextHeadingLevel <= level)) {
      issues.push(`Empty section heading at line ${i + 1}: "${lines[i].trim()}"`);
    }
  }

  return issues;
}

export function checkMarkdownTables(text) {
  const lines = text.replace(/\r\n/g, "\n").split("\n");
  const tables = [];
  const issues = [];
  let i = 0;

  function splitRow(line) {
    let trimmed = line.trim();
    if (trimmed.startsWith("|")) trimmed = trimmed.slice(1);
    if (trimmed.endsWith("|")) trimmed = trimmed.slice(0, -1);
    return trimmed.split("|").map((c) => c.trim());
  }

  while (i < lines.length) {
    const line = lines[i].trim();
    if (line.startsWith("|") && i + 1 < lines.length && /^\s*\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?\s*$/.test(lines[i + 1])) {
      const headerCols = splitRow(line);
      const sepCols = splitRow(lines[i + 1]);
      if (headerCols.length !== sepCols.length) {
        issues.push(`Table header/separator column mismatch at line ${i + 1} (${headerCols.length} vs ${sepCols.length})`);
      }
      const rows = [];
      let j = i + 2;
      while (j < lines.length && lines[j].trim().startsWith("|")) {
        const cols = splitRow(lines[j]);
        if (cols.length !== headerCols.length) {
          issues.push(`Table row column mismatch at line ${j + 1} (expected ${headerCols.length}, got ${cols.length})`);
        }
        rows.push(cols);
        j++;
      }
      tables.push({ startLine: i + 1, headerCols, rows });
      i = j;
    } else {
      i++;
    }
  }

  return { tables, issues };
}
