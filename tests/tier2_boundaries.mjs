import {
  assert,
  assertMatch,
  assertIncludes,
  runBrowserTest,
  reloadAndWait,
  switchRoleOpaque,
  clickStudentNav,
  clickTeacherNav,
  waitForPreviewReady,
  waitToast,
  assertNoOverflowOrOverlap,
  readMdFileChecked,
  checkLatexDelimiters,
  scanMdPlaceholders,
  checkMarkdownTables
} from "./helpers.mjs";

export const TIER2_TESTS = [
  // ==========================================================================
  // FEATURE 1 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F1-01",
    tier: 2,
    feature: "F1 Material Boundaries",
    tag: "BASELINE-PASS",
    name: "Blank material title or lesson blocks submission and preserves count",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        const beforeCount = await page.locator("#main-content .item-card").count();
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("");
        await page.locator("#btn-save-material").click();
        assert(await page.locator("#modal-form-material").isVisible(), "Modal must stay open when title is blank");
        await page.locator("#modal-close").click();
        assert((await page.locator("#main-content .item-card").count()) === beforeCount, "Material count must remain unchanged");
      });
    }
  },
  {
    id: "T2-F1-02",
    tier: 2,
    feature: "F1 Material Boundaries",
    tag: "BASELINE-PASS",
    name: "Empty material content & no attachment saves gracefully with fallback summary",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1: Số tự nhiên");
        await page.locator("#up-title").fill("Học liệu chỉ tiêu đề");
        await page.locator("#up-content").fill("");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        const card = page.locator(".item-card", { hasText: "Học liệu chỉ tiêu đề" });
        await card.locator("[data-view-material]").click();
        const modalTxt = await page.locator("#modal-body").innerText();
        assert(!modalTxt.includes("undefined"), "Modal must never render 'undefined'");
        assertIncludes(modalTxt, "Tài liệu môn Toán", "Fallback summary should render cleanly");
      });
    }
  },
  {
    id: "T2-F1-03",
    tier: 2,
    feature: "F1 Material Boundaries",
    tag: "M1-TARGET",
    name: "Markdown .md upload with Vietnamese UTF-8 + LaTeX previews cleanly without binary warning",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Lũy thừa Markdown UTF8");
        const mdBody = "## Công thức\n$a^m \\cdot a^n = a^{m+n}$ — Tiếng Việt chuẩn UTF-8.";
        await page.locator("#mat-file-input").setInputFiles({
          name: "luy_thua.md",
          mimeType: "text/markdown",
          buffer: Buffer.from(mdBody, "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await page.locator(".item-card", { hasText: "Lũy thừa Markdown UTF8" }).locator("[data-view-material]").click();
        const mount = page.locator("#mat-preview-mount");
        await waitForPreviewReady(mount);
        const preText = await mount.locator(".file-preview-text").innerText();
        assertIncludes(preText, "$a^m \\cdot a^n = a^{m+n}$", "LaTeX & UTF-8 text should display intact");
        assert((await mount.locator(".file-preview-note").count()) === 0, "Must not display binary Office warning");
      });
    }
  },
  {
    id: "T2-F1-04",
    tier: 2,
    feature: "F1 Material Boundaries",
    tag: "BASELINE-PASS",
    name: "Checking #mat-clear-file removes existing attachment on edit",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Học liệu sẽ gỡ tệp");
        await page.locator("#mat-file-input").setInputFiles({
          name: "tep_se_go.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Nội dung tạm", "utf8")
        });
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        const card = page.locator(".item-card", { hasText: "Học liệu sẽ gỡ tệp" });
        await card.locator("[data-edit-material]").click();
        await page.locator("#mat-clear-file").check();
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã cập nhật/i);

        await card.locator("[data-view-material]").click();
        assert((await page.locator("#mat-preview-mount").count()) === 0, "Cleared file should no longer mount preview");
      });
    }
  },
  {
    id: "T2-F1-05",
    tier: 2,
    feature: "F1 Material Boundaries",
    tag: "M1-TARGET",
    name: "QuotaExceededError on inline fallback surfaces error toast and re-enables save button",
    async run(browser, baseUrl) {
      await runBrowserTest(
        browser,
        baseUrl,
        { allowConsoleErrors: true },
        async (page) => {
          await switchRoleOpaque(page, "teacher");
          await clickTeacherNav(page, "materials");
          await page.locator("#btn-upload-material").click();
          await page.locator("#up-lesson").fill("Chương 1");
          await page.locator("#up-title").fill("Test Quota Error");
          await page.locator("#mat-file-input").setInputFiles({
            name: "quota_test.txt",
            mimeType: "text/plain",
            buffer: Buffer.from("Dữ liệu test vượt quota", "utf8")
          });

          // Force IndexedDB open/transaction failure AND localStorage QuotaExceededError
          await page.evaluate(() => {
            Object.defineProperty(window, "indexedDB", {
              configurable: true,
              get() {
                return {
                  open() {
                    const req = {};
                    setTimeout(() => {
                      req.error = new Error("IDB disabled for quota test");
                      if (typeof req.onerror === "function") req.onerror();
                    }, 5);
                    return req;
                  }
                };
              }
            });
            const origSetItem = Storage.prototype.setItem;
            Storage.prototype.setItem = function (k, v) {
              if (String(k).includes("CLP_TRUNGNAM_DATA")) {
                const err = new DOMException("Quota exceeded", "QuotaExceededError");
                throw err;
              }
              return origSetItem.call(this, k, v);
            };
          });

          await page.locator("#btn-save-material").click();
          await page.waitForTimeout(300);

          const isDisabled = await page.locator("#btn-save-material").isDisabled();
          assert(!isDisabled, "#btn-save-material must re-enable after storage failure (not stuck on 'Đang lưu...')");
          assert(await page.locator("#modal-form-material").isVisible(), "Modal should stay open on storage quota failure instead of pretending success");
          const toastTxt = await page.locator("#toast").innerText().catch(() => "");
          assertMatch(toastTxt, /không thể|lỗi|dung lượng|quota/i, `Expected error toast on storage failure, got "${toastTxt}"`);
        }
      );
    }
  },

  // ==========================================================================
  // FEATURE 2 BOUNDARIES (6 tests)
  // ==========================================================================
  {
    id: "T2-F2-01",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "BASELINE-PASS",
    name: "Empty assignment title prevents creation",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const before = await page.locator("#main-content .item-card").count();
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("");
        await page.locator("#btn-save-ass").click();
        assert(await page.locator("#modal-form-ass").isVisible(), "Modal must stay open when title is blank");
        await page.locator("#modal-close").click();
        assert((await page.locator("#main-content .item-card").count()) === before);
      });
    }
  },
  {
    id: "T2-F2-02",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "BASELINE-PASS",
    name: "Quiz assignment with 0 valid questions blocks submit with toast",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz rỗng");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /ít nhất 1 câu hỏi/i);
        assert(await page.locator("#modal-form-ass").isVisible(), "Modal should stay open when quiz has 0 questions");
      });
    }
  },
  {
    id: "T2-F2-03",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "M1-TARGET",
    name: "Essay assignment with empty prompt AND no attachment is rejected cleanly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const beforeCount = await page.locator("#main-content .item-card").count();
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-type").selectOption("essay");
        await page.locator("#new-ass-title").fill("Tự luận thiếu đề");
        await page.locator("#new-ass-prompt").fill("");
        await page.locator("#btn-save-ass").click();
        await page.waitForTimeout(150);

        assert(await page.locator("#modal-form-ass").isVisible(), "Essay with blank prompt and no file must NOT save silently");
        const toastTxt = await page.locator("#toast").innerText().catch(() => "");
        assertMatch(toastTxt, /đề bài|tệp|yêu cầu|nhập/i, `Expected validation toast requiring prompt or attachment, got "${toastTxt}"`);
        await page.locator("#modal-close").click();
        assert((await page.locator("#main-content .item-card").count()) === beforeCount, "No empty essay assignment should be created");
      });
    }
  },
  {
    id: "T2-F2-04",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "BASELINE-PASS",
    name: "Quick-import handles empty, garbage, and malformed JSON safely without pageerror",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#btn-toggle-quick-import").click();

        for (const badInput of ["", "xyz không có đáp án", "{bad json"]) {
          await page.locator("#quick-import-text").fill(badInput);
          await page.locator("#btn-parse-quick-import").click();
          await waitToast(page, /Không nhận diện được câu hỏi/i);
        }
        assert((await page.locator("#q-builder-list [data-q-block]").count()) === 1, "Initial blank question block should stay intact");
      });
    }
  },
  {
    id: "T2-F2-05",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "BASELINE-PASS",
    name: "Blank quiz options default safely and timeLimit 0 vs 45 renders properly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz tùy chọn trống 45p");
        await page.locator("#new-ass-limit").fill("45");
        await page.locator('[data-q-block="0"] .q-text').fill("Câu hỏi thiếu phương án?");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        const card = page.locator(".item-card", { hasText: "Quiz tùy chọn trống 45p" });
        assertIncludes(await card.innerText(), "45 phút", "Time limit 45 should show badge");
      });
    }
  },
  {
    id: "T2-F2-06",
    tier: 2,
    feature: "F2 Assignment Boundaries",
    tag: "M1-TARGET",
    name: "Unassigning all classes hides assignment from Student homework view",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        const bt02 = page.locator(".item-card", { hasText: "Luyện tập tương tác 2" });
        await bt02.locator("[data-assign-class]").click();
        const cbs = page.locator('input[name="assign-cls"]');
        for (let i = 0; i < (await cbs.count()); i++) {
          if (await cbs.nth(i).isChecked()) await cbs.nth(i).uncheck();
        }
        await page.locator('#modal-form-assign button[type="submit"]').click();
        await waitToast(page, /Đã cập nhật/i);
        assertIncludes(await bt02.innerText(), "Chưa giao cho lớp nào");

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        assert((await page.locator(".item-card", { hasText: "Luyện tập tương tác 2" }).count()) === 0, "Unassigned BT02 must not appear in Homework");
      });
    }
  },

  // ==========================================================================
  // FEATURE 3 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F3-01",
    tier: 2,
    feature: "F3 Announcement & Grading Boundaries",
    tag: "BASELINE-PASS",
    name: "Blank announcement title or content is blocked",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "my-classes");
        await page.locator('[data-class-tab="announcements"]').click();
        const before = await page.locator("#main-content .item-card").count();
        await page.locator("#t-ann-title").fill("");
        await page.locator("#t-ann-content").fill("Nội dung");
        await page.locator('#form-teacher-class-ann button[type="submit"]').click();
        assert((await page.locator("#main-content .item-card").count()) === before, "Blank title must not create announcement");
      });
    }
  },
  {
    id: "T2-F3-02",
    tier: 2,
    feature: "F3 Announcement & Grading Boundaries",
    tag: "BASELINE-PASS",
    name: "Out-of-range scores (-1, 10.5, blank) are rejected by grading modal",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-assignment").selectOption("BT01");
        await page.locator('[data-grade-student="HS01"]').click();

        for (const bad of ["-1", "10.5", ""]) {
          await page.locator("#grade-score").fill(bad);
          await page.locator("#grade-comment").fill("Test");
          await page.locator('#modal-form-grade button[type="submit"]').click();
          assert(await page.locator("#modal-form-grade").isVisible(), `Score "${bad}" must not submit`);
        }
        await page.locator("#modal-close").click();
      });
    }
  },
  {
    id: "T2-F3-03",
    tier: 2,
    feature: "F3 Announcement & Grading Boundaries",
    tag: "BASELINE-PASS",
    name: "Boundary scores 0 and 10 store and display accurately",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-assignment").selectOption("BT03");

        await page.locator('[data-grade-student="HS03"]').click();
        await page.locator("#grade-score").fill("0");
        await page.locator("#grade-comment").fill("Chưa nộp bài");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);
        assertIncludes(await page.locator("tr", { hasText: "Lê Hoàng Gia Bảo" }).innerText(), "0.0");

        await page.locator('[data-grade-student="HS04"]').click();
        await page.locator("#grade-score").fill("10");
        await page.locator("#grade-comment").fill("Xuất sắc");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);
        assertIncludes(await page.locator("tr", { hasText: "Phạm Thảo Nhi" }).innerText(), "10.0");
      });
    }
  },
  {
    id: "T2-F3-04",
    tier: 2,
    feature: "F3 Announcement & Grading Boundaries",
    tag: "BASELINE-PASS",
    name: "Unchecking #grade-sync-parent saves score without adding parent note",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-assignment").selectOption("BT03");
        await page.locator('[data-grade-student="HS01"]').click();
        await page.locator("#grade-score").fill("8.5");
        await page.locator("#grade-comment").fill("Không đồng bộ phụ huynh test");
        await page.locator("#grade-sync-parent").uncheck();
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        await switchRoleOpaque(page, "parent");
        await page.locator('#sidebar-nav [data-screen="teacher-notes"]').click();
        const parentTxt = await page.locator("#main-content").innerText();
        assert(!parentTxt.includes("Không đồng bộ phụ huynh test"), "Unchecked sync should not push comment to parent teacherNotes");
      });
    }
  },
  {
    id: "T2-F3-05",
    tier: 2,
    feature: "F3 Announcement & Grading Boundaries",
    tag: "BASELINE-PASS",
    name: "Teacher with 0 classes renders clean empty state in Kết quả & nhận xét",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await page.locator("#btn-quick-add-teacher").click();
        await page.locator("#quick-t-name").fill("Thầy Test Lý");
        await page.locator("#quick-t-subj").selectOption("Vật lý").catch(async () => {
          // Fallback if Vật lý isn't in seed subjects
          await page.locator("#quick-t-subj").selectOption("Tin học");
        });
        await page.locator('#modal-form-quick-teacher button[type="submit"]').click();
        await waitToast(page, /Đã thêm/i);

        await clickTeacherNav(page, "results");
        assert((await page.locator("#main-content .empty-state").count()) >= 1, "Zero-class teacher should show clean .empty-state");
        assert((await page.locator("#btn-go-my-classes").count()) === 1, "Zero-class teacher should show #btn-go-my-classes button");
      });
    }
  },

  // ==========================================================================
  // FEATURE 4 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F4-01",
    tier: 2,
    feature: "F4 Student Lesson Boundaries",
    tag: "BASELINE-PASS",
    name: "Non-matching lesson search shows clean empty state",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator("#stu-lesson-query").fill("zzzz_khong_co");
        await page.locator("#stu-lesson-query").press("Enter");
        assert((await page.locator("#main-content .empty-state").count()) === 1, "Should render .empty-state for non-matching query");
      });
    }
  },
  {
    id: "T2-F4-02",
    tier: 2,
    feature: "F4 Student Lesson Boundaries",
    tag: "BASELINE-PASS",
    name: "Lesson note escapes XSS payload safely while preserving raw characters",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL02"]').click();
        const payload = '<script>window.__xss=1</script> & "test"';
        await page.locator("#stu-lesson-note-input").fill(payload);
        await page.locator("#btn-save-lesson-note").click();
        await waitToast(page, /Đã lưu/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL02"]').click();
        const xssTriggered = await page.evaluate(() => Boolean(window.__xss));
        assert(!xssTriggered, "XSS payload must never execute");
        assert((await page.locator("#stu-lesson-note-input").inputValue()) === payload, "Raw escaped note should round-trip identically");
      });
    }
  },
  {
    id: "T2-F4-03",
    tier: 2,
    feature: "F4 Student Lesson Boundaries",
    tag: "BASELINE-PASS",
    name: "Clearing an existing student lesson note persists empty across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL01"]').click();
        await page.locator("#stu-lesson-note-input").fill("");
        await page.locator("#btn-save-lesson-note").click();
        await waitToast(page, /Đã lưu/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL01"]').click();
        assert((await page.locator("#stu-lesson-note-input").inputValue()) === "", "Cleared note should stay empty after reload");
      });
    }
  },
  {
    id: "T2-F4-04",
    tier: 2,
    feature: "F4 Student Lesson Boundaries",
    tag: "BASELINE-PASS",
    name: "Non-embeddable external URL renders safe link bar without broken iframe",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        await page.locator("#up-title").fill("Tài liệu liên kết ngoài");
        await page.locator("#up-url").fill("https://example.com/tai-lieu-toan-6");
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator(".item-card", { hasText: "Tài liệu liên kết ngoài" }).locator("[data-student-lesson]").click();
        assert((await page.locator('a[href="https://example.com/tai-lieu-toan-6"]').count()) === 1, "External link should render anchor");
        assert((await page.locator("#main-content iframe").count()) === 0, "Non-YouTube/Drive URL must not inject broken iframe");
      });
    }
  },
  {
    id: "T2-F4-05",
    tier: 2,
    feature: "F4 Student Lesson Boundaries",
    tag: "M2-TARGET",
    name: "Linked jump from HL01 to already-submitted BT01 opens review or offers review choice",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await page.locator('[data-student-lesson="HL01"]').click();
        await page.locator('[data-jump-assignment="BT01"]').click();

        const txt = await page.locator("#main-content").innerText();
        assert(
          txt.includes("KẾT QUẢ BÀI LÀM") || txt.includes("10.0 / 10") || /Xem lại/i.test(txt),
          "Jumping to already-submitted BT01 should preserve/open review mode instead of discarding submission into fresh empty quiz"
        );
      });
    }
  },

  // ==========================================================================
  // FEATURE 5 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F5-01",
    tier: 2,
    feature: "F5 Student Quiz Boundaries",
    tag: "BASELINE-PASS",
    name: "Submitting quiz with unanswered Q2 jumps to Q2 and prompts student",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await page.locator('input[name="quiz-q-0"][value="2"]').check();
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /câu 2/i);
        assertIncludes(await page.locator("#form-student-quiz").innerText(), "Câu 2:", "Should focus unanswered Câu 2");
      });
    }
  },
  {
    id: "T2-F5-02",
    tier: 2,
    feature: "F5 Student Quiz Boundaries",
    tag: "BASELINE-PASS",
    name: "Countdown timer expiry auto-submits quiz with partial score and enters review",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#new-ass-title").fill("Quiz hẹn giờ 1 phút");
        await page.locator("#new-ass-limit").fill("1");
        await page.locator("#new-ass-class", { hasText: "Toán 6A" }).count().catch(() => {});
        const cb6A = page.locator('input[name="new-ass-cls"][value="LOP_TOAN_6A"]');
        if (!(await cb6A.isChecked())) await cb6A.check();

        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("1+1?");
        await q0.locator(".q-opt-0").fill("2");
        await q0.locator(".q-opt-1").fill("3");
        await q0.locator(".q-opt-2").fill("4");
        await q0.locator(".q-opt-3").fill("5");
        await q0.locator(".q-correct").selectOption("0");
        await page.locator("#btn-add-q-row").click();
        const q1 = page.locator('[data-q-block="1"]');
        await q1.locator(".q-text").fill("2+2?");
        await q1.locator(".q-opt-0").fill("3");
        await q1.locator(".q-opt-1").fill("4");
        await q1.locator(".q-opt-2").fill("5");
        await q1.locator(".q-opt-3").fill("6");
        await q1.locator(".q-correct").selectOption("1");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        // Install Playwright clock to fast-forward 60s countdown deterministically
        await page.clock.install();
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Quiz hẹn giờ 1 phút" }).locator('[data-quiz-mode="take"]').click();
        await page.locator('input[name="quiz-q-0"][value="0"]').check();

        await page.clock.runFor(61000);
        await page.waitForTimeout(150);

        assertIncludes(await page.locator("#main-content").innerText(), "5.0 / 10", "Auto-submitted 1/2 right should score 5.0 / 10");
        assertIncludes(await page.locator("#main-content").innerText(), "1/2 câu đúng");
      });
    }
  },
  {
    id: "T2-F5-03",
    tier: 2,
    feature: "F5 Student Quiz Boundaries",
    tag: "M2-TARGET",
    name: "Teacher offline/manual score on quiz is preserved in Student review (not overwritten with 0.0)",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "results");
        await page.locator("#teacher-result-class").selectOption("LOP_TOAN_6A");
        await page.locator("#teacher-result-assignment").selectOption("BT02");
        await page.locator('[data-grade-student="HS02"]').click();
        await page.locator("#grade-score").fill("8");
        await page.locator("#grade-comment").fill("Làm bài giấy trên lớp");
        await page.locator('#modal-form-grade button[type="submit"]').click();
        await waitToast(page, /Đã lưu/i);

        await switchRoleOpaque(page, "student");
        await page.locator("#student-active-select").selectOption("HS02");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="review"]').click();

        const txt = await page.locator("#main-content").innerText();
        assertIncludes(txt, "8.0 / 10", "Quiz review must display teacher-graded score 8.0 / 10 instead of recomputing 0.0 / 10");
      });
    }
  },
  {
    id: "T2-F5-04",
    tier: 2,
    feature: "F5 Student Quiz Boundaries",
    tag: "M2-TARGET",
    name: "Radio selection in scrolled all-questions quiz preserves scrollY",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();

        await page.evaluate(() => window.scrollTo(0, 260));
        await page.waitForTimeout(50);
        const scrollBefore = await page.evaluate(() => window.scrollY);
        await page.locator('input[name="quiz-q-2"][value="1"]').check();
        await page.waitForTimeout(100);
        const scrollAfter = await page.evaluate(() => window.scrollY);
        assert(Math.abs(scrollAfter - scrollBefore) < 40, `Scroll jumped from ${scrollBefore} to ${scrollAfter} on radio click`);
      });
    }
  },
  {
    id: "T2-F5-05",
    tier: 2,
    feature: "F5 Student Quiz Boundaries",
    tag: "BASELINE-PASS",
    name: "Active Learning nudge triggers when viewing full solution before trying",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();

        await page.locator('[data-check-question="0"]').click();
        await waitToast(page, /chọn 1 đáp án/i);

        await page.locator('[data-toggle-full="q_0"]').click();
        assert((await page.locator(".nudge-box").count()) === 1, "Nudge box should appear when requesting full solution before trying");
        await page.locator('[data-confirm-full="q_0"]').click();
        assert((await page.locator(".quiz-explanation").count()) >= 1, "Confirming nudge should reveal full explanation");
      });
    }
  },

  // ==========================================================================
  // FEATURE 6 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F6-01",
    tier: 2,
    feature: "F6 Essay Boundaries",
    tag: "BASELINE-PASS",
    name: "Blank essay text and no attachment blocks submission",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Vui lòng nhập lời giải/i);
        assert(await page.locator("#form-student-essay").isVisible(), "Should remain on essay form");
      });
    }
  },
  {
    id: "T2-F6-02",
    tier: 2,
    feature: "F6 Essay Boundaries",
    tag: "M2-TARGET",
    name: "Text-only essay submission renders cleanly in read-only review without broken preview",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Chỉ nộp nội dung văn bản: ƯCLN(24, 18) = 6.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        assert((await page.locator("#form-student-essay").count()) === 0, "Should open read-only review");
        assertIncludes(await page.locator("#main-content").innerText(), "Chỉ nộp nội dung văn bản");
        assert((await page.locator("#main-content .file-preview-note:has-text('Không tìm thấy')").count()) === 0, "Should not show missing file error for text-only submission");
      });
    }
  },
  {
    id: "T2-F6-03",
    tier: 2,
    feature: "F6 Essay Boundaries",
    tag: "M2-TARGET",
    name: "File-only essay submission succeeds and mounts inline preview in review",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "chi_nop_tep.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Bài làm nộp bằng tệp đính kèm.", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await waitForPreviewReady(page.locator("#main-content"));
        assert((await page.locator("#main-content .file-preview-text").count()) > 0, "File-only essay review should mount inline preview");
        assertIncludes(await page.locator("#main-content .file-preview-text").innerText(), "Bài làm nộp bằng tệp đính kèm.");
      });
    }
  },
  {
    id: "T2-F6-04",
    tier: 2,
    feature: "F6 Essay Boundaries",
    tag: "M2-TARGET",
    name: "Ungraded essay review explicitly shows waiting banner (never 0.0 / 10) and submittedAt",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Bài chờ chấm điểm.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        const txt = await page.locator("#main-content").innerText();
        assertMatch(txt, /Chờ.*chấm/i, "Ungraded essay must display waiting banner");
        assert(!txt.includes("0.0 / 10"), "Ungraded essay must never show 0.0 / 10");
        assertMatch(txt, /\d{2}\/\d{2}\/\d{4}\s+\d{2}:\d{2}/, "Must display submittedAt timestamp");
      });
    }
  },
  {
    id: "T2-F6-05",
    tier: 2,
    feature: "F6 Essay Boundaries",
    tag: "M2-TARGET",
    name: "Essay answer escapes XSS payload and preserves multiline formatting across reload",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        const xssText = 'Dòng 1: <img src=x onerror="window.__xss=1">\nDòng 2: ƯCLN(24, 18) = 6';
        await page.locator("#student-essay-text").fill(xssText);
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();

        const xssFired = await page.evaluate(() => Boolean(window.__xss));
        assert(!xssFired, "XSS in essay answer must not execute");
        const txt = await page.locator("#main-content").innerText();
        assertIncludes(txt, "Dòng 1:", "Line 1 preserved");
        assertIncludes(txt, "Dòng 2: ƯCLN(24, 18) = 6", "Line 2 preserved");
      });
    }
  },

  // ==========================================================================
  // FEATURE 7 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F7-01",
    tier: 2,
    feature: "F7 Review Entry Boundaries",
    tag: "M2-TARGET",
    name: "Student with 0 submissions sees clean empty state in Xem lại bài đã làm",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await page.locator("#student-active-select").selectOption("HS04");
        await clickStudentNav(page, "review");
        const txt = await page.locator("#main-content").innerText();
        assertMatch(txt, /Chưa có bài/i, "Student with 0 submissions should show clean empty message");
      });
    }
  },
  {
    id: "T2-F7-02",
    tier: 2,
    feature: "F7 Review Entry Boundaries",
    tag: "M2-TARGET",
    name: "Review list displays mixed graded quiz, ungraded essay, and extra practice badges",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        const cbs = page.locator('input[name="new-ass-cls"]');
        for (let i = 0; i < (await cbs.count()); i++) {
          if (await cbs.nth(i).isChecked()) await cbs.nth(i).uncheck();
        }
        await page.locator("#new-ass-title").fill("Tự luyện hỗn hợp");
        const q0 = page.locator('[data-q-block="0"]');
        await q0.locator(".q-text").fill("3*3=?");
        await q0.locator(".q-opt-0").fill("9");
        await q0.locator(".q-opt-1").fill("6");
        await q0.locator(".q-opt-2").fill("3");
        await q0.locator(".q-opt-3").fill("12");
        await page.locator("#btn-save-ass").click();
        await waitToast(page, /Đã thêm/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Nộp bài tự luận.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        const navTxt = await page.locator("#sidebar-nav").innerText();
        if (/Luyện tập/i.test(navTxt)) await clickStudentNav(page, "practice");
        else await clickStudentNav(page, "homework");
        await page.locator(".item-card", { hasText: "Tự luyện hỗn hợp" }).locator("[data-start-quiz]").first().click();
        await page.locator('input[name="quiz-q-0"][value="0"]').check();
        await page.locator('#form-student-quiz button[type="submit"]').click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        const revTxt = await page.locator("#main-content").innerText();
        assertIncludes(revTxt, "Luyện tập tương tác 1");
        assertIncludes(revTxt, "Tìm ƯCLN");
        assertIncludes(revTxt, "Tự luyện hỗn hợp");
        assertMatch(revTxt, /Chờ.*chấm/i);
        assertIncludes(revTxt, "10.0");
      });
    }
  },
  {
    id: "T2-F7-03",
    tier: 2,
    feature: "F7 Review Entry Boundaries",
    tag: "M2-TARGET",
    name: "Switching active student on Xem lại bài đã làm isolates submissions cleanly",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        assertIncludes(await page.locator("#main-content").innerText(), "Luyện tập tương tác 1", "HS01 should see SUB01");

        await page.locator("#student-active-select").selectOption("HS05");
        const hs05Txt = await page.locator("#main-content").innerText();
        assert(!hs05Txt.includes("10.0"), "HS05 must not see HS01's 10.0 submission");
      });
    }
  },
  {
    id: "T2-F7-04",
    tier: 2,
    feature: "F7 Review Entry Boundaries",
    tag: "M2-TARGET",
    name: "Opening submitted essay from review history enters read-only mode with separate Làm lại",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Bài làm từ history check.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        assert((await page.locator("#form-student-essay").count()) === 0, "Must open read-only review, not edit form");
        assert((await page.locator("#main-content button").filter({ hasText: /Làm lại|Chỉnh sửa/i }).count()) >= 1, "Must offer separate Làm lại button");
      });
    }
  },
  {
    id: "T2-F7-05",
    tier: 2,
    feature: "F7 Review Entry Boundaries",
    tag: "M2-TARGET",
    name: "Submission review tolerates missing/orphaned fileId without crashing",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await page.locator("#student-essay-text").fill("Bài làm có tệp sẽ bị mất.");
        await page.locator("#stu-essay-file").setInputFiles({
          name: "bi_xoa.txt",
          mimeType: "text/plain",
          buffer: Buffer.from("Nội dung cũ", "utf8")
        });
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        // Simulate missing file record in localStorage inlineFiles & IndexedDB
        await page.evaluate(async () => {
          const raw = localStorage.getItem("CLP_TRUNGNAM_DATA_V2");
          if (raw) {
            const d = JSON.parse(raw);
            d.inlineFiles = {};
            localStorage.setItem("CLP_TRUNGNAM_DATA_V2", JSON.stringify(d));
          }
          await new Promise((res) => {
            const req = indexedDB.deleteDatabase("CLP_FILES_DB_V1");
            req.onsuccess = req.onerror = req.onblocked = () => res();
          });
        });

        await reloadAndWait(page);
        await clickStudentNav(page, "review");
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await page.waitForTimeout(250);
        assertIncludes(await page.locator("#main-content").innerText(), "Bài làm có tệp sẽ bị mất.", "Essay text review should still render gracefully when file record is missing");
      });
    }
  },

  // ==========================================================================
  // FEATURE 8 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F8-01",
    tier: 2,
    feature: "F8 Student UI Boundaries",
    tag: "M3-TARGET",
    name: "Compact role switcher transitions across all 4 roles (student -> admin -> parent -> teacher -> student)",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        for (const r of ["admin", "parent", "teacher", "student"]) {
          await switchRoleOpaque(page, r);
          const curNav = await page.locator("#sidebar-nav").innerText();
          if (r === "admin") assertMatch(curNav, /Tổng quan/i);
          if (r === "parent") assertMatch(curNav, /Tổng quan của con/i);
          if (r === "teacher") assertMatch(curNav, /Học liệu/i);
          if (r === "student") assertMatch(curNav, /Bài học/i);
        }
      });
    }
  },
  {
    id: "T2-F8-02",
    tier: 2,
    feature: "F8 Student UI Boundaries",
    tag: "M3-TARGET",
    name: "Persisted UI state role=student boots directly into clutter-free Student mode",
    async run(browser, baseUrl) {
      await runBrowserTest(
        browser,
        baseUrl,
        {
          preInitScript: () => {
            if (!localStorage.getItem("CLP_TRUNGNAM_UI_V2")) {
              localStorage.setItem("CLP_TRUNGNAM_UI_V2", JSON.stringify({ role: "student", screen: "lessons" }));
            }
          }
        },
        async (page) => {
          assert(!(await page.locator(".demo-banner").isVisible().catch(() => false)), ".demo-banner should be hidden on direct student boot");
          assert(!(await page.locator("#btn-open-backup").isVisible().catch(() => false)), "#btn-open-backup should be hidden on direct student boot");
          assert((await page.locator(".role-switcher .role-btn:visible").count()) < 4, "Full role switcher should be collapsed on student boot");
        }
      );
    }
  },
  {
    id: "T2-F8-03",
    tier: 2,
    feature: "F8 Student UI Boundaries",
    tag: "M3-TARGET",
    name: "Secondary stats, attendance, and score bar-chart stay hidden/collapsed in Student mode",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "review");
        const visibleBarCharts = await page.locator("#main-content .bar-chart:visible").count();
        const visibleKpiCards = await page.locator("#main-content .stats-grid:visible .stat-card").count();
        assert(visibleBarCharts === 0, "Bar chart must be hidden/collapsed in clean Student UI");
        assert(visibleKpiCards <= 1, `Multi-KPI grid clutter should be hidden/collapsed (found ${visibleKpiCards} visible stat cards)`);
      });
    }
  },
  {
    id: "T2-F8-04",
    tier: 2,
    feature: "F8 Student UI Boundaries",
    tag: "M3-TARGET",
    name: "140-char unspaced title wraps cleanly in Student 375x812 view without overflow",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "materials");
        await page.locator("#btn-upload-material").click();
        await page.locator("#up-class").selectOption("LOP_TOAN_6A");
        await page.locator("#up-lesson").fill("Chương 1");
        const longTitle = "BaiHocSieuDaiKhongKhoangTrang_" + "X".repeat(110);
        await page.locator("#up-title").fill(longTitle);
        await page.locator("#btn-save-material").click();
        await waitToast(page, /Đã tải lên/i);

        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        assertIncludes(await page.locator("#main-content").innerText(), "BaiHocSieuDai");
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T2-F8-05",
    tier: 2,
    feature: "F8 Student UI Boundaries",
    tag: "M3-TARGET",
    name: "Mobile nav in Student mode has focused items fitting cleanly in 375px",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        const mobileNav = page.locator("#mobile-nav");
        assert(await mobileNav.isVisible(), "#mobile-nav must be visible at 375x812");
        const navTxt = await mobileNav.innerText();
        assertMatch(navTxt, /Bài học/i);
        assertMatch(navTxt, /Bài tập/i);
        assertMatch(navTxt, /Xem lại/i);
        await assertNoOverflowOrOverlap(page);
      });
    }
  },

  // ==========================================================================
  // FEATURE 9 BOUNDARIES (5 tests)
  // ==========================================================================
  {
    id: "T2-F9-01",
    tier: 2,
    feature: "F9 Responsive Boundaries",
    tag: "M3-TARGET",
    name: "Zero horizontal overflow at 375x812 across every Student route including Essay Review",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await assertNoOverflowOrOverlap(page);
        await page.locator('[data-student-lesson="HL01"]').click();
        await assertNoOverflowOrOverlap(page);

        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);
        await page.locator('[data-start-quiz="BT03"][data-quiz-mode="essay"]').click();
        await assertNoOverflowOrOverlap(page);
        await page.locator("#student-essay-text").fill("Bài giải đáp án 375px.");
        await page.locator("#btn-submit-essay").click();
        await waitToast(page, /Đã nộp/i);

        await clickStudentNav(page, "review");
        await assertNoOverflowOrOverlap(page);
        await page.locator("tr, .item-card", { hasText: "Tìm ƯCLN" }).first().locator("button, a").filter({ hasText: /Xem lại/i }).first().click();
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T2-F9-02",
    tier: 2,
    feature: "F9 Responsive Boundaries",
    tag: "M3-TARGET",
    name: "Desktop 1280x720 clean with sidebar expanded and collapsed",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 1280, height: 720 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        await assertNoOverflowOrOverlap(page);

        await page.locator("#btn-toggle-sidebar").click();
        await page.waitForTimeout(100);
        await assertNoOverflowOrOverlap(page);

        await clickStudentNav(page, "homework");
        await assertNoOverflowOrOverlap(page);
        await clickStudentNav(page, "review");
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T2-F9-03",
    tier: 2,
    feature: "F9 Responsive Boundaries",
    tag: "M3-TARGET",
    name: "Fixed mobile-nav does not occlude bottom action buttons at 375x812",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "homework");
        await page.locator('[data-start-quiz="BT02"][data-quiz-mode="take"]').click();
        await page.locator('[data-quiz-layout="all"]').click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: true });
      });
    }
  },
  {
    id: "T2-F9-04",
    tier: 2,
    feature: "F9 Responsive Boundaries",
    tag: "M3-TARGET",
    name: "Select dropdowns do not carry overflowing min-width on 375x812",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "student");
        await clickStudentNav(page, "lessons");
        const stuSelectWidth = await page.evaluate(() => {
          const sel = document.getElementById("student-active-select");
          return sel ? sel.getBoundingClientRect().width : 0;
        });
        assert(stuSelectWidth <= 350, `Student select width (${stuSelectWidth}px) should fit inside 375px viewport`);
        await assertNoOverflowOrOverlap(page);
      });
    }
  },
  {
    id: "T2-F9-05",
    tier: 2,
    feature: "F9 Responsive Boundaries",
    tag: "M3-TARGET",
    name: "Teacher Assignment (with Quick-Import) and Grading modals fit cleanly at 375x812",
    async run(browser, baseUrl) {
      await runBrowserTest(browser, baseUrl, { viewport: { width: 375, height: 812 } }, async (page) => {
        await switchRoleOpaque(page, "teacher");
        await clickTeacherNav(page, "assignments");
        await page.locator("#btn-add-assignment").click();
        await page.locator("#btn-toggle-quick-import").click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: false });
        await page.locator("#modal-close").click();

        await clickTeacherNav(page, "results");
        await page.locator('[data-grade-student="HS01"]').click();
        await assertNoOverflowOrOverlap(page, { checkBottomOcclusion: false });
      });
    }
  },

  // ==========================================================================
  // FEATURE 10 BOUNDARIES: Theory .md Integrity (5 tests)
  // ==========================================================================
  {
    id: "T2-F10-01",
    tier: 2,
    feature: "F10 Theory .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md has clean UTF-8 encoding and no replacement chars",
    async run() {
      const { raw, text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      assert(!text.includes("\uFFFD"), "Found U+FFFD replacement char");
      assert(raw.toString("utf8").length > 0, "File must be non-empty UTF-8");
    }
  },
  {
    id: "T2-F10-02",
    tier: 2,
    feature: "F10 Theory .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md has balanced LaTeX $ and $$ delimiters",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const issues = checkLatexDelimiters(text);
      assert(issues.length === 0, `Theory .md LaTeX delimiter issues:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T2-F10-03",
    tier: 2,
    feature: "F10 Theory .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md contains zero placeholders or empty headings",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const issues = scanMdPlaceholders(text);
      assert(issues.length === 0, `Theory .md placeholder/empty-section issues:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T2-F10-04",
    tier: 2,
    feature: "F10 Theory .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md tables have consistent column counts across all rows",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      const { tables, issues } = checkMarkdownTables(text);
      assert(tables.length >= 2, `Expected >= 2 summary tables, found ${tables.length}`);
      assert(issues.length === 0, `Theory .md table formatting errors:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T2-F10-05",
    tier: 2,
    feature: "F10 Theory .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_LyThuyet.md aligns with KNTT notation (N, N*, Z, semicolon sets)",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_LyThuyet.md");
      assertMatch(text, /\\mathbb\{N\}|\bN\s*=\s*\{0;\s*1/, "Missing N set notation");
      assertMatch(text, /\\mathbb\{N\}\^\*|\bN\*\s*=\s*\{1/, "Missing N* set notation");
      assertMatch(text, /\\mathbb\{Z\}|\bZ\s*=\s*\{/, "Missing Z integer set notation");
    }
  },

  // ==========================================================================
  // FEATURE 11 BOUNDARIES: Mocktest .md Integrity (5 tests)
  // ==========================================================================
  {
    id: "T2-F11-01",
    tier: 2,
    feature: "F11 Mocktest .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_DeThiThu_Mocktest.md has clean UTF-8 and zero placeholders",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const issues = scanMdPlaceholders(text);
      assert(issues.length === 0, `Mocktest .md placeholder/empty-section issues:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T2-F11-02",
    tier: 2,
    feature: "F11 Mocktest .md Boundaries",
    tag: "M4-TARGET",
    name: "Toan6_HK1_DeThiThu_Mocktest.md has balanced LaTeX $ and $$ delimiters",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const issues = checkLatexDelimiters(text);
      assert(issues.length === 0, `Mocktest .md LaTeX delimiter issues:\n${issues.join("\n")}`);
    }
  },
  {
    id: "T2-F11-03",
    tier: 2,
    feature: "F11 Mocktest .md Boundaries",
    tag: "M4-TARGET",
    name: "Mocktest .md satisfies GDPT 2018 4-part point breakdown (3,0 + 2,0 + 2,0 + 3,0 = 10,0)",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      assertMatch(text, /Phần\s*(I|1)\b[\s\S]{0,120}3[.,]0\s*điểm/i, "Part I should declare 3,0 điểm");
      assertMatch(text, /Phần\s*(II|2)\b[\s\S]{0,120}2[.,]0\s*điểm/i, "Part II should declare 2,0 điểm");
      assertMatch(text, /Phần\s*(III|3)\b[\s\S]{0,120}2[.,]0\s*điểm/i, "Part III should declare 2,0 điểm");
      assertMatch(text, /Phần\s*(IV|4)\b[\s\S]{0,120}3[.,]0\s*điểm/i, "Part IV should declare 3,0 điểm");
      assertMatch(text, /0[.,]1.*0[.,]25.*0[.,]5.*1[.,]0/, "Part II scoring rule (0,1 / 0,25 / 0,5 / 1,0) should be documented");
    }
  },
  {
    id: "T2-F11-04",
    tier: 2,
    feature: "F11 Mocktest .md Boundaries",
    tag: "M4-TARGET",
    name: "Mocktest .md Answer Key & Solutions cover every question in the exam",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const splitParts = text.split(/^##+.*(Đáp án|Hướng dẫn giải)/im);
      assert(splitParts.length >= 3, "Mocktest must have separate exam body and Answer/Solution section");
      const solSection = splitParts.slice(1).join("\n");
      for (let q = 1; q <= 18; q++) {
        assertMatch(solSection, new RegExp(`\\b(?:Câu|Bài)\\s*${q}\\b`, "i"), `Solution/Answer section missing Câu/Bài ${q}`);
      }
      assertMatch(solSection, /(Bài|Câu)\s*1\b/i, "Solution missing Essay 1");
      assertMatch(solSection, /(Bài|Câu)\s*2\b/i, "Solution missing Essay 2");
      assertMatch(solSection, /(Bài|Câu)\s*3\b/i, "Solution missing Essay 3");
    }
  },
  {
    id: "T2-F11-05",
    tier: 2,
    feature: "F11 Mocktest .md Boundaries",
    tag: "M4-TARGET",
    name: "Mocktest .md Exam Matrix, Answer Key, and Rubric tables are structurally valid",
    async run() {
      const { text } = readMdFileChecked("Toan6_HK1_DeThiThu_Mocktest.md");
      const { tables, issues } = checkMarkdownTables(text);
      assert(tables.length >= 2, `Expected >= 2 tables (Matrix + Answer Key/Rubric), found ${tables.length}`);
      assert(issues.length === 0, `Mocktest .md table issues:\n${issues.join("\n")}`);
    }
  }
];
