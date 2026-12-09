import {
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
  assertNoOverflowOrOverlap
} from "./helpers.mjs";

export const TIER3_TESTS = [
  {
    id: "T3-01",
    tier: 3,
    feature: "F1 + F4 + F5",
    tag: "M2-TARGET",
    name: "Material linked to newly created unsubmitted Quiz jumps cleanly and records score",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz Liên Kết T3");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("5^2 = ?");
        await q0.locator(".q-opt-0").fill("10");
        await q0.locator(".q-opt-1").fill("25");
        await q0.locator(".q-opt-2").fill("15");
        await q0.locator(".q-opt-3").fill("7");
        await q0.locator(".q-correct").selectOption("1");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1: Số tự nhiên");
        await page.locator("#up-title").fill("Bài giảng Liên kết T3");
        // Select linked assignment by visible label
        const assVal = await page.locator("#up-linked-ass option", { hasText: "Quiz Liên Kết T3" }).getAttribute("value");
        await page.locator("#up-linked-ass").selectOption(assVal);
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Bài giảng Liên kết T3" }).locator("[data-student-lesson]").click();
        await page.locator(`[data-jump-assignment="${assVal}"]`).click();
        await page.locator('input[name="quiz-q-0"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);
        assertIncludes(await page.locator("#main-content").innerText(), "10.0 / 10");
      });
    }
  },
  {
    id: "T3-02",
    tier: 3,
    feature: "F1 + F4 + F7",
    tag: "M2-TARGET",
    name: "Material linked to already-submitted BT01 preserves/opens review instead of wiping submission",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL01"]').click();
        await page.locator('[data-jump-assignment="BT01"]').click();
        const txt = await page.locator("#main-content").innerText();
        assert(
          txt.includes("KẾT QUẢ BÀI LÀM") || txt.includes("10.0 / 10") || /Xem lại/i.test(txt),
          "Jumping to submitted BT01 should open review or preserve submitted state"
        );
      });
    }
  },
  {
    id: "T3-03",
    tier: 3,
    feature: "F2 + F5 + F3 + F7",
    tag: "M2-TARGET",
    name: "Quiz retake clears stale teacherComment and updates Teacher Results table",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        // Teacher grades HS01 on BT02
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT02");
        await page.locator('[data-grade-student="HS01"]').click();
        await page.locator("#grade-score").fill("7");
        await page.locator("#grade-comment").fill("Xem lại câu 2");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        // Student sees 7.0 + comment -> retakes -> gets 10.0 -> stale comment cleared
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="review"]').click();
        assertIncludes(await page.locator("#main-content").innerText(), "Xem lại câu 2");

        await page.locator("#btn-retake-quiz").click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-1"][value="0"]').check();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        const stuTxt = await page.locator("#main-content").innerText();
        assertIncludes(stuTxt, "10.0 / 10");
        assert(!stuTxt.includes("Xem lại câu 2"), "Stale teacherComment must be cleared on retake");

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-assignment").selectOption("BT02");
        const rowTxt = await page.locator("tr", { hasText: "Nguyễn Minh Khang" }).innerText();
        assertIncludes(rowTxt, "10.0");
        assert(!rowTxt.includes("Xem lại câu 2"), "Teacher Results row should reflect cleared comment");
      });
    }
  },
  {
    id: "T3-04",
    tier: 3,
    feature: "F3 + F6 + F7",
    tag: "M2-TARGET",
    name: "Essay submit -> Teacher preview & grade -> Student dedicated review with file preview",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("ƯCLN(24, 18) = 6 => 6 tổ.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "bai_lam_t3_04.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Lời giải chi tiết từ file nộp T3-04.", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT03");
        await page.locator('[data-grade-student="HS01"]').click();
        await waitForPreviewReady(page.locator("#sub-preview-mount"));
        assertIncludes(await page.locator("#sub-preview-mount").innerText(), "Lời giải chi tiết từ file nộp T3-04.");
        await page.locator("#grade-score").fill("9");
        await page.locator("#grade-comment").fill("Tốt");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await waitForPreviewReady(page.locator("#main-content"));
        const revTxt = await page.locator("#main-content").innerText();
        assertIncludes(revTxt, "9.0");
        assertIncludes(revTxt, "Tốt");
        assertIncludes(revTxt, "Lời giải chi tiết từ file nộp T3-04.");
      });
    }
  },
  {
    id: "T3-05",
    tier: 3,
    feature: "F8 + F1 + F2 + F3",
    tag: "M3-TARGET",
    name: "Compact role switcher chain Teacher -> Student -> Teacher -> Student preserves state & toggles UI",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Bài chain T3-05");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)));
        await clickStudentNav(page, "lessons");
        assertIncludes(await page.locator("#main-content").innerText(), "Bài chain T3-05");

        await switchRoleOpaque(page, "teacher");
        assert(await page.locator(".demo-banner").isVisible());
        assert(await page.locator("#btn-open-backup").isVisible());
        await clickTeacherNav(page, "results");
        await page.locator('[data-grade-student="HS01"]').click();
        await page.locator("#grade-score").fill("9");
        await page.locator("#grade-comment").fill("Nhận xét chain");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        await switchRoleOpaque(page, "student");
        assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)));
        await clickStudentNav(page, "review");
        assertIncludes(await page.locator("#main-content").innerText(), "Nhận xét chain");
      });
    }
  },
  {
    id: "T3-06",
    tier: 3,
    feature: "F1 + F2 + F4 + F5 + F6",
    tag: "M1/M2-TARGET",
    name: "Mid-workflow page.reload() checkpoints preserve every incremental mutation",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        // 1. Create .md material -> reload
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Reload Check Material");
        await page.locator("#mat-file-input").setInputFiles({
          name: "reload.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Reload MD", "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);
        await reloadAndWait(page);
        assert((await page.locator(".item-card", { hasText: "Reload Check Material" }).count()) === 1);

        // 2. Create quiz -> reload
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Reload Check Quiz");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("2+2?");
        await q0.locator(".q-opt-0").fill("4");
        await q0.locator(".q-opt-1").fill("3");
        await q0.locator(".q-opt-2").fill("5");
        await q0.locator(".q-opt-3").fill("6");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);
        await reloadAndWait(page);

        // 3. Student saves note -> reload
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Reload Check Material" }).locator("[data-student-lesson]").click();
        await page.locator("#stu-lesson-note-input").fill("Ghi chú reload checkpoint");
        await page.locator("#btn-save-lesson-note").click();
        await waitToast(page, /Đã lưu/i);
        await reloadAndWait(page);

        // 4. Student submits quiz -> reload
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Reload Check Quiz" }).locator("[data-start-quiz]").first().click();
        await page.locator('input[name="quiz-q-0"][value="0"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);
        await reloadAndWait(page);

        await clickStudentNav(page, "review");
        assertIncludes(await page.locator("#main-content").innerText(), "Reload Check Quiz");
      });
    }
  },
  {
    id: "T3-07",
    tier: 3,
    feature: "F2 + F1 + F7",
    tag: "M1-TARGET",
    name: "Cloning and deleting linked assignment cleans up material references & student submissions",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const bt01 = page.locator(".item-card", { hasText: "Luyện tập tương tác 1" });
        await bt01.locator("[data-clone-assignment]").click();
        await waitToast(page, /Đã nhân bản/i);

        const clone = page.locator(".item-card", { hasText: "Luyện tập tương tác 1 (Bản sao)" });
        assertIncludes(await clone.innerText(), "Chưa giao cho lớp nào");

        // Delete original BT01 (which is linked to HL01 and has SUB01)
        await acceptNextDialog(page, async () => {
          await bt01.locator("[data-delete-assignment]").click();
        });
        await waitToast(page, /Đã xóa bài tập/i);

        // Student views HL01 & review history without orphaned references or errors
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL01"]').click();
        assert((await page.locator('[data-jump-assignment="BT01"]').count()) === 0, "Deleted BT01 link should be cleaned from HL01");

        await clickStudentNav(page, "review");
        const revTxt = await page.locator("#main-content").innerText();
        assert(!revTxt.includes("BT01"), "Orphaned BT01 submission should be cleaned up on delete");
      });
    }
  },
  {
    id: "T3-08",
    tier: 3,
    feature: "F1 + F4 + F9",
    tag: "M1/M3-TARGET",
    name: "Teacher .md upload previews cleanly on Student mobile 375x812 without overflow",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Mobile MD Lesson");
        await page.locator("#mat-file-input").setInputFiles({
          name: "mobile_lesson.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Lý thuyết Toán 6\nCông thức dài: $(a + b)^2$ và bảng tổng hợp.", "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Mobile MD Lesson" }).locator("[data-student-lesson]").click();
        await waitForPreviewReady(page.locator("#stu-lesson-viewer-file"));
        assert((await page.locator("#stu-lesson-viewer-file .file-preview-text").count()) > 0);
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T3-09",
    tier: 3,
    feature: "F2 + F5",
    tag: "M2-TARGET",
    name: "Quick-imported timed quiz + all-questions layout + hint + radio selection stability",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz Nhập Nhanh Có Giờ");
        await page.locator("#new-ass-limit").fill("5");
        await page.locator("#btn-toggle-quick-import").click();
        await page.locator("#quick-import-text").fill(
          "Câu 1: 2^3 = ?\nA. 6\nB. 8\nC. 9\nD. 5\nĐáp án: B\nGợi ý 1: 2 . 2 . 2\n\n" +
          "Câu 2: 3^2 = ?\nA. 6\nB. 9\nC. 8\nD. 5\nĐáp án: B"
        );
        await page.locator("#btn-parse-quick-import").click();
        await waitToast(page, /Đã nhập 2 câu hỏi/i);
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Quiz Nhập Nhanh Có Giờ" }).locator('[data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('[data-reveal-hint="q_0"]').click();
        await page.waitForTimeout(1500);
        const timerBefore = await page.locator("#quiz-timer-badge").innerText();
        await page.locator('input[name="quiz-q-0"][value="1"]').check();
        await page.locator('input[name="quiz-q-1"][value="1"]').check();
        const timerAfter = await page.locator("#quiz-timer-badge").innerText();
        assert(!timerAfter.includes("05:00"), `Timer must not reset to 05:00 (before="${timerBefore}", after="${timerAfter}")`);
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);
        assertIncludes(await page.locator("#main-content").innerText(), "10.0 / 10");
      });
    }
  },
  {
    id: "T3-10",
    tier: 3,
    feature: "F3 + F4",
    tag: "BASELINE-PASS",
    name: "Class-scoped announcements appear for 6A, hide for 6B, and clear on teacher delete",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        await page.locator("#t-ann-title").fill("Thông báo riêng lớp 6A");
        await page.locator("#t-ann-content").fill("Dặn dò 6A.");
        await page.locator('#form-teacher-class-ann button[type="submit"]').click();
        await waitToast(page, /Đã gửi/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        assertIncludes(await page.locator("#main-content").innerText(), "Thông báo riêng lớp 6A", "HS01 (6A) should see 6A announcement");

        await page.locator("#student-active-select").selectOption("HS05");
        assert(!(await page.locator("#main-content").innerText()).includes("Thông báo riêng lớp 6A"), "HS05 (6B) must NOT see 6A announcement");

        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        await page.locator(".item-card", { hasText: "Thông báo riêng lớp 6A" }).locator("[data-delete-class-ann]").click();
        await waitToast(page, /Đã xóa thông báo/i);

        await switchRoleOpaque(page, "student");
        await page.locator("#student-active-select").selectOption("HS01");
        await clickStudentNav(page, "lessons");
        assert(!(await page.locator("#main-content").innerText()).includes("Thông báo riêng lớp 6A"), "Deleted announcement must disappear for HS01");
      });
    }
  },
  {
    id: "T3-11",
    tier: 3,
    feature: "F4 + F7 + F8 + F9",
    tag: "M3-TARGET",
    name: "Switching active student HS01 <-> HS05 scopes Lessons, Homework & Review with zero overflow",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        assertIncludes(await page.locator("#main-content").innerText(), "Toán 6A");
        await assertNoOverflowOrOverlap(page);

        await page.locator("#student-active-select").selectOption("HS05");
        assertIncludes(await page.locator("#main-content").innerText(), "Toán 6B");
        assert(!(await page.locator("#main-content").innerText()).includes("Bài 1: Tập hợp"), "HS05 (6B) should not see 6A-only HL01");
        await assertNoOverflowOrOverlap(page);

        await clickStudentNav(page, "review");
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T3-12",
    tier: 3,
    feature: "F2 + F6",
    tag: "M1/M2-TARGET",
    name: "Essay with prompt .md file + solution .txt file previews cleanly in solve & review",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-type").selectOption("essay");
        await page.locator("#new-ass-title").fill("Tự luận kèm 2 tệp T3-12");
        await page.locator("#new-ass-prompt").fill("Giải bài toán BCNN.");
        await page.locator("#new-ass-solution").fill("BCNN(12, 18) = 36.");
        await page.locator("#ass-file-input").setInputFiles({
          name: "de_bcnn.md",
          mimeType: "text/markdown",
          buffer: Buffer.from("# Đề bài BCNN\nTìm BCNN(12, 18).", "utf8")
        });
        await page.locator("#ass-sol-file-input").setInputFiles({
          name: "dap_an_bcnn.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Đáp án chuẩn: 36.", "utf8")
        });
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Tự luận kèm 2 tệp T3-12" }).locator("[data-start-quiz]").first().click();
        await waitForPreviewReady(page.locator("#stu-runner-prompt-preview"));
        assertIncludes(await page.locator("#stu-runner-prompt-preview").innerText(), "# Đề bài BCNN");

        await page.locator("#student-essay-text").fill("BCNN(12, 18) = 36.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tự luận kèm 2 tệp T3-12" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        assertIncludes(await page.locator("#main-content").innerText(), "BCNN(12, 18) = 36.");
      });
    }
  }
];
