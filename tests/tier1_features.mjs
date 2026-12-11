import {
  assert,
  assertMatch,
  assertIncludes,
  runBrowserTest,
  reloadAndWait,
  switchRoleOpaque,
  clickStudentNav,
  clickTeacherNav,
  clickReviewButton,
  acceptNextDialog,
  waitForPreviewReady,
  waitToast,
  assertNoOverflowOrOverlap,
  readMdFileChecked,
  checkLatexDelimiters,
  scanMdPlaceholders,
  checkMarkdownTables
} from "./helpers.mjs";

export const TIER1_TESTS = [
  // ==========================================================================
  // FEATURE 1: Teacher Material CRUD & File Persistence (6 tests)
  // ==========================================================================
  {
    id: "T1-F1-01",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "BASELINE-PASS",
    name: "Create new text material and persist across page reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 3: Số nguyên");
        await page.locator("#up-title").fill("Bài test số nguyên");
        await page.locator("#up-content").fill("Số nguyên âm và tập hợp Z");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên học liệu mới/i);

        const card = page.locator(".item-card", { hasText: "Bài test số nguyên" });
        assert((await card.count()) === 1, "New material card should appear immediately");
        await reloadAndWait(page);
        assert((await card.count()) === 1, "New material card should persist after reload");
      });
    }
  },
  {
    id: "T1-F1-02",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "M1-TARGET",
    name: "Material upload supports .md extension and renders clean Markdown preview",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();

        const acceptAttr = (await page.locator("#mat-file-input").getAttribute("accept")) || "";
        assert(/\.md\b/i.test(acceptAttr), `#mat-file-input accept attribute should include .md (got "${acceptAttr}")`);

        const mdContent = "# Tập hợp\n$A = \\{0; 1\\}$\nNội dung tiếng Việt UTF-8.";
        await page.locator("#mat-file-input").setInputFiles({
          name: "ly_thuyet_test.md",
          mimeType: "text/markdown",
          buffer: Buffer.from(mdContent, "utf8")
        });
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1: Số tự nhiên");
        await page.locator("#up-title").fill("Học liệu Markdown test");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên học liệu mới/i);

        const card = page.locator(".item-card", { hasText: "Học liệu Markdown test" });
        await card.locator("[data-view-material]").click();
        const mount = page.locator("#mat-preview-mount");
        await mount.waitFor({ state: "visible" });
        await waitForPreviewReady(mount);

        const textPre = mount.locator(".file-preview-text");
        assert((await textPre.count()) > 0, "Markdown preview should render inside .file-preview-text");
        const rendered = await textPre.innerText();
        assertIncludes(rendered, "# Tập hợp", "Preview should contain Markdown text");
        assert((await mount.locator(".file-preview-note").count()) === 0, "Should not fall back to binary Office warning for .md");
      });
    }
  },
  {
    id: "T1-F1-03",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "BASELINE-PASS",
    name: "Edit existing material title & content and persist after reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        const card = page.locator(".item-card", { hasText: "Bài 1: Tập hợp" });
        await card.locator("[data-edit-material]").click();
        await page.locator("#up-title").fill("Bài 1 Đã Sửa");
        await page.locator("#up-content").fill("Nội dung tóm tắt đã cập nhật");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã cập nhật học liệu/i);

        await reloadAndWait(page);
        const updatedCard = page.locator(".item-card", { hasText: "Bài 1 Đã Sửa" });
        assert((await updatedCard.count()) === 1, "Updated material title should persist after reload");
      });
    }
  },
  {
    id: "T1-F1-04",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "BASELINE-PASS",
    name: "Download attached material file and Word fallback on text-only material",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");

        // 1. Text-only seed material -> .doc download
        const hl01Card = page.locator(".item-card", { hasText: "Bài 1: Tập hợp" });
        const [dlDoc] = await Promise.all([
          page.waitForEvent("download"),
          hl01Card.locator("[data-download-material]").click()
        ]);
        assertMatch(dlDoc.suggestedFilename(), /\.doc$/i, "Text-only material should export .doc");

        // 2. Uploaded file material -> original filename download from card & modal
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1: Số tự nhiên");
        await page.locator("#up-title").fill("Tài liệu tải về");
        await page.locator("#mat-file-input").setInputFiles({
          name: "tai_lieu_6a.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Noi dung tai lieu 6A", "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        const newCard = page.locator(".item-card", { hasText: "Tài liệu tải về" });
        const [dlCard] = await Promise.all([
          page.waitForEvent("download"),
          newCard.locator("[data-download-material]").click()
        ]);
        assertIncludes(dlCard.suggestedFilename(), "tai_lieu_6a.txt", "Card download should preserve uploaded filename");

        await newCard.locator("[data-view-material]").click();
        const [dlModal] = await Promise.all([
          page.waitForEvent("download"),
          page.locator("#modal-btn-dl-mat").click()
        ]);
        assertIncludes(dlModal.suggestedFilename(), "tai_lieu_6a.txt", "Detail modal download should trigger cleanly");
      });
    }
  },
  {
    id: "T1-F1-05",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "BASELINE-PASS",
    name: "Delete material with confirmation and persist removal across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Tài liệu tạm cần xóa");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        const card = page.locator(".item-card", { hasText: "Tài liệu tạm cần xóa" });
        assert((await card.count()) === 1, "Material should exist before delete");

        const dlg = await acceptNextDialog(page, async () => {
          await card.locator("[data-delete-material]").click();
        });
        assert(dlg.dialogSeen, "Delete material should ask confirmation dialog");
        await waitToast(page, /Đã xóa học liệu/i);
        assert((await card.count()) === 0, "Material should be removed from DOM");

        await reloadAndWait(page);
        assert((await card.count()) === 0, "Deleted material should remain absent after reload");
      });
    }
  },
  {
    id: "T1-F1-06",
    tier: 1,
    feature: "F1 Material CRUD",
    tag: "BASELINE-PASS",
    name: "Filter materials by scope, class, lesson, query and reset",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        const initialCount = await page.locator("#main-content .item-card").count();
        assert(initialCount >= 3, `Expected at least 3 seed materials, got ${initialCount}`);

        await page.locator("#filter-mat-scope").selectOption("my-classes");
        await page.locator("#filter-mat-class").selectOption("LOP_TOAN_6A");
        const class6ACount = await page.locator("#main-content .item-card").count();
        assert(class6ACount >= 2 && class6ACount <= initialCount, "Class filter should scope materials");

        await page.locator("#btn-reset-mat-filter").click();
        await page.locator("#filter-mat-lesson").selectOption("Chương 2: Tính chia hết trong N");
        assert((await page.locator("#main-content .item-card").count()) === 1, "Lesson filter should isolate Chương 2");

        await page.locator("#btn-reset-mat-filter").click();
        await page.locator("#filter-mat-query").fill("ƯCLN");
        await page.locator("#filter-mat-query").press("Enter");
        assert((await page.locator("#main-content .item-card").count()) === 1, "Query filter should find ƯCLN material");

        await page.locator("#btn-reset-mat-filter").click();
        assert((await page.locator("#main-content .item-card").count()) === initialCount, "Reset should restore all materials");
      });
    }
  },

  // ==========================================================================
  // FEATURE 2: Teacher Assignment CRUD (Quiz & Essay) & Quick Import (6 tests)
  // ==========================================================================
  {
    id: "T1-F2-01",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "M1-TARGET",
    name: "New quiz defaults to teacher primary class and persists",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();

        const defaultCb = page.locator('input[name="new-ass-cls"][value="LOP_TOAN_6A"]');
        assert(await defaultCb.isChecked(), "LOP_TOAN_6A should be pre-checked by default when creating a new assignment");

        await page.locator("#new-ass-title").fill("Quiz mặc định lớp 6A");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("2 + 3 = ?");
        await q0.locator(".q-opt-0").fill("4");
        await q0.locator(".q-opt-1").fill("5");
        await q0.locator(".q-opt-2").fill("6");
        await q0.locator(".q-opt-3").fill("7");
        await q0.locator(".q-correct").selectOption("1");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm.*bài tập mới/i);

        const card = page.locator(".item-card", { hasText: "Quiz mặc định lớp 6A" });
        assert((await card.count()) === 1, "Created quiz should appear");
        const metaText = await card.innerText();
        assertIncludes(metaText, "Trắc nghiệm (1 câu)", "Card should display 1-question quiz badge");
        assertIncludes(metaText, "Toán 6A", "Card should show default assigned class Toán 6A");
      });
    }
  },
  {
    id: "T1-F2-02",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "M1-TARGET",
    name: "Create essay assignment with prompt, scaffolding, and .md attachment",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-type").selectOption("essay");
        await page.locator("#new-ass-title").fill("Tự luận Số nguyên tố");
        await page.locator("#new-ass-prompt").fill("Tìm các số nguyên tố p sao cho p + 2 cũng là số nguyên tố.");
        await page.locator("#new-ass-hints").fill("Thử với p = 2 và p lẻ.");
        await page.locator("#new-ass-steps").fill("Bước 1: Kiểm tra p = 2.\nBước 2: Xét p > 2.");
        await page.locator("#new-ass-solution").fill("p = 3 thỏa mãn p + 2 = 5.");
        await page.locator("#ass-file-input").setInputFiles({
          name: "de_tu_luan.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Đề tự luận\nTìm số nguyên tố $p$.", "utf8")
        });
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm.*bài tập mới/i);

        await reloadAndWait(page);
        const card = page.locator(".item-card", { hasText: "Tự luận Số nguyên tố" });
        assert((await card.count()) === 1, "Essay should persist after reload");
        assertIncludes(await card.innerText(), "Tự luận", "Card should have Tự luận badge");

        await card.locator("[data-view-assignment]").click();
        const modalBody = page.locator("#modal-body");
        assertIncludes(await modalBody.innerText(), "Tìm các số nguyên tố p", "Modal should show essay prompt");
        assertIncludes(await modalBody.innerText(), "p = 3 thỏa mãn", "Modal should show essay solution");
        const mount = page.locator("#ass-preview-mount");
        await waitForPreviewReady(mount);
        assert((await mount.locator(".file-preview-text").count()) > 0, "Essay prompt .md should preview as text");
      });
    }
  },
  {
    id: "T1-F2-03",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "BASELINE-PASS",
    name: "Quick-import 2 structured questions into quiz builder and save",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Bài nhập nhanh 2 câu");
        await page.locator("#btn-toggle-quick-import").click();

        const raw = [
          "Câu 1: Số đối của -5 là:",
          "A. -5",
          "B. 5",
          "C. 0",
          "D. 1/5",
          "Đáp án: B",
          "Gợi ý 1: Hai số đối nhau có tổng bằng 0.",
          "Bước 1: -5 + 5 = 0.",
          "Giải thích: Số đối của -5 là 5.",
          "",
          "Câu 2: ƯCLN(12, 18) là:",
          "A. 3",
          "B. 6",
          "C. 12",
          "D. 36",
          "Đáp án: B"
        ].join("\n");
        await page.locator("#quick-import-text").fill(raw);
        await page.locator("#btn-parse-quick-import").click();
        await waitToast(page, /Đã nhập 2 câu hỏi/i);

        assert((await page.locator("#q-builder-list [data-q-block]").count()) === 2, "Quick import should create 2 question blocks");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm.*bài tập mới/i);

        const card = page.locator(".item-card", { hasText: "Bài nhập nhanh 2 câu" });
        assertIncludes(await card.innerText(), "Trắc nghiệm (2 câu)", "Saved quick-imported quiz should show 2 questions");
      });
    }
  },
  {
    id: "T1-F2-04",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "BASELINE-PASS",
    name: "Edit existing assignment and update assigned classes via Giao lớp",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const card = page.locator(".item-card", { hasText: "Luyện tập tương tác 1" });
        await card.locator("[data-edit-assignment]").click();
        await page.locator("#new-ass-title").fill("Luyện tập 1 (Đã chỉnh sửa)");
        await page.locator("#new-ass-diff").selectOption("Khó");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã cập nhật bài tập/i);

        const editedCard = page.locator(".item-card", { hasText: "Luyện tập 1 (Đã chỉnh sửa)" });
        await editedCard.locator("[data-assign-class]").click();
        const cb6B = page.locator('input[name="assign-cls"][value="LOP_TOAN_6B"]');
        if (!(await cb6B.isChecked())) await cb6B.check();
        await page.locator('#modal-form-assign button[type="submit"]').click();
        await waitToast(page, /Đã cập nhật lớp được giao/i);

        await reloadAndWait(page);
        await clickTeacherNav(page, "assignments");
        const persistedCard = page.locator(".item-card", { hasText: "Luyện tập 1 (Đã chỉnh sửa)" });
        assert((await persistedCard.count()) === 1, "Edited assignment title should persist");
        const txt = await persistedCard.innerText();
        assertIncludes(txt, "Khó", "Updated difficulty should persist");
        assertIncludes(txt, "Toán 6B", "Assigned class 6B should persist");
      });
    }
  },
  {
    id: "T1-F2-05",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "M1-TARGET",
    name: "Clone clears dangling attachment metadata and delete removes cleanly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-type").selectOption("essay");
        await page.locator("#new-ass-title").fill("Đề gốc có tệp");
        await page.locator("#new-ass-prompt").fill("Giải bài toán chia hết.");
        await page.locator("#ass-file-input").setInputFiles({
          name: "de_goc_attachment.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("De goc", "utf8")
        });
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm.*bài tập mới/i);

        const origCard = page.locator(".item-card", { hasText: "Đề gốc có tệp" }).first();
        await origCard.locator("[data-clone-assignment]").click();
        await waitToast(page, /Đã nhân bản bài tập/i);

        const cloneCard = page.locator(".item-card", { hasText: "Đề gốc có tệp (Bản sao)" });
        assert((await cloneCard.count()) === 1, "Cloned card should appear with (Bản sao)");
        assertIncludes(await cloneCard.innerText(), "Chưa giao cho lớp nào", "Clone should start unassigned");

        await cloneCard.locator("[data-edit-assignment]").click();
        const modalText = await page.locator("#modal-body").innerText();
        assert(!modalText.includes("de_goc_attachment.txt"), "Cloned assignment should NOT retain dangling fileName 'de_goc_attachment.txt'");
        await page.locator("#modal-close").click();

        const dlg = await acceptNextDialog(page, async () => {
          await cloneCard.locator("[data-delete-assignment]").click();
        });
        assert(dlg.dialogSeen, "Delete assignment should show confirmation");
        await waitToast(page, /Đã xóa bài tập/i);
        assert((await cloneCard.count()) === 0, "Deleted clone should be removed");
      });
    }
  },
  {
    id: "T1-F2-06",
    tier: 1,
    feature: "F2 Assignment CRUD",
    tag: "BASELINE-PASS",
    name: "Download assignment in student-doc, teacher-doc, and json modes",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const bt01 = page.locator(".item-card", { hasText: "Luyện tập tương tác 1" });
        await bt01.locator("[data-download-ass]").click();

        const [dStudent] = await Promise.all([
          page.waitForEvent("download"),
          page.locator('[data-dl-mode="student-doc"]').click()
        ]);
        assertMatch(dStudent.suggestedFilename(), /\.doc$/i, "Student doc download should end with .doc");

        const [dTeacher] = await Promise.all([
          page.waitForEvent("download"),
          page.locator('[data-dl-mode="teacher-doc"]').click()
        ]);
        assertMatch(dTeacher.suggestedFilename(), /\.doc$/i, "Teacher doc download should end with .doc");

        const [dJson] = await Promise.all([
          page.waitForEvent("download"),
          page.locator('[data-dl-mode="json"]').click()
        ]);
        assertMatch(dJson.suggestedFilename(), /\.json$/i, "JSON export should end with .json");
      });
    }
  },

  // ==========================================================================
  // FEATURE 3: Teacher Class Announcements & Grading (5 tests)
  // ==========================================================================
  {
    id: "T1-F3-01",
    tier: 1,
    feature: "F3 Announcements & Grading",
    tag: "BASELINE-PASS",
    name: "Post class announcement and persist across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        await page.locator("#t-ann-title").fill("Thông báo kiểm tra 15 phút");
        await page.locator("#t-ann-content").fill("Các em ôn tập kỹ phần Lũy thừa.");
        await page.locator('#form-teacher-class-ann button[type="submit"]').click();
        await waitToast(page, /Đã gửi thông báo/i);

        await reloadAndWait(page);
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        const bodyTxt = await page.locator("#main-content").innerText();
        assertIncludes(bodyTxt, "Thông báo kiểm tra 15 phút", "Posted announcement should persist after reload");
      });
    }
  },
  {
    id: "T1-F3-02",
    tier: 1,
    feature: "F3 Announcements & Grading",
    tag: "BASELINE-PASS",
    name: "Delete class announcement and persist deletion across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        await page.locator("#t-ann-title").fill("Thông báo tạm thời");
        await page.locator("#t-ann-content").fill("Nội dung tạm.");
        await page.locator('#form-teacher-class-ann button[type="submit"]').click();
        await waitToast(page, /Đã gửi thông báo/i);

        const annCard = page.locator(".item-card", { hasText: "Thông báo tạm thời" });
        assert((await annCard.count()) === 1, "Announcement should appear before delete");
        await annCard.locator("[data-delete-class-ann]").click();
        await waitToast(page, /Đã xóa thông báo/i);
        assert((await annCard.count()) === 0, "Announcement should be removed from DOM");

        await reloadAndWait(page);
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        assert((await annCard.count()) === 0, "Deleted announcement should stay absent after reload");
      });
    }
  },
  {
    id: "T1-F3-03",
    tier: 1,
    feature: "F3 Announcements & Grading",
    tag: "BASELINE-PASS",
    name: "Grade existing submission with score & comment and persist",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT01");
        await page.locator('[data-grade-student="HS01"]').click();

        await page.locator("#grade-score").fill("9.5");
        await page.locator("#grade-comment").fill("Làm bài tốt, trình bày cẩn thận");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu điểm và đánh giá/i);

        const row = page.locator("tr", { hasText: "Nguyễn Minh Khang" });
        const rowTxt = await row.innerText();
        assertIncludes(rowTxt, "9.5", "Updated score should display in table");
        assertIncludes(rowTxt, "Làm bài tốt", "Comment should display in table");

        await reloadAndWait(page);
        await clickTeacherNav(page, "results");
        assertIncludes(await page.locator("tr", { hasText: "Nguyễn Minh Khang" }).innerText(), "9.5", "Score should persist across reload");
      });
    }
  },
  {
    id: "T1-F3-04",
    tier: 1,
    feature: "F3 Announcements & Grading",
    tag: "BASELINE-PASS",
    name: "Grade unsubmitted student directly in Kết quả & nhận xét",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT03");
        await page.locator('[data-grade-student="HS02"]').click();

        await page.locator("#grade-score").fill("8");
        await page.locator("#grade-comment").fill("Chấm trực tiếp trên lớp");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu điểm/i);

        const row = page.locator("tr", { hasText: "Trần Ngọc Bảo Hân" });
        assertIncludes(await row.innerText(), "8.0", "Directly graded unsubmitted student should show 8.0");
      });
    }
  },
  {
    id: "T1-F3-05",
    tier: 1,
    feature: "F3 Announcements & Grading",
    tag: "BASELINE-PASS",
    name: "Export grades to CSV with UTF-8 BOM and headers",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        const [dl] = await Promise.all([
          page.waitForEvent("download"),
          page.locator("#btn-export-grades-csv").click()
        ]);
        assertMatch(dl.suggestedFilename(), /^BangDiem_.*\.csv$/i, "CSV export filename should start with BangDiem_ and end with .csv");
        const filePath = await dl.path();
        if (filePath) {
          const fs = await import("node:fs");
          const content = fs.readFileSync(filePath, "utf8");
          assertMatch(content, /"?Mã HS"?\s*,\s*"?Họ và tên"?/, "CSV should contain Vietnamese header row");
        }
      });
    }
  },

  // ==========================================================================
  // FEATURE 4: Student Lesson Viewing, Notes & Linked Exercise Jump (6 tests)
  // ==========================================================================
  {
    id: "T1-F4-01",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "BASELINE-PASS",
    name: "Student sees class materials, shared subject materials, and class announcements",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        const txt = await page.locator("#main-content").innerText();
        assertIncludes(txt, "Bài 1: Tập hợp", "HL01 should be visible to HS01");
        assertIncludes(txt, "Bài 2: Lũy thừa", "HL02 should be visible to HS01");
        assertIncludes(txt, "Bài 3: Ước chung lớn nhất", "Shared subject HL03 should be visible to HS01");
        assertIncludes(txt, "Ôn lại file Bài 1 & 2", "Class announcement TB01 should be visible");
      });
    }
  },
  {
    id: "T1-F4-02",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "M1-TARGET",
    name: "Student Lesson Viewer renders teacher-uploaded .md file cleanly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 3: Số nguyên");
        await page.locator("#up-title").fill("Bài giảng Markdown 6A");
        await page.locator("#mat-file-input").setInputFiles({
          name: "bai_giang_6a.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Số nguyên âm\nTập hợp $\\mathbb{Z} = \\{...; -1; 0; 1; ...\\}$.", "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        const card = page.locator(".item-card", { hasText: "Bài giảng Markdown 6A" });
        await card.locator("[data-student-lesson]").click();

        const mount = page.locator("#stu-lesson-viewer-file");
        await mount.waitFor({ state: "visible" });
        await waitForPreviewReady(mount);
        const pre = mount.locator(".file-preview-text");
        assert((await pre.count()) > 0, "Student Lesson Viewer should render .md inside .file-preview-text");
        assertIncludes(await pre.innerText(), "# Số nguyên âm", "Markdown content should display cleanly");
        assert((await mount.locator(".file-preview-note").count()) === 0, "Should not show binary Office fallback for .md");
      });
    }
  },
  {
    id: "T1-F4-03",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "BASELINE-PASS",
    name: "Student saves self-study lesson note and persists across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL02"]').click();
        await page.locator("#stu-lesson-note-input").fill("Ghi chú ôn tập chương 1");
        await page.locator("#btn-save-lesson-note").click();
        await waitToast(page, /Đã lưu ghi chú/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL02"]').click();
        const val = await page.locator("#stu-lesson-note-input").inputValue();
        assert(val === "Ghi chú ôn tập chương 1", `Expected saved note to persist, got "${val}"`);
      });
    }
  },
  {
    id: "T1-F4-04",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "BASELINE-PASS",
    name: "Student marks lesson as learned and persists across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        const btn = page.locator('[data-toggle-learned="HL02"]');
        await btn.click();
        assertMatch(await btn.innerText(), /Đã ôn/i, "Button text should reflect learned state");

        await reloadAndWait(page);
        await clickStudentNav(page, "lessons");
        assertMatch(await page.locator('[data-toggle-learned="HL02"]').innerText(), /Đã ôn/i, "Learned state should persist after reload");
      });
    }
  },
  {
    id: "T1-F4-05",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "M2-TARGET",
    name: "Jump from lesson viewer to unsubmitted linked quiz opens interactive solver",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL02"]').click();
        await page.locator('[data-jump-assignment="BT02"]').click();
        await page.locator("#form-student-quiz").waitFor({ state: "visible" });
        assertIncludes(await page.locator("#main-content h2.page-title").innerText(), "Lũy thừa", "Should open BT02 quiz runner");
      });
    }
  },
  {
    id: "T1-F4-06",
    tier: 1,
    feature: "F4 Student Lessons",
    tag: "BASELINE-PASS",
    name: "Filter student lessons by topic and search query",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator("#stu-lesson-topic").selectOption("Chương 2: Tính chia hết trong N");
        await page.locator("#stu-lesson-query").fill("ƯCLN");
        await page.locator("#stu-lesson-query").press("Enter");
        assert((await page.locator("#main-content .item-card").count()) === 1, "Should filter down to HL03 only");
        assertIncludes(await page.locator("#main-content .item-card").innerText(), "Ước chung lớn nhất");
      });
    }
  },

  // ==========================================================================
  // FEATURE 5: Student Quiz Solving & Review Stability (6 tests)
  // ==========================================================================
  {
    id: "T1-F5-01",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "BASELINE-PASS",
    name: "Navigate quiz step-by-step and all-questions layout while selecting options",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();

        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator("#btn-next-q").click();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('[data-jump-q="2"]').click();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();

        assertIncludes(await page.locator("#quiz-progress-text").innerText(), "Đã chọn 3 / 3 câu", "Progress should show 3/3 selected");
        await page.locator('[data-quiz-layout="all"]').click();
        assert((await page.locator("#form-student-quiz .quiz-question").count()) === 3, "All-questions layout should show all 3 questions");
      });
    }
  },
  {
    id: "T1-F5-02",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "M2-TARGET",
    name: "Selecting radio option does not reset timer, scroll position, or prompt preview",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        // Teacher creates timed quiz with attachment
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz đếm giờ ổn định");
        await page.locator("#new-ass-limit").fill("10");
        await page.locator("#ass-file-input").setInputFiles({
          name: "de_kiem_tra.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Đề bài kiểm tra đếm giờ.\n".repeat(15), "utf8")
        });
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("Câu 1: 1 + 1 = ?");
        await q0.locator(".q-opt-0").fill("1");
        await q0.locator(".q-opt-1").fill("2");
        await q0.locator(".q-opt-2").fill("3");
        await q0.locator(".q-opt-3").fill("4");
        await q0.locator(".q-correct").selectOption("1");
        await page.locator("#btn-add-q-row").click();
        const q1 = page.locator('[data-q-block="1"]');
        await q1.locator(".q-text").fill("Câu 2: 2 + 2 = ?");
        await q1.locator(".q-opt-0").fill("3");
        await q1.locator(".q-opt-1").fill("4");
        await q1.locator(".q-opt-2").fill("5");
        await q1.locator(".q-opt-3").fill("6");
        await q1.locator(".q-correct").selectOption("1");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        const card = page.locator(".item-card", { hasText: "Quiz đếm giờ ổn định" });
        await card.locator('[data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await waitForPreviewReady(page.locator("#stu-runner-prompt-preview"));

        // Tag the preview node to detect full teardown/recreation
        await page.evaluate(() => {
          const el = document.getElementById("stu-runner-prompt-preview");
          if (el) el.dataset.stabilityToken = "alive-1";
          window.scrollTo(0, 180);
        });
        await page.waitForTimeout(2200);
        const beforeTimer = await page.locator("#quiz-timer-badge").innerText();
        assert(!beforeTimer.includes("10:00"), `Timer should have ticked down from 10:00 (got "${beforeTimer}")`);

        await page.locator('input[name="quiz-q-1"][value="1"]').check();
        await page.waitForTimeout(150);

        const afterState = await page.evaluate(() => ({
          timerText: document.getElementById("quiz-timer-badge")?.innerText || "",
          scrollY: window.scrollY,
          token: document.getElementById("stu-runner-prompt-preview")?.dataset.stabilityToken || null
        }));
        assert(!afterState.timerText.includes("10:00"), `Timer must NOT reset to 10:00 on radio click (got "${afterState.timerText}")`);
        assert(afterState.scrollY > 50, `Scroll position must NOT reset to 0 on radio click (got ${afterState.scrollY})`);
        assert(afterState.token === "alive-1", "#stu-runner-prompt-preview must NOT be destroyed/rebuilt on radio click");
      });
    }
  },
  {
    id: "T1-F5-03",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "BASELINE-PASS",
    name: "Check single question and reveal progressive scaffolding (hint, step, full)",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('[data-check-question="0"]').click();
        assertIncludes(await page.locator("#form-student-quiz").innerText(), "Chính xác", "Check button should show correctness badge");

        await page.locator('[data-reveal-hint="q_0"]').click();
        assert((await page.locator(".hint-card").count()) === 1, "Hint 1 should appear");
        await page.locator('[data-reveal-step="q_0"]').click();
        assert((await page.locator(".step-card").count()) === 1, "Step 1 should appear");
        await page.locator('[data-toggle-full="q_0"]').click();
        assert((await page.locator(".quiz-explanation").count()) >= 1, "Full explanation should reveal");
      });
    }
  },
  {
    id: "T1-F5-04",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "M2-TARGET",
    name: "Submit quiz shows review with score, Em đã chọn on right+wrong, submittedAt, and persists",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        // Q1 correct = 2, Q2 correct = 0, Q3 correct = 1 -> choose 2, 0, 0 (2/3 = 6.7)
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="0"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp bài/i);

        const mainTxt = await page.locator("#main-content").innerText();
        assertIncludes(mainTxt, "6.7 / 10", "Score banner should show 6.7 / 10");
        assertIncludes(mainTxt, "2/3 câu đúng", "Score banner should show 2/3 correct");
        assertMatch(mainTxt, /\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/, "Review should display submittedAt date+time");

        const q0Opts = page.locator(".quiz-question").nth(0).locator(".quiz-option.opt-correct");
        assertIncludes(await q0Opts.innerText(), "Em đã chọn", "Correct option chosen by student should explicitly show 'Em đã chọn'");
        const q2Wrong = page.locator(".quiz-question").nth(2).locator(".quiz-option.opt-wrong");
        assertIncludes(await q2Wrong.innerText(), "Em đã chọn", "Wrong option chosen by student should show 'Em đã chọn'");

        await reloadAndWait(page);
        await clickStudentNav(page, "homework");
        const bt02Card = page.locator(".item-card", { hasText: "Luyện tập tương tác 2" });
        assertIncludes(await bt02Card.innerText(), "6.7/10", "Submitted score should persist on card after reload");
      });
    }
  },
  {
    id: "T1-F5-05",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "M2-TARGET",
    name: "Quiz review mode allows collapsing and re-expanding step-by-step solutions",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT01"][data-quiz-mode="review"]').click();

        const q0 = page.locator(".quiz-question").nth(0);
        const toggleBtn = q0.locator('[data-toggle-full="q_0"]');
        assert((await q0.locator(".step-card").count()) > 0, "Review mode should initially show step-by-step solutions");
        await toggleBtn.click();
        assert((await q0.locator(".step-card").count()) === 0, "Clicking collapse toggle in review mode must collapse steps");
        await toggleBtn.click();
        assert((await q0.locator(".step-card").count()) > 0, "Clicking toggle again must re-expand steps");
      });
    }
  },
  {
    id: "T1-F5-06",
    tier: 1,
    feature: "F5 Student Quiz",
    tag: "M2-TARGET",
    name: "Retaking quiz clears stale teacherComment and updates score & timestamp",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT01"][data-quiz-mode="review"]').click();
        assertIncludes(await page.locator("#main-content").innerText(), "Minh Khang nắm chắc", "Seeded teacherComment should appear initially");

        await page.locator("#btn-retake-quiz").click();
        await page.locator('[data-quiz-layout="all"]').click();
        // Select 1 wrong, 2 right -> 6.7/10
        await page.locator('input[name="quiz-q-0"][value="0"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="2"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp bài/i);

        const afterTxt = await page.locator("#main-content").innerText();
        assertIncludes(afterTxt, "6.7 / 10", "Retake should update score");
        assert(!afterTxt.includes("Minh Khang nắm chắc"), "Stale teacherComment must be cleared after student retake");
      });
    }
  },

  // ==========================================================================
  // FEATURE 6: Student Essay Submission & Dedicated Review View (5 tests)
  // ==========================================================================
  {
    id: "T1-F6-01",
    tier: 1,
    feature: "F6 Student Essay Review",
    tag: "M2-TARGET",
    name: "Submit essay with text & attachment and view read-only submission summary",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();

        await page.locator("#student-essay-text").fill("ƯCLN(24, 18) = 6 nên chia được nhiều nhất 6 tổ.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "bai_tu_luan_hs01.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Chi tiết bài làm: 24 = 2^3 * 3; 18 = 2 * 3^2.", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp bài tự luận/i);

        // Should either transition directly into read-only review OR allow 1-click open review
        if ((await page.locator("#student-essay-text").count()) === 0 && /Xem lại bài/i.test(await page.locator("#main-content").innerText())) {
          // If still on homework list, open review; if already in review, verify directly
          const reviewBtn = page.locator(".item-card", { hasText: "Tìm ƯCLN" }).locator("button, a").filter({ hasText: /Xem lại/i }).first();
          if (await reviewBtn.isVisible().catch(() => false)) {
            await reviewBtn.click();
          }
        }
        assert((await page.locator("#form-student-essay").count()) === 0, "Submitted essay review must be read-only (not editable #form-student-essay)");
        const revTxt = await page.locator("#main-content").innerText();
        assertIncludes(revTxt, "ƯCLN(24, 18) = 6 nên chia được nhiều nhất 6 tổ.", "Review must show submitted essay text");
        assertMatch(revTxt, /Chờ.*chấm/i, "Ungraded essay review must show waiting status");
        assertMatch(revTxt, /\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/, "Essay review must display submittedAt timestamp");
      });
    }
  },
  {
    id: "T1-F6-02",
    tier: 1,
    feature: "F6 Student Essay Review",
    tag: "M2-TARGET",
    name: "Submitted essay read-only review mounts inline file preview across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Bài làm kèm tệp đính kèm.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "bai_lam_kem_tep.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Nội dung tệp bài làm tự luận của HS01", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp bài tự luận/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tìm ƯCLN");

        await page.waitForTimeout(250);
        const main = page.locator("#main-content");
        await waitForPreviewReady(main);
        assert((await main.locator(".file-preview-text").count()) > 0, "Read-only essay review should mount inline file preview");
        assertIncludes(await main.locator(".file-preview-text").innerText(), "Nội dung tệp bài làm tự luận", "Mounted file preview should display student's uploaded text");
      });
    }
  },
  {
    id: "T1-F6-03",
    tier: 1,
    feature: "F6 Student Essay Review",
    tag: "M2-TARGET",
    name: "Separate Làm lại action from Essay review lets student edit and resubmit",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Lời giải ban đầu.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp bài tự luận/i);

        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tìm ƯCLN");
        assert((await page.locator("#form-student-essay").count()) === 0, "Should open in read-only review first");

        const retakeBtn = page.locator("#main-content button").filter({ hasText: /Làm lại|Chỉnh sửa/i }).first();
        await retakeBtn.click();
        await page.locator("#form-student-essay").waitFor({ state: "visible" });
        const prefilled = await page.locator("#student-essay-text").inputValue();
        assertIncludes(prefilled, "Lời giải ban đầu.", "Edit form should prefill prior submission text");

        await page.locator("#student-essay-text").fill("Lời giải cập nhật lần 2.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp bài/i);

        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tìm ƯCLN");
        assertIncludes(await page.locator("#main-content").innerText(), "Lời giải cập nhật lần 2.", "Updated essay text should reflect in review");
      });
    }
  },
  {
    id: "T1-F6-04",
    tier: 1,
    feature: "F6 Student Essay Review",
    tag: "BASELINE-PASS",
    name: "Essay scaffolding reveals hints & steps while preserving typed draft",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();

        await page.locator("#student-essay-text").fill("Nháp lời giải câu a");
        await page.locator('[data-reveal-hint="essay"]').click();
        assert((await page.locator(".hint-card").count()) === 1, "Essay hint 1 should appear");
        assert((await page.locator("#student-essay-text").inputValue()) === "Nháp lời giải câu a", "Typed draft must be preserved after hint click");

        await page.locator('[data-reveal-step="essay"]').click();
        assert((await page.locator(".step-card").count()) === 1, "Essay step 1 should appear");
        await page.locator('[data-toggle-full="essay"]').click();
        assertIncludes(await page.locator("#main-content").innerText(), "ƯCLN(24, 18) = 6", "Full essay solution should reveal");
      });
    }
  },
  {
    id: "T1-F6-05",
    tier: 1,
    feature: "F6 Student Essay Review",
    tag: "M2-TARGET",
    name: "Graded essay review shows score, teacher comment, and reference solution",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("ƯCLN(24, 18) = 6, mỗi tổ 4 nam 3 nữ.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT03");
        await page.locator('[data-grade-student="HS01"]').click();
        await page.locator("#grade-score").fill("8.5");
        await page.locator("#grade-comment").fill("Trình bày rõ ràng");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu điểm/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tìm ƯCLN");

        const txt = await page.locator("#main-content").innerText();
        assertIncludes(txt, "8.5", "Graded essay review should show 8.5");
        assertIncludes(txt, "Trình bày rõ ràng", "Graded essay review should show teacher comment");
        assertIncludes(txt, "Chia được nhiều nhất 6 tổ", "Graded essay review should show reference solution");
      });
    }
  },

  // ==========================================================================
  // FEATURE 7: Student Submitted-Work Review Entry & History Links (5 tests)
  // ==========================================================================
  {
    id: "T1-F7-01",
    tier: 1,
    feature: "F7 Student Review Entry",
    tag: "M2-TARGET",
    name: "Primary Xem lại bài đã làm view lists seeded BT01 with 1-click review button",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        const main = page.locator("#main-content");
        const txt = await main.innerText();
        assertIncludes(txt, "Luyện tập tương tác 1", "Seeded BT01 submission should appear in review section");
        assertIncludes(txt, "10.0", "Seeded score 10.0 should appear");
        const reviewBtns = main.locator("button, a").filter({ hasText: /Xem lại/i });
        assert((await reviewBtns.count()) >= 1, "Review entry should provide 1-click 'Xem lại' button for submitted work");
      });
    }
  },
  {
    id: "T1-F7-02",
    tier: 1,
    feature: "F7 Student Review Entry",
    tag: "M2-TARGET",
    name: "Both newly submitted quiz and essay appear in Xem lại bài đã làm",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Chia được 6 tổ.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        const txt = await page.locator("#main-content").innerText();
        assertIncludes(txt, "Luyện tập tương tác 2", "Submitted quiz BT02 should appear in review history");
        assertIncludes(txt, "Tìm ƯCLN và chia nhóm", "Submitted essay BT03 should appear in review history");
      });
    }
  },
  {
    id: "T1-F7-03",
    tier: 1,
    feature: "F7 Student Review Entry",
    tag: "M2-TARGET",
    name: "1-click Xem lại opens quiz review and essay read-only review directly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Bài làm tự luận để xem lại.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Luyện tập tương tác 1");
        assertIncludes(await page.locator("#main-content").innerText(), "KẾT QUẢ BÀI LÀM", "1-click on BT01 should open Quiz Review");

        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tìm ƯCLN");
        assert((await page.locator("#form-student-essay").count()) === 0, "1-click on BT03 should open read-only Essay Review");
        assertIncludes(await page.locator("#main-content").innerText(), "Bài làm tự luận để xem lại.");
      });
    }
  },
  {
    id: "T1-F7-04",
    tier: 1,
    feature: "F7 Student Review Entry",
    tag: "M2-TARGET",
    name: "Extra-practice submission (unassigned to class) is reviewable from history",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        // Uncheck all classes, keep isExtraPractice checked
        const cbs = page.locator('input[name="new-ass-cls"]');
        const count = await cbs.count();
        for (let i = 0; i < count; i++) {
          if (await cbs.nth(i).isChecked()) await cbs.nth(i).uncheck();
        }
        await page.locator("#new-ass-title").fill("Tự luyện ngoài giờ không giao lớp");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("10 : 2 = ?");
        await q0.locator(".q-opt-0").fill("5");
        await q0.locator(".q-opt-1").fill("4");
        await q0.locator(".q-opt-2").fill("6");
        await q0.locator(".q-opt-3").fill("2");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await switchRoleOpaque(page, "student");
        // Navigate to practice or homework (wherever extra practice lives)
        const navTxt = await page.locator("#sidebar-nav").innerText();
        if (/Luyện tập/i.test(navTxt)) {
          await clickStudentNav(page, "practice");
        } else {
          await clickStudentNav(page, "homework");
        }
        const extraCard = page.locator(".item-card", { hasText: "Tự luyện ngoài giờ không giao lớp" });
        assert((await extraCard.count()) === 1, "Extra practice assignment should be visible to student");
        await extraCard.locator('[data-start-quiz]').first().click();
        await page.locator('input[name="quiz-q-0"][value="0"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await clickReviewButton(page.locator("#main-content"), "Tự luyện ngoài giờ không giao lớp");
        assertIncludes(await page.locator("#main-content").innerText(), "10.0 / 10", "Extra practice review should open cleanly");
      });
    }
  },
  {
    id: "T1-F7-05",
    tier: 1,
    feature: "F7 Student Review Entry",
    tag: "M2-TARGET",
    name: "Review history entries, timestamps, and review views survive reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        const row = page.locator("tr, .item-card", { hasText: "Luyện tập tương tác 2" }).first();
        assertIncludes(await row.innerText(), "10.0", "Score should persist in review history after reload");
        assertMatch(await row.innerText(), /\d{2}\/\d{2}\/\d{4}/, "Date/time should persist in review history");
        await clickReviewButton(page.locator("#main-content"), "Luyện tập tương tác 2");
        assertIncludes(await page.locator("#main-content").innerText(), "KẾT QUẢ BÀI LÀM", "1-click review should still work after reload");
      });
    }
  },

  // ==========================================================================
  // FEATURE 8: Clutter-Free Student UI & Compact Role Switcher (6 tests)
  // ==========================================================================
  {
    id: "T1-F8-01",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "Demo banner and Backup button are hidden in Student mode",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)), ".demo-banner must be hidden in Student mode");
        assert(!(await page.locator("#btn-open-backup").isVisible().catch(() => false)), "#btn-open-backup must be hidden in Student mode");
      });
    }
  },
  {
    id: "T1-F8-02",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "4-role switcher bar is collapsed/hidden and compact role switcher is visible in Student mode",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        const fullBarBtns = await page.locator(".role-switcher .role-btn:visible").count();
        assert(fullBarBtns < 4, `Full 4-button .role-switcher bar should be hidden/collapsed in Student mode (found ${fullBarBtns} visible role buttons)`);

        const compactCount = await page
          .locator("header [data-role-switcher-toggle]:visible, header [data-compact-role-btn]:visible, header button[aria-label*='vai trò' i]:visible, header select[aria-label*='vai trò' i]:visible, header .compact-role-btn:visible")
          .count();
        assert(compactCount >= 1, "A compact role-switcher button/control must remain visible in header during Student mode");
      });
    }
  },
  {
    id: "T1-F8-03",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "Compact role switcher switches cleanly Student -> Teacher -> Student",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await switchRoleOpaque(page, "teacher");
        assert(await page.locator(".demo-banner").isVisible(), "Switching back to teacher should restore .demo-banner");
        assert(await page.locator("#btn-open-backup").isVisible(), "Switching back to teacher should restore #btn-open-backup");
        assert((await page.locator('#sidebar-nav [data-screen="materials"]').count()) === 1, "Teacher materials nav should restore");

        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)), "Switching back to student should re-hide .demo-banner");
      });
    }
  },
  {
    id: "T1-F8-04",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "Student navigation focuses on Bài học, Bài tập, Xem lại bài đã làm without other-role clutter",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        const navText = await page.locator("#sidebar-nav").innerText();
        assertMatch(navText, /Bài học/i, "Student nav should have Bài học");
        assertMatch(navText, /Bài tập/i, "Student nav should have Bài tập");
        assertMatch(navText, /Xem lại/i, "Student nav should have Xem lại bài đã làm");
        assert(!/Công & Lương|Học liệu|Kết quả & nhận xét|Lớp dạy|Chấm công/i.test(navText), "Other-role tabs must not appear in Student nav");
      });
    }
  },
  {
    id: "T1-F8-05",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "Secondary stats (Chuyên cần lớp học, bar-chart, KPI grid clutter) are hidden/collapsed in Student mode",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        for (const tab of ["lessons", "homework", "review"]) {
          await clickStudentNav(page, tab);
          const visibleAtt = await page.locator("#main-content :text('Chuyên cần lớp học'):visible").count().catch(() => 0);
          const visibleBarChart = await page.locator("#main-content .bar-chart:visible").count();
          assert(visibleAtt === 0, `Secondary stat 'Chuyên cần lớp học' should be hidden/collapsed on Student '${tab}'`);
          assert(visibleBarChart === 0, `Score .bar-chart clutter should be hidden/collapsed on Student '${tab}'`);
        }
      });
    }
  },
  {
    id: "T1-F8-06",
    tier: 1,
    feature: "F8 Clean Student UI",
    tag: "M3-TARGET",
    name: "Student mode displays clean student identity without Active Learning jargon spam",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        const bodyTxt = await page.locator("#main-content").innerText();
        assertIncludes(bodyTxt, "Toán 6A", "Active student class Toán 6A should be shown clearly");
        const profileOrBar = (await page.locator("#sidebar-profile").innerText()) + " " + bodyTxt;
        assertIncludes(profileOrBar, "Nguyễn Minh Khang", "Active student name should be visible");
        const jargonCount = (bodyTxt.match(/Active Learning/gi) || []).length;
        assert(jargonCount <= 1, `Student primary screen should avoid repetitive 'Active Learning' jargon spam (found ${jargonCount})`);
      });
    }
  },

  // ==========================================================================
  // FEATURE 9: Student UI & Modal Responsiveness (5 tests)
  // ==========================================================================
  {
    id: "T1-F9-01",
    tier: 1,
    feature: "F9 Responsive Layout",
    tag: "M3-TARGET",
    name: "Desktop 1280x720 has zero overflow/overlap across all Student screens",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 1280, height: 720 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        assert(await page.locator("#app-sidebar").isVisible(), "Desktop sidebar should be visible at 1280x720");
        assert(!(await page.locator("#mobile-nav").isVisible()), "Mobile nav should be hidden at 1280x720");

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
      });
    }
  },
  {
    id: "T1-F9-02",
    tier: 1,
    feature: "F9 Responsive Layout",
    tag: "M3-TARGET",
    name: "Mobile 375x812 has zero overflow/overlap and clean mobile-nav across Student screens",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        assert(!(await page.locator("#app-sidebar").isVisible()), "Desktop sidebar should be hidden at 375x812");
        assert(await page.locator("#mobile-nav").isVisible(), "Mobile nav should be visible at 375x812");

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
      });
    }
  },
  {
    id: "T1-F9-03",
    tier: 1,
    feature: "F9 Responsive Layout",
    tag: "M3-TARGET",
    name: "Header brand, compact role switcher, and card actions have zero collision at 375px & 1280px",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);
        await page.setViewportSize({ width: 1280, height: 720 });
        await page.waitForTimeout(100);
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T1-F9-04",
    tier: 1,
    feature: "F9 Responsive Layout",
    tag: "M3-TARGET",
    name: "Select controls in Student and Teacher views do not overflow 375px containers",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T1-F9-05",
    tier: 1,
    feature: "F9 Responsive Layout",
    tag: "M3-TARGET",
    name: "Teacher modals (Material, Assignment, Grade) fit within 375x812 and 1280x720 viewports",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: false });
        await page.locator("#modal-close").click();

        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: false });
        await page.locator("#modal-close").click();

        await clickTeacherNav(page, "results");
        await page.locator('[data-grade-student="HS01"]').click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: false });
        await page.locator("#modal-close").click();
      });
    }
  },

  // ==========================================================================
  // FEATURE 10: Grade 6 Math Semester 1 Theory .md File (5 tests)
  // ==========================================================================
  {
    id: "T1-F10-01",
    tier: 1,
    feature: "F10 Theory .md",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md exists as clean UTF-8 file (> 5 KB)",
    async run() {
      const { raw } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      assert(raw.length > 5000, `Toan6_HK1_LyThuyet.md should be substantial (> 5 KB), got ${raw.length} bytes`);
    }
  },
  {
    id: "T1-F10-02",
    tier: 1,
    feature: "F10 Theory .md",
    tag: "M4-TARGET",
    name: "Theory .md includes title, TOC, and all 5 HK1 Chapters (KNTT)",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      assertMatch(text, /^#\s+.+/m, "Missing top-level # Markdown heading");
      assertMatch(text, /Mục lục/i, "Missing Table of Contents (Mục lục)");
      assertMatch(text, /Chương\s*(I|1)\b.*Số tự nhiên/i, "Missing Chương I: Số tự nhiên");
      assertMatch(text, /Chương\s*(II|2)\b.*chia hết/i, "Missing Chương II: Tính chia hết");
      assertMatch(text, /Chương\s*(III|3)\b.*Số nguyên/i, "Missing Chương III: Số nguyên");
      assertMatch(text, /Chương\s*(IV|4)\b.*hình phẳng/i, "Missing Chương IV: Một số hình phẳng trong thực tiễn");
      assertMatch(text, /Chương\s*(V|5)\b.*đối xứng/i, "Missing Chương V: Tính đối xứng");
    }
  },
  {
    id: "T1-F10-03",
    tier: 1,
    feature: "F10 Theory .md",
    tag: "M4-TARGET",
    name: "Theory .md covers all required Arithmetic and Geometry topics",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const requiredTopics = [
        /Tập hợp/i,
        /Lũy thừa/i,
        /ƯCLN|Ước chung lớn nhất/i,
        /BCNN|Bội chung nhỏ nhất/i,
        /Số nguyên âm/i,
        /Tam giác đều/i,
        /Hình vuông/i,
        /Hình thoi/i,
        /Hình bình hành/i,
        /Hình thang cân/i,
        /Trục đối xứng/i,
        /Tâm đối xứng/i
      ];
      for (const rx of requiredTopics) {
        assertMatch(text, rx, `Theory .md missing required Grade 6 topic ${rx}`);
      }
    }
  },
  {
    id: "T1-F10-04",
    tier: 1,
    feature: "F10 Theory .md",
    tag: "M4-TARGET",
    name: "Theory .md includes worked examples, pitfall notes, summary tables, and KNTT notation",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      assertMatch(text, /Ví dụ/i, "Missing worked examples (Ví dụ)");
      assertMatch(text, /Ghi nhớ|Lưu ý|Lỗi hay gặp|Sai lầm/i, "Missing study tips/pitfall callouts");
      assertMatch(text, /\{[^}]*;[^}]*\}/, "Missing Vietnamese semicolon set notation {a; b; ...}");
      const { tables, issues } = checkMarkdownTables(text);
      assert(tables.length >= 2, `Expected summary Markdown tables (>= 2), found ${tables.length}`);
      assert(issues.length === 0, `Table issues in Theory .md:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T1-F10-05",
    tier: 1,
    feature: "F10 Theory .md",
    tag: "M4-TARGET",
    name: "Theory .md has valid math delimiters and zero empty sections",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const mathIssues = checkLatexDelimiters(text);
      assert(mathIssues.length === 0, `LaTeX delimiter issues:\n${mathIssues.join("\n")}`);
      const placeholderIssues = scanMdPlaceholders(text);
      assert(placeholderIssues.length === 0, `Placeholder/empty section issues:\n${placeholderIssues.join("\n")}`);
    }
  },

  // ==========================================================================
  // FEATURE 11: Grade 6 Math End-of-HK1 Mocktest .md File (5 tests)
  // ==========================================================================
  {
    id: "T1-F11-01",
    tier: 1,
    feature: "F11 Mocktest .md",
    tag: "M4-TARGET",
    name: "Toan6_HK1_DeThiThu_Mocktest.md exists as UTF-8 with 90-minute 10-point metadata",
    async run() {
      const { raw, text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      assert(raw.length > 4000, `Mocktest .md should be substantial (> 4 KB), got ${raw.length} bytes`);
      assertMatch(text, /Toán.*6|Lớp 6/i, "Missing Grade 6 Math identifier");
      assertMatch(text, /90\s*phút/i, "Missing 90 phút duration");
      assertMatch(text, /10([.,]0)?\s*điểm/i, "Missing 10,0 điểm total");
    }
  },
  {
    id: "T1-F11-02",
    tier: 1,
    feature: "F11 Mocktest .md",
    tag: "M4-TARGET",
    name: "Mocktest .md contains Exam Matrix and 4-Part GDPT 2018 structure",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      assertMatch(text, /Ma trận/i, "Missing Exam Matrix (Ma trận)");
      assertMatch(text, /Phần\s*(I|1)\b.*Trắc nghiệm/i, "Missing Phần I (Trắc nghiệm)");
      assertMatch(text, /Phần\s*(II|2)\b.*Đúng\s*[\/-]?\s*Sai/i, "Missing Phần II (Đúng/Sai)");
      assertMatch(text, /Phần\s*(III|3)\b.*Trả lời ngắn/i, "Missing Phần III (Trả lời ngắn)");
      assertMatch(text, /Phần\s*(IV|4)\b.*Tự luận/i, "Missing Phần IV (Tự luận)");
    }
  },
  {
    id: "T1-F11-03",
    tier: 1,
    feature: "F11 Mocktest .md",
    tag: "M4-TARGET",
    name: "Mocktest .md has 12 MCQ + 2 True/False (4 sub-items) + 4 Short Answer + 3 Essay questions",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const examBody = text.split(/^##+.*(Đáp án|Hướng dẫn giải)/im)[0] || text;
      const cauMatches = examBody.match(/\bCâu\s+\d+\b/gi) || [];
      const uniqueCau = new Set(cauMatches.map((m) => m.replace(/\s+/g, " ").toLowerCase()));
      assert(uniqueCau.size >= 18, `Expected at least 18 numbered questions (12 MCQ + 2 T/F + 4 Short) in exam body, found ${uniqueCau.size}`);

      // Check 4 sub-items a, b, c, d for Part II (split on heading lines, not matrix text)
      const partII = examBody.split(/^#{2,4}\s*Phần\s*(?:II|2)\b/im)[1]?.split(/^#{2,4}\s*Phần\s*(?:III|3)\b/im)[0] || "";
      assert((partII.match(/\ba\)/gi) || []).length >= 2, "Part II should have at least 2 'a)' sub-items");
      assert((partII.match(/\bd\)/gi) || []).length >= 2, "Part II should have at least 2 'd)' sub-items");

      // Check Part IV essays
      const partIV = examBody.split(/^#{2,4}\s*Phần\s*(?:IV|4)\b/im)[1] || "";
      const essayItems = partIV.match(/\b(Bài|Câu)\s+\d+/gi) || [];
      assert(essayItems.length >= 3, `Part IV should have at least 3 essay problems, found ${essayItems.length}`);
    }
  },
  {
    id: "T1-F11-04",
    tier: 1,
    feature: "F11 Mocktest .md",
    tag: "M4-TARGET",
    name: "Mocktest .md includes Answer Key, Step-by-Step Solutions, and Rubric",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      assertMatch(text, /Đáp án/i, "Missing Answer Key section");
      assertMatch(text, /Hướng dẫn giải|Lời giải chi tiết/i, "Missing Step-by-Step Solutions section");
      assertMatch(text, /Biểu điểm|Thang điểm|Hướng dẫn chấm/i, "Missing Grading Rubric");
    }
  },
  {
    id: "T1-F11-05",
    tier: 1,
    feature: "F11 Mocktest .md",
    tag: "M4-TARGET",
    name: "Mocktest .md questions span all Chapters I–V of Grade 6 Math HK1",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const examBody = text.split(/^##+.*(Đáp án|Hướng dẫn giải)/im)[0] || text;
      assertMatch(examBody, /tập hợp|lũy thừa|số tự nhiên/i, "Mocktest should cover Chapter I");
      assertMatch(examBody, /chia hết|ƯCLN|BCNN|nguyên tố/i, "Mocktest should cover Chapter II");
      assertMatch(examBody, /số nguyên|âm|\b-\d+/i, "Mocktest should cover Chapter III");
      assertMatch(examBody, /chu vi|diện tích|hình thang|hình thoi|hình bình hành|hình vuông|tam giác đều/i, "Mocktest should cover Chapter IV");
      assertMatch(examBody, /đối xứng/i, "Mocktest should cover Chapter V");
    }
  },
  {
    id: "T1-F9-01",
    tier: 1,
    feature: "F9 Answer sheet parts",
    tag: "NEW",
    name: "Auto-grade Đúng/Sai (1 mệnh đề & 4 ý, thang Bộ GD) and trả lời ngắn",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        const r = await page.evaluate(() => {
          const L = window.CLP_LEARN;
          const ass = { questions: [
            { kind: "mcq", num: 1, answer: "A", points: 0.25 },
            { kind: "tf", num: 1, statements: 4, answer: "TFFT", points: 1 },
            { kind: "tf", num: 2, statements: 4, answer: "TFFT", points: 1, tfScoring: "even" },
            { kind: "tf", num: 3, statements: 1, answer: "F", points: 0.5 },
            { kind: "short", num: 1, answer: "1/2|0,5", points: 0.5 },
            { kind: "short", num: 2, answer: "-2,5", points: 0.5 }
          ] };
          const g = L.gradeAuto(ass, { 0: "A", 1: "TFTT", 2: "TFTT", 3: "S", 4: "0.5", 5: "-2.50" });
          return {
            pts: g.details.map((d) => d.points),
            auto: g.autoPoints,
            max: g.autoMax,
            labels: ass.questions.map((q, i) => L.questionLabel(ass, i)),
            answered: [L.isAnswered(ass.questions[1], "TF_T"), L.isAnswered(ass.questions[1], "TFTT")],
            ladder: [0, 1, 2, 3, 4].map((k) => L.gradeTf({ statements: 4, answer: "TTTT", points: 1 }, "T".repeat(k) + "F".repeat(4 - k)).points)
          };
        });
        assert(JSON.stringify(r.ladder) === JSON.stringify([0, 0.1, 0.25, 0.5, 1]), "BGD ladder wrong: " + r.ladder);
        assert(JSON.stringify(r.pts) === JSON.stringify([0.25, 0.5, 0.75, 0.5, 0.5, 0.5]), "Points wrong: " + r.pts);
        assert(r.auto === 3 && r.max === 3.75, "Totals wrong: " + r.auto + "/" + r.max);
        assert(r.labels[1] === "Câu 1 (Đ/S)" && r.labels[4] === "Câu 1 (TLN)" && r.labels[0] === "Câu 1", "Labels wrong: " + r.labels);
        assert(r.answered[0] === false && r.answered[1] === true, "isAnswered wrong");
      });
    }
  }
];
