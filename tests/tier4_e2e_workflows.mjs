import fs from "node:fs";
import path from "node:path";
import {
  REPO_ROOT,
  assert,
  assertMatch,
  assertIncludes,
  runBrowserTest,
  reloadAndWait,
  switchRoleOpaque,
  clickStudentNav,
  clickTeacherNav,
  acceptNextDialog,
  waitForPreviewReady,
  waitToast,
  assertNoOverflowOrOverlap,
  readMdFileChecked,
  checkLatexDelimiters,
  scanMdPlaceholders,
  checkMarkdownTables
} from "./helpers.mjs";

export const TIER4_TESTS = [
  {
    id: "T4-01",
    tier: 4,
    feature: "AC1-AC3 Primary Teacher->Student E2E",
    tag: "M1/M2/M3-TARGET",
    name: "Teacher creates Material (.md) + Quiz + Essay -> Student studies, solves, submits, reviews -> reload persistence",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        // 1. Teacher creates Quiz, Essay, and linked Material (.md)
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");

        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Kiểm tra nhanh Số nguyên");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("Số đối của -7 là:");
        await q0.locator(".q-opt-0").fill("-7");
        await q0.locator(".q-opt-1").fill("7");
        await q0.locator(".q-opt-2").fill("0");
        await q0.locator(".q-opt-3").fill("1");
        await q0.locator(".q-correct").selectOption("1");
        await page.locator("#btn-add-q-row").click();
        const q1 = page.locator('[data-q-block="1"]');
        await q1.locator(".q-text").fill("(-3) + (-5) = ?");
        await q1.locator(".q-opt-0").fill("-8");
        await q1.locator(".q-opt-1").fill("8");
        await q1.locator(".q-opt-2").fill("-2");
        await q1.locator(".q-opt-3").fill("2");
        await q1.locator(".q-correct").selectOption("0");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-type").selectOption("essay");
        await page.locator("#new-ass-title").fill("Bài tập Tự luận ƯCLN mở rộng");
        await page.locator("#new-ass-prompt").fill("Tìm ƯCLN(36, 48) và nêu các bước.");
        await page.locator("#new-ass-steps").fill("Bước 1: 36 = 2^2 . 3^2\nBước 2: 48 = 2^4 . 3");
        await page.locator("#new-ass-solution").fill("ƯCLN(36, 48) = 12.");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 3: Số nguyên");
        await page.locator("#up-title").fill("Chuyên đề Số nguyên & Quy tắc dấu ngoặc");
        await page.locator("#mat-file-input").setInputFiles({
          name: "chuyen_de_so_nguyen.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Chuyên đề Số nguyên\nQuy tắc dấu ngoặc trong $\\mathbb{Z}$.", "utf8")
        });
        const linkedOptVal = await page.locator("#up-linked-ass option", { hasText: "Kiểm tra nhanh Số nguyên" }).getAttribute("value");
        await page.locator("#up-linked-ass").selectOption(linkedOptVal);
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        // 2. Switch to Student -> verify clean UI -> study lesson
        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)), ".demo-banner hidden in Student mode");
        assert(!(await page.locator("#btn-open-backup").isVisible().catch(() => false)), "#btn-open-backup hidden in Student mode");

        await clickStudentNav(page, "lessons");
        const matCard = page.locator(".item-card", { hasText: "Chuyên đề Số nguyên & Quy tắc dấu ngoặc" });
        assert((await matCard.count()) === 1, "Student sees newly created Material");
        await matCard.locator("[data-student-lesson]").click();
        await waitForPreviewReady(page.locator("#stu-lesson-viewer-file"));
        assert((await page.locator("#stu-lesson-viewer-file .file-preview-text").count()) > 0);
        await page.locator("#stu-lesson-note-input").fill("Nhớ đổi dấu khi bỏ ngoặc có dấu trừ");
        await page.locator("#btn-save-lesson-note").click();
        await waitToast(page, /Đã lưu/i);
        await page.locator("[data-toggle-learned]").click();
        assertMatch(await page.locator("[data-toggle-learned]").innerText(), /Đã ôn/i);

        // 3. Solve & submit Quiz + Essay
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Kiểm tra nhanh Số nguyên" }).locator('[data-start-quiz]').first().click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="1"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);
        const quizRev = await page.locator("#main-content").innerText();
        assertIncludes(quizRev, "10.0 / 10");
        assertMatch(quizRev, /\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/);

        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Bài tập Tự luận ƯCLN mở rộng" }).locator('[data-start-quiz]').first().click();
        await page.locator("#student-essay-text").fill("36 = 2^2 * 3^2; 48 = 2^4 * 3 => ƯCLN = 12.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "ucln_36_48.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Bài làm tự luận ƯCLN(36, 48) = 12", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        // 4. Open Xem lại bài đã làm & reload persistence
        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        const histTxt = await page.locator("#main-content").innerText();
        assertIncludes(histTxt, "Kiểm tra nhanh Số nguyên");
        assertIncludes(histTxt, "Bài tập Tự luận ƯCLN mở rộng");

        await page.locator("tr, .item-card", { hasText: "Bài tập Tự luận ƯCLN mở rộng" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await waitForPreviewReady(page.locator("#main-content"));
        assert((await page.locator("#form-student-essay").count()) === 0, "Essay review after reload must be read-only");
        assertIncludes(await page.locator("#main-content").innerText(), "ƯCLN = 12");
        assertIncludes(await page.locator("#main-content .file-preview-text").innerText(), "ƯCLN(36, 48) = 12");

        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Chuyên đề Số nguyên & Quy tắc dấu ngoặc" }).locator("[data-student-lesson]").click();
        assert((await page.locator("#stu-lesson-note-input").inputValue()) === "Nhớ đổi dấu khi bỏ ngoặc có dấu trừ");
      });
    }
  },
  {
    id: "T4-02",
    tier: 4,
    feature: "AC1-AC3 Announcement + Grading Loop",
    tag: "M1/M2-TARGET",
    name: "Teacher announcement -> Student BT03 essay submit -> Teacher preview & grade 9.25 -> Student review persists",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        await page.locator("#t-ann-title").fill("Dặn dò ôn thi cuối HK1");
        await page.locator("#t-ann-content").fill("Các em làm kỹ đề tự luận ƯCLN và xem lại nhận xét.");
        await page.locator('#form-teacher-class-ann button[type="submit"]').click();
        await waitToast(page, /Đã gửi/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        assertIncludes(await page.locator("#main-content").innerText(), "Dặn dò ôn thi cuối HK1");

        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Chia đều vào 6 tổ, mỗi tổ 4 nam và 3 nữ.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "bai_nop_bt03.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Chứng minh chi tiết: ƯCLN(24, 18) = 6.", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT03");
        await page.locator('[data-grade-student="HS01"]').click();
        await waitForPreviewReady(page.locator("#sub-preview-mount"));
        assertIncludes(await page.locator("#sub-preview-mount").innerText(), "ƯCLN(24, 18) = 6");
        await page.locator("#grade-score").fill("9.25");
        await page.locator("#grade-comment").fill("Trình bày logic, sạch đẹp");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        await switchRoleOpaque(page, "student");
        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await waitForPreviewReady(page.locator("#main-content"));
        const revTxt = await page.locator("#main-content").innerText();
        assertMatch(revTxt, /9\.25|9\.3/, "Graded score should display");
        assertIncludes(revTxt, "Trình bày logic, sạch đẹp");
        assertIncludes(revTxt, "ƯCLN(24, 18) = 6");
      });
    }
  },
  {
    id: "T4-03",
    tier: 4,
    feature: "AC4-AC5 Weekend Student Demo & Responsive",
    tag: "M3-TARGET",
    name: "Desktop 1280x720 + Mobile 375x812 Student clean UI & compact role switcher walkthrough",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 1280, height: 720 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)));
        assert(!(await page.locator("#btn-open-backup").isVisible().catch(() => false)));
        assert((await page.locator(".role-switcher .role-btn:visible").count()) < 4);

        const navTxt = await page.locator("#sidebar-nav").innerText();
        assertMatch(navTxt, /Bài học/i);
        assertMatch(navTxt, /Bài tập/i);
        assertMatch(navTxt, /Xem lại/i);

        // Desktop walkthrough
        await clickStudentNav(page, "lessons");
        await assertNoOverflowOrOverlap(page);
        await page.locator('[data-student-lesson="HL01"]').click();
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "review");
        await assertNoOverflowOrOverlap(page);

        // Mobile 375x812 walkthrough
        await page.setViewportSize({ width: 375, height: 812 });
        await page.waitForTimeout(100);
        await clickStudentNav(page, "lessons");
        await assertNoOverflowOrOverlap(page);
        await page.locator('[data-student-lesson="HL01"]').click();
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "review");
        await assertNoOverflowOrOverlap(page);

        // Compact role switcher round-trip on mobile
        await switchRoleOpaque(page, "teacher");
        assert(await page.locator(".demo-banner").isVisible());
        await assertNoOverflowOrOverlap(page);
        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)));
      });
    }
  },
  {
    id: "T4-04",
    tier: 4,
    feature: "AC3 Teacher Quick-Import, Clone, Delete Lifecycle",
    tag: "M1/M2-TARGET",
    name: "Quick-import -> clone -> assign -> Student submits -> Teacher deletes without broken refs",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Bộ đề gốc T4-04");
        await page.locator("#btn-toggle-quick-import").click();
        await page.locator("#quick-import-text").fill(
          "Câu 1: 4^2 = ?\nA. 8\nB. 16\nC. 6\nD. 12\nĐáp án: B\n" +
          "Câu 2: Số nguyên tố chẵn duy nhất là:\nA. 0\nB. 1\nC. 2\nD. 4\nĐáp án: C"
        );
        await page.locator("#btn-parse-quick-import").click();
        await waitToast(page, /Đã nhập 2 câu hỏi/i);
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        const orig = page.locator(".item-card", { hasText: "Bộ đề gốc T4-04" }).first();
        await orig.locator("[data-clone-assignment]").click();
        await waitToast(page, /Đã nhân bản/i);

        const clone = page.locator(".item-card", { hasText: "Bộ đề gốc T4-04 (Bản sao)" });
        assertIncludes(await clone.innerText(), "Chưa giao cho lớp nào");
        await clone.locator("[data-assign-class]").click();
        await page.locator('input[name="assign-cls"][value="LOP_TOAN_6A"]').check();
        await page.locator('#modal-form-assign button[type="submit"]').click();
        await waitToast(page, /Đã cập nhật/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Bộ đề gốc T4-04 (Bản sao)" }).locator("[data-start-quiz]").first().click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="1"]').check();
        await page.locator('input[name="quiz-q-1"][value="2"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const cloneAfter = page.locator(".item-card", { hasText: "Bộ đề gốc T4-04 (Bản sao)" });
        await acceptNextDialog(page, async () => {
          await cloneAfter.locator("[data-delete-assignment]").click();
        });
        await waitToast(page, /Đã xóa bài tập/i);

        await reloadAndWait(page);
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        const revTxt = await page.locator("#main-content").innerText();
        assert(!revTxt.includes("Bộ đề gốc T4-04 (Bản sao)"), "Deleted clone's submission should not leave broken entries");
      });
    }
  },
  {
    id: "T4-05",
    tier: 4,
    feature: "AC1-AC3 Real .md Curriculum Upload & Study",
    tag: "M1/M4-TARGET",
    name: "Upload real Toan6_HK1_LyThuyet.md -> Student previews cleanly, downloads, and persists across reload",
    async run(browser, baseUrl) {
      const mdPath = path.join(REPO_ROOT, "Toan6_HK1_LyThuyet.md");
      assert(fs.existsSync(mdPath), `Missing ${mdPath} for real curriculum upload E2E test`);
      const mdBuf = fs.readFileSync(mdPath);

      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Tổng ôn Học kì 1");
        await page.locator("#up-title").fill("Tổng hợp Lý thuyết Toán 6 HK1");
        await page.locator("#mat-file-input").setInputFiles({
          name: "Toan6_HK1_LyThuyet.md",
          mimeType: "text/markdown",
          buffer: mdBuf
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await reloadAndWait(page);
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Tổng hợp Lý thuyết Toán 6 HK1" }).locator("[data-student-lesson]").click();
        const mount = page.locator("#stu-lesson-viewer-file");
        await waitForPreviewReady(mount);
        assert((await mount.locator(".file-preview-text").count()) > 0, "Real .md file must preview as text");
        assert((await mount.locator(".file-preview-note").count()) === 0, "Must not fall back to binary Office warning");

        const [dl] = await Promise.all([
          page.waitForEvent("download"),
          page.locator("#btn-viewer-dl-mat").click()
        ]);
        assertIncludes(dl.suggestedFilename(), "Toan6_HK1_LyThuyet.md");
      });
    }
  },
  {
    id: "T4-06",
    tier: 4,
    feature: "AC6-AC7 Full .md Curriculum & Mocktest Audit",
    tag: "M4-TARGET",
    name: "Complete structural, curriculum, rubric, LaTeX & zero-placeholder audit on both Grade 6 .md files",
    async run() {
      const theory = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const mocktest = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");

      // Theory checks
      assert(theory.raw.length > 5000, "Theory .md too short");
      assertMatch(theory.text, /Mục lục/i);
      for (const ch of [/Chương\s*(I|1)\b/i, /Chương\s*(II|2)\b/i, /Chương\s*(III|3)\b/i, /Chương\s*(IV|4)\b/i, /Chương\s*(V|5)\b/i]) {
        assertMatch(theory.text, ch, `Theory missing ${ch}`);
      }
      assert(checkLatexDelimiters(theory.text).length === 0, "Theory LaTeX delimiter check failed");
      assert(scanMdPlaceholders(theory.text).length === 0, "Theory placeholder check failed");
      const tTables = checkMarkdownTables(theory.text);
      assert(tTables.tables.length >= 2 && tTables.issues.length === 0, "Theory Markdown tables invalid");

      // Mocktest checks
      assert(mocktest.raw.length > 4000, "Mocktest .md too short");
      assertMatch(mocktest.text, /90\s*phút/i);
      assertMatch(mocktest.text, /10([.,]0)?\s*điểm/i);
      assertMatch(mocktest.text, /Ma trận/i);
      assertMatch(mocktest.text, /Phần\s*(I|1)\b/i);
      assertMatch(mocktest.text, /Phần\s*(II|2)\b/i);
      assertMatch(mocktest.text, /Phần\s*(III|3)\b/i);
      assertMatch(mocktest.text, /Phần\s*(IV|4)\b/i);
      assertMatch(mocktest.text, /Đáp án/i);
      assertMatch(mocktest.text, /Hướng dẫn giải|Lời giải chi tiết/i);
      assert(checkLatexDelimiters(mocktest.text).length === 0, "Mocktest LaTeX delimiter check failed");
      assert(scanMdPlaceholders(mocktest.text).length === 0, "Mocktest placeholder check failed");
      const mTables = checkMarkdownTables(mocktest.text);
      assert(mTables.tables.length >= 2 && mTables.issues.length === 0, "Mocktest Markdown tables invalid");
    }
  },
  {
    id: "T4-07",
    tier: 4,
    feature: "AC2 Backup Export & Reload Sanity",
    tag: "M1/M2/M3-TARGET",
    name: "Backup modal reflects live counts, exports valid .json bundle, and persists across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Học liệu Backup T4-07");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await switchRoleOpaque(page, "teacher");
        await page.locator("#btn-open-backup").click();
        const modalTxt = await page.locator("#modal-body").innerText();
        assertIncludes(modalTxt, "4", "Material count should reflect 4 materials");

        const [dl] = await Promise.all([
          page.waitForEvent("download"),
          page.locator("#btn-export-backup").click()
        ]);
        assertMatch(dl.suggestedFilename(), /\.json$/i, "Backup download should be .json");
        const dlPath = await dl.path();
        if (dlPath) {
          const parsed = JSON.parse(fs.readFileSync(dlPath, "utf8"));
          assert(parsed && parsed.data && Array.isArray(parsed.data.materials), "Backup JSON must contain data.materials");
          assert(parsed.data.materials.some((m) => m.title === "Học liệu Backup T4-07"), "Exported backup JSON must contain new material");
        }
        await page.locator("#modal-close").click();

        await reloadAndWait(page);
        assert((await page.locator(".item-card", { hasText: "Học liệu Backup T4-07" }).count()) === 1, "State survives reload after backup export");
      });
    }
  }
];
