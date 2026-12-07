/* ============================================================================
   MÀN HÌNH VAI TRÒ: GIÁO VIÊN
   - Học liệu, Bài tập, Kết quả & nhận xét: xem js/views/teacher-learning.js
   - Lớp dạy & Học sinh (tạo lớp, thêm HS, điểm danh, dặn dò lớp)
   - Chấm công của tôi (chấm/hủy công, lịch tuần/tháng)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

(function () {
  window.CLP_VIEWS.teacher = {
    render: function (screen, CLP) {
      var learning = window.CLP_TEACHER_LEARNING;
      switch (screen) {
        case "my-classes":
          return this.renderMyClasses(CLP);
        case "my-attendance":
          return this.renderMyAttendance(CLP);
        case "assignments":
        case "results":
        case "materials":
          return learning.render(screen, CLP);
        default:
          return learning.render("materials", CLP);
      }
    },


    /* --------------------------------------------------------------------------
       4. LỚP DẠY & HỌC SINH (TẠO LỚP, QUẢN LÝ HS, ĐIỂM DANH, DẶN DÒ LỚP)
       -------------------------------------------------------------------------- */
    renderMyClasses: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var myClasses = CLP.getTeacherClasses(teacher);
      var selectedId = CLP.state.teacherClassSelectedId;
      if (!myClasses.some(function (c) { return c.id === selectedId; })) {
        selectedId = myClasses.length ? myClasses[0].id : null;
        CLP.state.teacherClassSelectedId = selectedId;
      }

      var selectorHtml = myClasses.map(function (c) {
        var count = CLP.data.students.filter(function (s) { return s.classId === c.id; }).length;
        var activeCls = c.id === selectedId ? " btn-primary" : " btn-outline";
        return "<button type='button' class='btn btn-sm" + activeCls + "' data-select-my-class='" + CLP.esc(c.id) + "'>" +
          CLP.esc(c.name) + " (" + count + " HS)</button>";
      }).join("");

      var detailHtml = "";
      var activeClass = myClasses.find(function (c) { return c.id === selectedId; });

      if (!activeClass) {
        detailHtml =
          "<section class='card'><div class='empty-state'>" +
            "Giáo viên <strong>" + CLP.esc(teacher.name) + "</strong> chưa có lớp nào. Bấm <strong>+ Tạo lớp dạy mới</strong> để bắt đầu." +
          "</div></section>";
      } else {
        var tab = CLP.state.teacherClassTab || "students";
        var students = CLP.data.students.filter(function (s) { return s.classId === activeClass.id; });
        var attLogs = (CLP.data.studentAttendance || []).filter(function (r) { return r.classId === activeClass.id; });
        var classAnnouncements = CLP.data.announcements.filter(function (a) { return a.classId === activeClass.id; });

        var tabHeader =
          "<div class='card-header'>" +
            "<div>" +
              "<h3 class='card-title'>Lớp " + CLP.esc(activeClass.name) + " • Môn " + CLP.esc(activeClass.subject) + "</h3>" +
              "<p style='font-size:13px; color:var(--color-text-light); margin-top:2px;'>" +
                CLP.esc(activeClass.schedule) + " • " + CLP.esc(activeClass.room) + " • " + activeClass.hoursPerSession + " giờ/buổi • Sĩ số: " + students.length + " HS" +
              "</p>" +
            "</div>" +
            "<div class='segmented-tabs'>" +
              "<button type='button' class='segmented-btn" + (tab === "students" ? " active" : "") + "' data-class-tab='students'>Học sinh (" + students.length + ")</button>" +
              "<button type='button' class='segmented-btn" + (tab === "attendance" ? " active" : "") + "' data-class-tab='attendance'>Điểm danh (" + attLogs.length + ")</button>" +
              "<button type='button' class='segmented-btn" + (tab === "announcements" ? " active" : "") + "' data-class-tab='announcements'>Thông báo lớp (" + classAnnouncements.length + ")</button>" +
            "</div>" +
          "</div>";

        var tabBody = "";
        if (tab === "students") {
          var studentRows = students.map(function (st) {
            var stats = CLP.getStudentLiveStats(st);
            var presentCount = 0;
            attLogs.forEach(function (log) {
              if (log.records && (log.records[st.id] === "present" || log.records[st.id] === "late")) presentCount++;
            });
            var attSummary = attLogs.length ? (presentCount + "/" + attLogs.length + " buổi") : "Chưa có";

            return (
              "<tr>" +
                "<td>" + CLP.esc(st.id) + "</td>" +
                "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
                "<td>" + CLP.esc(st.school || "") + "</td>" +
                "<td>" + CLP.esc(st.phone || "") + "</td>" +
                "<td>" + stats.completion + "%</td>" +
                "<td><strong>" + stats.avgScore + "</strong></td>" +
                "<td>" + attSummary + "</td>" +
                "<td style='white-space:nowrap;'>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-write-note='" + CLP.esc(st.id) + "'>Nhận xét</button> " +
                  "<button type='button' class='btn btn-danger-outline btn-sm' data-remove-student='" + CLP.esc(st.id) + "'>Xóa</button>" +
                "</td>" +
              "</tr>"
            );
          }).join("");

          tabBody =
            "<div class='toolbar' style='justify-content:space-between; margin-bottom:14px;'>" +
              "<span style='font-size:13.5px; color:var(--color-text-muted);'>Quản lý danh sách học sinh, theo dõi điểm trung bình và gửi nhận xét cho Phụ huynh & Học sinh.</span>" +
              "<button type='button' class='btn btn-primary btn-sm' id='btn-add-class-students'>+ Thêm học sinh vào lớp</button>" +
            "</div>" +
            "<div class='table-wrap'>" +
              "<table class='data-table'>" +
                "<thead><tr><th>Mã</th><th>Họ và tên</th><th>Trường</th><th>SĐT</th><th>Hoàn thành</th><th>Điểm TB</th><th>Chuyên cần</th><th>Thao tác</th></tr></thead>" +
                "<tbody>" + (studentRows || "<tr><td colspan='8'>Chưa có học sinh trong lớp này.</td></tr>") + "</tbody>" +
              "</table>" +
            "</div>";
        } else if (tab === "attendance") {
          var attDate = CLP.state.teacherAttendanceDate || CLP.getTodayInfo().iso;
          var existingLog = attLogs.find(function (l) { return l.dateIso === attDate; });
          var recMap = existingLog ? existingLog.records : {};

          var attRows = students.map(function (st) {
            var curStatus = recMap[st.id] || "present";
            return (
              "<tr data-att-student='" + CLP.esc(st.id) + "'>" +
                "<td>" + CLP.esc(st.id) + "</td>" +
                "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
                "<td>" +
                  "<div class='attendance-status-group'>" +
                    "<button type='button' class='att-pill" + (curStatus === "present" ? " active-present" : "") + "' data-att-val='present'>Có mặt</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "late" ? " active-late" : "") + "' data-att-val='late'>Đi muộn</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "absent" ? " active-absent" : "") + "' data-att-val='absent'>Vắng</button>" +
                    "<button type='button' class='att-pill" + (curStatus === "excused" ? " active-excused" : "") + "' data-att-val='excused'>Có phép</button>" +
                  "</div>" +
                "</td>" +
              "</tr>"
            );
          }).join("");

          var historyBadges = attLogs.slice().sort(function (a, b) {
            return b.dateIso.localeCompare(a.dateIso);
          }).slice(0, 8).map(function (log) {
            var pCount = Object.keys(log.records || {}).filter(function (k) {
              return log.records[k] === "present" || log.records[k] === "late";
            }).length;
            return "<button type='button' class='btn btn-outline btn-sm' data-load-att-date='" + CLP.esc(log.dateIso) + "'>" +
              CLP.esc(CLP.isoToDisplay(log.dateIso)) + " (" + pCount + "/" + students.length + ")</button>";
          }).join("");

          tabBody =
            "<div class='toolbar' style='margin-bottom:14px;'>" +
              "<div class='form-group'>" +
                "<label class='form-label' for='cls-att-date'>Ngày điểm danh</label>" +
                "<input class='form-control' type='date' id='cls-att-date' value='" + CLP.esc(attDate) + "' />" +
              "</div>" +
              "<div class='form-group' style='flex:1; min-width:200px;'>" +
                "<label class='form-label' for='cls-att-note'>Ghi chú buổi học</label>" +
                "<input class='form-control' type='text' id='cls-att-note' value='" + CLP.esc(existingLog ? existingLog.note : "") + "' placeholder='VD: Ôn tập chương 2, kiểm tra 15 phút...' />" +
              "</div>" +
              "<button type='button' class='btn btn-outline' id='btn-mark-all-present'>Tất cả Có mặt</button>" +
              "<button type='button' class='btn btn-primary' id='btn-save-class-attendance'>Lưu điểm danh</button>" +
            "</div>" +
            "<div class='table-wrap' style='margin-bottom:16px;'>" +
              "<table class='data-table'>" +
                "<thead><tr><th>Mã HS</th><th>Học sinh</th><th>Trạng thái điểm danh</th></tr></thead>" +
                "<tbody>" + (attRows || "<tr><td colspan='3'>Chưa có học sinh để điểm danh.</td></tr>") + "</tbody>" +
              "</table>" +
            "</div>" +
            (historyBadges ? "<div><div class='form-label' style='margin-bottom:8px;'>Các buổi đã điểm danh (bấm để xem/sửa):</div><div class='toolbar'>" + historyBadges + "</div></div>" : "");
        } else {
          var annListHtml = classAnnouncements.map(function (a) {
            return (
              "<div class='item-card'>" +
                "<div class='item-card-main'>" +
                  "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
                  "<div class='item-card-meta'>" +
                    "<span class='badge badge-primary'>" + CLP.esc(a.category) + "</span>" +
                    "<span>" + CLP.esc(a.sender) + "</span>" +
                    "<span>•</span>" +
                    "<span>" + CLP.esc(a.createdAt) + "</span>" +
                  "</div>" +
                  "<p class='item-card-desc'>" + CLP.esc(a.content) + "</p>" +
                "</div>" +
                "<div class='item-card-actions'>" +
                  "<button type='button' class='btn btn-danger-outline btn-sm' data-delete-class-ann='" + CLP.esc(a.id) + "'>Xóa</button>" +
                "</div>" +
              "</div>"
            );
          }).join("");

          tabBody =
            "<div class='grid-2'>" +
              "<div>" +
                "<h4 style='font-size:14.5px; margin-bottom:10px;'>Gửi thông báo / dặn dò cho lớp " + CLP.esc(activeClass.name) + "</h4>" +
                "<form id='form-teacher-class-ann'>" +
                  "<div class='form-group' style='margin-bottom:10px;'>" +
                    "<label class='form-label'>Phân loại</label>" +
                    "<select class='form-control' id='t-ann-cat'>" +
                      "<option value='Dặn dò bài tập'>Dặn dò bài tập</option>" +
                      "<option value='Lịch học'>Thông báo lịch học / đổi phòng</option>" +
                      "<option value='Thông báo chung'>Thông báo chung</option>" +
                    "</select>" +
                  "</div>" +
                  "<div class='form-group' style='margin-bottom:10px;'>" +
                    "<label class='form-label'>Tiêu đề</label>" +
                    "<input class='form-control' type='text' id='t-ann-title' placeholder='VD: Nhắc ôn tập trước buổi kiểm tra' required />" +
                  "</div>" +
                  "<div class='form-group'>" +
                    "<label class='form-label'>Nội dung dặn dò</label>" +
                    "<textarea class='form-control' id='t-ann-content' placeholder='Học sinh sẽ thấy thông báo này ngay ở màn hình Bài học / Bài tập...' required></textarea>" +
                  "</div>" +
                  "<div class='form-actions'>" +
                    "<button type='submit' class='btn btn-primary btn-sm'>Gửi tới lớp</button>" +
                  "</div>" +
                "</form>" +
              "</div>" +
              "<div>" +
                "<h4 style='font-size:14.5px; margin-bottom:10px;'>Thông báo đã gửi (" + classAnnouncements.length + ")</h4>" +
                "<div class='item-list'>" + (annListHtml || "<div class='empty-state'>Chưa có thông báo nào cho lớp này.</div>") + "</div>" +
              "</div>" +
            "</div>";
        }

        detailHtml =
          "<section class='card'>" +
            tabHeader +
            tabBody +
          "</section>";
      }

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Lớp dạy & Học sinh của tôi</h2>" +
            "<p class='page-desc'>Quản lý danh sách lớp, thêm học sinh, điểm danh buổi học, viết nhận xét và gửi thông báo tới học sinh.</p>" +
          "</div>" +
          "<button type='button' class='btn btn-primary' id='btn-create-teacher-class'>+ Tạo lớp dạy mới</button>" +
        "</div>" +
        (myClasses.length ? "<div class='toolbar'>" + selectorHtml + "</div>" : "") +
        detailHtml
      );
    },

    /* --------------------------------------------------------------------------
       5. CHẤM CÔNG THEO THỜI GIAN THẬT & LỊCH TUẦN / THÁNG
       -------------------------------------------------------------------------- */
    renderMyAttendance: function (CLP) {
      var teacher = CLP.getActiveTeacher();
      var today = CLP.getTodayInfo();
      var todayEvents = CLP.getTeacherEventsForDate(teacher.id, today.dateObj);
      var todayTeaching = todayEvents.filter(function (e) { return e.kind === "teaching"; });
      var todayTraining = todayEvents.filter(function (e) { return e.kind === "training"; });

      var notifySummary = todayTeaching.length > 0
        ? "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn có " + todayTeaching.length + " lớp cần dạy" +
          (todayTraining.length ? " và " + todayTraining.length + " lịch tập huấn." : ".")
        : "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn không có lớp giảng dạy nào.";

      var todayHtml = todayTeaching.length
        ? todayTeaching.map(function (ev) {
            var checkinKey = today.iso + "_" + teacher.id + "_" + ev.id;
            var legacyKey = today.iso + "_" + ev.id;
            var checkedTime = CLP.data.attendance.todayCheckins[checkinKey] || (teacher.id === "GV01" ? CLP.data.attendance.todayCheckins[legacyKey] : null);
            var statusBlock = checkedTime
              ? "<span class='badge badge-success'>Đã chấm công lúc " + CLP.esc(checkedTime) + "</span>" +
                "<button type='button' class='btn btn-outline btn-sm' data-undo-checkin-ev='" + CLP.esc(ev.id) + "'>Hủy</button>"
              : "<button type='button' class='btn btn-primary btn-sm' data-checkin-ev='" + CLP.esc(ev.id) + "'>Chấm công</button>";

            return (
              "<div class='item-card'>" +
                "<div class='item-card-main'>" +
                  "<div class='item-card-title'>" + CLP.esc(ev.title) + " • " + CLP.esc(ev.timeSlot) + "</div>" +
                  "<div class='item-card-meta'>" +
                    "<span class='badge badge-primary'>" + ev.hours + " giờ</span>" +
                    "<span>" + CLP.esc(ev.room) + "</span>" +
                    "<span>•</span>" +
                    "<span>Ngày " + CLP.esc(today.display) + "</span>" +
                  "</div>" +
                  "<p class='item-card-desc'>Nội dung dự kiến: " + CLP.esc(ev.lessonTitle) + "</p>" +
                "</div>" +
                "<div class='item-card-actions'>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-goto-att-class='" + CLP.esc(ev.classId) + "'>Điểm danh HS</button>" +
                  statusBlock +
                "</div>" +
              "</div>"
            );
          }).join("")
        : "<div class='empty-state'>Không có buổi dạy nào trong ngày hôm nay. Bạn có thể bấm '+ Thêm lịch dạy' bên dưới để thêm buổi dạy bù.</div>";

      var calMode = CLP.state.teacherCalendarMode || "week";
      var calOffset = CLP.state.teacherCalendarOffset || 0;
      var calDates = [];
      var calRangeLabel = "";

      if (calMode === "week") {
        calDates = CLP.getWeekDates(calOffset);
        calRangeLabel = "Tuần: " + CLP.dateToDisplay(calDates[0]) + " – " + CLP.dateToDisplay(calDates[6]);
      } else {
        var mInfo = CLP.getMonthDatesInfo(calOffset);
        calDates = mInfo.dates;
        calRangeLabel = mInfo.label;
      }

      var scheduleRowsHtml = "";
      calDates.forEach(function (dObj) {
        var dIso = CLP.dateToIso(dObj);
        var events = CLP.getTeacherEventsForDate(teacher.id, dObj);
        if (calMode === "month" && events.length === 0 && dIso !== today.iso) return;

        var isToday = dIso === today.iso;
        var eventsHtml = events.length
          ? events.map(function (ev) {
              if (ev.kind === "training") {
                return (
                  "<div class='schedule-event-item is-training'>" +
                    "<div>" +
                      "<span class='badge badge-warning' style='margin-right:6px;'>Tập huấn (Quản lý)</span>" +
                      "<strong>" + CLP.esc(ev.title) + "</strong> • " + CLP.esc(ev.timeSlot) +
                      "<div style='font-size:12.5px; color:var(--color-text-muted); margin-top:2px;'>Địa điểm: " + CLP.esc(ev.location) + " • Người gửi: " + CLP.esc(ev.sender) + "</div>" +
                    "</div>" +
                  "</div>"
                );
              }
              return (
                "<div class='schedule-event-item'>" +
                  "<div>" +
                    "<strong>" + CLP.esc(ev.title) + "</strong> • " + CLP.esc(ev.timeSlot) + " (" + ev.hours + " giờ)" +
                    (ev.adjusted ? " <span class='badge badge-primary'>Đã điều chỉnh</span>" : "") +
                    "<div style='font-size:12.5px; color:var(--color-text-muted); margin-top:2px;'>" + CLP.esc(ev.room) + " • " + CLP.esc(ev.lessonTitle) + "</div>" +
                  "</div>" +
                  "<button type='button' class='btn btn-outline btn-sm' data-adjust-date='" + CLP.esc(dIso) + "' data-adjust-ev='" + CLP.esc(ev.id) + "'>Điều chỉnh</button>" +
                "</div>"
              );
            }).join("")
          : "<div style='font-size:13px; color:var(--color-text-light);'>Không có lịch dạy hoặc tập huấn.</div>";

        scheduleRowsHtml +=
          "<div class='schedule-day-row" + (isToday ? " is-today" : "") + "'>" +
            "<div class='schedule-day-header'>" +
              "<span>" + CLP.esc(CLP.getWeekdayLabel(dObj)) + ", " + CLP.esc(CLP.dateToDisplay(dObj)) + "</span>" +
              (isToday ? "<span class='badge badge-primary'>Hôm nay</span>" : "") +
            "</div>" +
            "<div class='schedule-events'>" + eventsHtml + "</div>" +
          "</div>";
      });

      var curMonthRecords = (CLP.data.attendance.monthlyRecords[today.monthKey] && CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id]) || [];
      var totalHours = curMonthRecords.reduce(function (sum, item) { return sum + (item.hours || 1.5); }, 0);
      var rate = CLP.data.center.hourlyRate || 50000;
      var estimatedSalary = totalHours * rate;

      var myHistory = CLP.data.attendance.teacherHistory.filter(function (h) {
        return (h.teacherId || "GV01") === teacher.id;
      });
      var historyRows = myHistory.map(function (h) {
        return (
          "<tr>" +
            "<td>" + CLP.esc(h.date) + "</td>" +
            "<td><strong>Lớp " + CLP.esc(h.className) + "</strong></td>" +
            "<td>" + CLP.esc(h.timeSlot) + "</td>" +
            "<td>" + (h.hours || 1.5) + " giờ</td>" +
            "<td><span class='badge badge-success'>Đã chấm công (" + CLP.esc(h.checkedInTime) + ")</span></td>" +
          "</tr>"
        );
      }).join("");

      return (
        "<div class='page-header'>" +
          "<div>" +
            "<h2 class='page-title'>Chấm công & Lịch dạy của " + CLP.esc(teacher.name) + "</h2>" +
            "<p class='page-desc'>Theo dõi ngày giờ thực tế, chấm công ca dạy và xem lịch tuần/tháng (bao gồm lịch tập huấn từ quản lý).</p>" +
          "</div>" +
        "</div>" +

        "<div class='alert-banner'>" +
          "<div>" +
            "<div class='alert-banner-title'>" + CLP.esc(notifySummary) + "</div>" +
            "<div class='alert-banner-sub'>Đồng hồ hệ thống hiện tại: <strong>" + CLP.esc(today.timeStr) + "</strong> • Tháng " + (today.dateObj.getMonth() + 1) + "/" + today.dateObj.getFullYear() + ": Đã chấm <strong>" + curMonthRecords.length + " buổi (" + totalHours + " giờ)</strong> • Lương tạm tính: <strong>" + CLP.formatCurrency(estimatedSalary) + "</strong></div>" +
          "</div>" +
        "</div>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Chấm công buổi dạy hôm nay (" + CLP.esc(today.display) + ")</h3>" +
          "</div>" +
          "<div class='item-list'>" + todayHtml + "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<div>" +
              "<h3 class='card-title'>Lịch dạy & Lịch tập huấn</h3>" +
              "<p style='font-size:13px; color:var(--color-text-light); margin-top:2px;'>" + CLP.esc(calRangeLabel) + "</p>" +
            "</div>" +
            "<div class='toolbar'>" +
              "<div class='segmented-tabs'>" +
                "<button type='button' class='segmented-btn" + (calMode === "week" ? " active" : "") + "' data-cal-mode='week'>Theo tuần</button>" +
                "<button type='button' class='segmented-btn" + (calMode === "month" ? " active" : "") + "' data-cal-mode='month'>Theo tháng</button>" +
              "</div>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-prev'>← Trước</button>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-today'>Hôm nay</button>" +
              "<button type='button' class='btn btn-outline btn-sm' id='btn-cal-next'>Sau →</button>" +
              "<button type='button' class='btn btn-primary btn-sm' id='btn-add-schedule'>+ Thêm lịch dạy</button>" +
            "</div>" +
          "</div>" +
          "<div class='schedule-days'>" +
            (scheduleRowsHtml || "<div class='empty-state'>Chưa có lịch dạy hoặc tập huấn nào trong khoảng thời gian này.</div>") +
          "</div>" +
        "</section>" +

        "<section class='card'>" +
          "<div class='card-header'>" +
            "<h3 class='card-title'>Nhật ký đã chấm công gần đây</h3>" +
            "<span class='badge badge-primary'>Tổng tháng này: " + curMonthRecords.length + " buổi (" + totalHours + " giờ)</span>" +
          "</div>" +
          "<div class='table-wrap'>" +
            "<table class='data-table'>" +
              "<thead><tr><th>Ngày dạy</th><th>Lớp</th><th>Ca học</th><th>Thời lượng</th><th>Trạng thái</th></tr></thead>" +
              "<tbody>" + (historyRows || "<tr><td colspan='5'>Chưa có lịch sử chấm công.</td></tr>") + "</tbody>" +
            "</table>" +
          "</div>" +
        "</section>"
      );
    },

    /* --------------------------------------------------------------------------
       XỬ LÝ SỰ KIỆN CHO MÀN HÌNH GIÁO VIÊN
       -------------------------------------------------------------------------- */
    bindEvents: function (container, CLP) {
      var teacher = CLP.getActiveTeacher();
      var self = this;

      if (window.CLP_TEACHER_LEARNING) {
        window.CLP_TEACHER_LEARNING.bindEvents(container, CLP);
      }

      // 4. LỚP DẠY & HỌC SINH
      container.querySelectorAll("[data-select-my-class]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassSelectedId = btn.getAttribute("data-select-my-class");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-class-tab]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassTab = btn.getAttribute("data-class-tab");
          CLP.renderCurrent();
        });
      });

      var btnCreateClass = container.querySelector("#btn-create-teacher-class");
      if (btnCreateClass) {
        btnCreateClass.addEventListener("click", function () {
          var weekdayBoxes = [
            { val: 1, label: "T2" }, { val: 2, label: "T3" }, { val: 3, label: "T4" },
            { val: 4, label: "T5" }, { val: 5, label: "T6" }, { val: 6, label: "T7" }, { val: 0, label: "CN" }
          ].map(function (w) {
            return "<label class='quiz-option' style='padding:5px 10px;'><input type='checkbox' name='cls-weekdays' value='" + w.val + "' /><span>" + w.label + "</span></label>";
          }).join("");

          CLP.openModal(
            "Tạo lớp dạy mới",
            "<form id='modal-form-new-class'>" +
              "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Tên lớp</label>" +
                  "<input class='form-control' type='text' id='nc-name' placeholder='VD: " + CLP.esc(teacher.subject) + " 9C' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Môn học</label>" +
                  "<input class='form-control' type='text' id='nc-subject' value='" + CLP.esc(teacher.subject) + "' required />" +
                "</div>" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 140px 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ học</label>" +
                  "<input class='form-control' type='text' id='nc-time' value='17:30 - 19:00' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Phòng học</label>" +
                  "<input class='form-control' type='text' id='nc-room' value='Phòng 201' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ/buổi</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='nc-hours' value='1.5' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Các ngày học cố định trong tuần (để tự đồng bộ lịch chấm công)</label>" +
                "<div style='display:flex; gap:6px; flex-wrap:wrap;'>" + weekdayBoxes + "</div>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Tạo lớp</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-new-class").addEventListener("submit", function (e) {
            e.preventDefault();
            var name = document.getElementById("nc-name").value.trim();
            var subj = document.getElementById("nc-subject").value.trim() || teacher.subject;
            var timeSlot = document.getElementById("nc-time").value.trim();
            var room = document.getElementById("nc-room").value.trim();
            var hours = parseFloat(document.getElementById("nc-hours").value) || 1.5;
            if (!name) return;

            var days = [];
            var dayNames = { 0: "Chủ nhật", 1: "Thứ 2", 2: "Thứ 3", 3: "Thứ 4", 4: "Thứ 5", 5: "Thứ 6", 6: "Thứ 7" };
            document.querySelectorAll("input[name='cls-weekdays']:checked").forEach(function (cb) {
              days.push(parseInt(cb.value, 10));
            });
            var schedText = (days.length ? days.map(function (d) { return dayNames[d]; }).join(" & ") : "Lịch linh hoạt") + " (" + timeSlot + ")";

            if (CLP.data.subjects.indexOf(subj) === -1) CLP.data.subjects.push(subj);
            var cid = "LOP_" + Date.now();
            CLP.data.classes.push({
              id: cid,
              branchId: teacher.branchId,
              name: name,
              subject: subj,
              teacherId: teacher.id,
              schedule: schedText,
              room: room,
              hoursPerSession: hours
            });

            days.forEach(function (wd) {
              CLP.data.attendance.teacherWeeklyTemplates.push({
                id: CLP.nextId("WK", CLP.data.attendance.teacherWeeklyTemplates),
                teacherId: teacher.id,
                weekday: wd,
                classId: cid,
                timeSlot: timeSlot,
                hours: hours,
                room: room,
                lessonTitle: "Giảng dạy lớp " + name
              });
            });

            CLP.state.teacherClassSelectedId = cid;
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã tạo lớp " + name + ".");
            CLP.renderAll();
          });
        });
      }

      var btnAddStudents = container.querySelector("#btn-add-class-students");
      if (btnAddStudents) {
        btnAddStudents.addEventListener("click", function () {
          var cid = CLP.state.teacherClassSelectedId;
          if (!cid) return;
          CLP.openModal(
            "Thêm học sinh vào lớp " + CLP.getClassName(cid),
            "<form id='modal-form-add-students'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Nhập tên học sinh (có thể nhập nhiều em, mỗi dòng 1 họ tên)</label>" +
                "<textarea class='form-control' id='bulk-student-names' style='min-height:110px;' placeholder='VD:\nNguyễn Minh Anh\nTrần Gia Bảo\nLê Thị Thu Hà' required></textarea>" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 1fr; gap:10px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Trường đang học (áp dụng chung)</label>" +
                  "<input class='form-control' type='text' id='bulk-student-school' value='THCS / THPT' />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>SĐT liên hệ (tùy chọn)</label>" +
                  "<input class='form-control' type='text' id='bulk-student-phone' placeholder='09xx xxx xxx' />" +
                "</div>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Thêm học sinh</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-add-students").addEventListener("submit", function (e) {
            e.preventDefault();
            var raw = document.getElementById("bulk-student-names").value;
            var school = document.getElementById("bulk-student-school").value.trim() || "Đang cập nhật";
            var phone = document.getElementById("bulk-student-phone").value.trim() || "Đang cập nhật";
            var names = raw.split(/\r?\n/).map(function (s) { return s.trim(); }).filter(Boolean);
            if (!names.length) return;

            names.forEach(function (nm) {
              CLP.data.students.push({
                id: CLP.nextId("HS", CLP.data.students),
                name: nm,
                classId: cid,
                school: school,
                phone: phone,
                completionRate: 0,
                avgScore: 0
              });
            });

            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã thêm " + names.length + " học sinh vào lớp " + CLP.getClassName(cid) + ".");
            CLP.renderCurrent();
          });
        });
      }

      container.querySelectorAll("[data-remove-student]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sid = btn.getAttribute("data-remove-student");
          var idx = CLP.data.students.findIndex(function (s) { return s.id === sid; });
          if (idx === -1) return;
          if (!window.confirm("Xóa học sinh \"" + CLP.data.students[idx].name + "\" khỏi danh sách lớp?")) return;
          CLP.data.students.splice(idx, 1);
          CLP.save();
          CLP.showToast("Đã xóa học sinh khỏi lớp.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-write-note]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var sid = btn.getAttribute("data-write-note");
          var st = CLP.data.students.find(function (s) { return s.id === sid; });
          if (!st) return;

          var prevNotes = CLP.data.teacherNotes.filter(function (n) { return n.studentId === sid; }).slice(0, 4).map(function (n) {
            return "<div style='font-size:13px; padding:6px 0; border-bottom:1px solid var(--color-border);'><strong>" + CLP.esc(n.date) + ":</strong> " + CLP.esc(n.content) + "</div>";
          }).join("");

          CLP.openModal(
            "Nhận xét học sinh: " + st.name,
            "<form id='modal-form-teacher-note'>" +
              (prevNotes ? "<div style='margin-bottom:12px;'><div class='form-label' style='margin-bottom:6px;'>Nhận xét gần đây</div><div style='background:var(--color-bg); border:1px solid var(--color-border); border-radius:6px; padding:6px 10px;'>" + prevNotes + "</div></div>" : "") +
              "<div class='form-group'>" +
                "<label class='form-label' for='tn-content'>Nội dung nhận xét mới (Hiển thị cho Học sinh & Phụ huynh)</label>" +
                "<textarea class='form-control' id='tn-content' placeholder='VD: Em tiếp thu bài tốt, cần chú ý trình bày sạch sẽ hơn...' required></textarea>" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
                "<button type='submit' class='btn btn-primary'>Gửi nhận xét</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-teacher-note").addEventListener("submit", function (e) {
            e.preventDefault();
            var content = document.getElementById("tn-content").value.trim();
            if (!content) return;
            CLP.data.teacherNotes.unshift({
              id: CLP.nextId("NX", CLP.data.teacherNotes),
              studentId: sid,
              teacherId: teacher.id,
              date: CLP.getTodayDateStr(),
              content: content
            });
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã gửi nhận xét cho em " + st.name + ".");
            CLP.renderCurrent();
          });
        });
      });

      // Điểm danh học sinh trong lớp
      var attDateInput = container.querySelector("#cls-att-date");
      if (attDateInput) {
        attDateInput.addEventListener("change", function () {
          CLP.state.teacherAttendanceDate = attDateInput.value;
          CLP.renderCurrent();
        });
      }

      container.querySelectorAll("[data-load-att-date]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherAttendanceDate = btn.getAttribute("data-load-att-date");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll(".att-pill").forEach(function (pill) {
        pill.addEventListener("click", function () {
          var row = pill.closest("[data-att-student]");
          if (!row) return;
          var val = pill.getAttribute("data-att-val");
          row.querySelectorAll(".att-pill").forEach(function (p) {
            p.className = "att-pill";
          });
          pill.classList.add("active-" + val);
        });
      });

      var btnAllPresent = container.querySelector("#btn-mark-all-present");
      if (btnAllPresent) {
        btnAllPresent.addEventListener("click", function () {
          container.querySelectorAll("[data-att-student]").forEach(function (row) {
            row.querySelectorAll(".att-pill").forEach(function (p) {
              p.className = "att-pill" + (p.getAttribute("data-att-val") === "present" ? " active-present" : "");
            });
          });
        });
      }

      var btnSaveAtt = container.querySelector("#btn-save-class-attendance");
      if (btnSaveAtt) {
        btnSaveAtt.addEventListener("click", function () {
          var cid = CLP.state.teacherClassSelectedId;
          var dIso = document.getElementById("cls-att-date").value || CLP.getTodayInfo().iso;
          var note = document.getElementById("cls-att-note").value.trim();
          var records = {};
          container.querySelectorAll("[data-att-student]").forEach(function (row) {
            var sid = row.getAttribute("data-att-student");
            var active = row.querySelector("[class*='active-']");
            records[sid] = active ? active.getAttribute("data-att-val") : "present";
          });

          CLP.data.studentAttendance = CLP.data.studentAttendance || [];
          var existing = CLP.data.studentAttendance.find(function (l) {
            return l.classId === cid && l.dateIso === dIso;
          });
          if (existing) {
            existing.records = records;
            existing.note = note;
            existing.teacherId = teacher.id;
          } else {
            CLP.data.studentAttendance.push({
              id: CLP.nextId("DD", CLP.data.studentAttendance),
              dateIso: dIso,
              classId: cid,
              teacherId: teacher.id,
              note: note,
              records: records
            });
          }

          CLP.save();
          CLP.showToast("Đã lưu điểm danh ngày " + CLP.isoToDisplay(dIso) + ".");
          CLP.renderCurrent();
        });
      }

      // Thông báo / dặn dò lớp từ giáo viên
      var tAnnForm = container.querySelector("#form-teacher-class-ann");
      if (tAnnForm) {
        tAnnForm.addEventListener("submit", function (e) {
          e.preventDefault();
          var cid = CLP.state.teacherClassSelectedId;
          var cat = document.getElementById("t-ann-cat").value;
          var title = document.getElementById("t-ann-title").value.trim();
          var content = document.getElementById("t-ann-content").value.trim();
          if (!title || !content || !cid) return;

          CLP.data.announcements.unshift({
            id: CLP.nextId("TB", CLP.data.announcements),
            branchId: teacher.branchId,
            classId: cid,
            category: cat,
            title: title,
            content: content,
            createdAt: CLP.getTodayDateStr(),
            sender: teacher.name + " (GV)"
          });
          CLP.save();
          CLP.showToast("Đã gửi thông báo đến lớp " + CLP.getClassName(cid) + ".");
          CLP.renderCurrent();
        });
      }

      container.querySelectorAll("[data-delete-class-ann]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var id = btn.getAttribute("data-delete-class-ann");
          var idx = CLP.data.announcements.findIndex(function (a) { return a.id === id; });
          if (idx !== -1) {
            CLP.data.announcements.splice(idx, 1);
            CLP.save();
            CLP.showToast("Đã xóa thông báo.");
            CLP.renderCurrent();
          }
        });
      });

      // 5. CHẤM CÔNG CỦA TÔI
      container.querySelectorAll("[data-goto-att-class]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherClassSelectedId = btn.getAttribute("data-goto-att-class");
          CLP.state.teacherClassTab = "attendance";
          CLP.state.teacherAttendanceDate = CLP.getTodayInfo().iso;
          CLP.navigate("my-classes");
        });
      });

      container.querySelectorAll("[data-checkin-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var evId = btn.getAttribute("data-checkin-ev");
          var today = CLP.getTodayInfo();
          var ev = CLP.getTeacherEventsForDate(teacher.id, today.dateObj).find(function (item) { return item.id === evId; });
          if (!ev) return;

          var checkinKey = today.iso + "_" + teacher.id + "_" + ev.id;
          if (CLP.data.attendance.todayCheckins[checkinKey]) return;

          CLP.data.attendance.todayCheckins[checkinKey] = today.timeStr;
          CLP.data.attendance.teacherHistory.unshift({
            teacherId: teacher.id,
            evId: ev.id,
            dateIso: today.iso,
            date: today.display,
            className: CLP.getClassName(ev.classId),
            classId: ev.classId,
            timeSlot: ev.timeSlot,
            hours: ev.hours,
            checkedInTime: today.timeStr
          });

          var monthObj = CLP.data.attendance.months.find(function (m) { return m.key === today.monthKey; });
          if (!monthObj) {
            monthObj = {
              key: today.monthKey,
              label: "Tháng " + (today.dateObj.getMonth() + 1) + "/" + today.dateObj.getFullYear() + " (Hiện tại)",
              sampleDays: []
            };
            CLP.data.attendance.months.unshift(monthObj);
          }
          if (monthObj.sampleDays.indexOf(today.shortDate) === -1) {
            monthObj.sampleDays.push(today.shortDate);
            monthObj.sampleDays.sort();
          }
          if (!CLP.data.attendance.monthlyRecords[today.monthKey]) {
            CLP.data.attendance.monthlyRecords[today.monthKey] = {};
          }
          if (!CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id]) {
            CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id] = [];
          }
          CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id].push({
            date: today.shortDate,
            classId: ev.classId,
            hours: ev.hours,
            evId: ev.id
          });

          CLP.save();
          CLP.showToast("Đã chấm công lớp " + CLP.getClassName(ev.classId) + " (" + ev.hours + " giờ) lúc " + today.timeStr + ".");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-undo-checkin-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var evId = btn.getAttribute("data-undo-checkin-ev");
          var today = CLP.getTodayInfo();
          var checkinKey = today.iso + "_" + teacher.id + "_" + evId;
          delete CLP.data.attendance.todayCheckins[checkinKey];
          if (teacher.id === "GV01") delete CLP.data.attendance.todayCheckins[today.iso + "_" + evId];

          CLP.data.attendance.teacherHistory = CLP.data.attendance.teacherHistory.filter(function (h) {
            return !((h.teacherId || "GV01") === teacher.id && h.date === today.display && h.evId === evId);
          });
          var mArr = CLP.data.attendance.monthlyRecords[today.monthKey] && CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id];
          if (mArr) {
            var idx = mArr.findIndex(function (r) { return r.date === today.shortDate && r.evId === evId; });
            if (idx !== -1) mArr.splice(idx, 1);
          }

          CLP.save();
          CLP.showToast("Đã hủy chấm công buổi học vừa chọn.");
          CLP.renderCurrent();
        });
      });

      container.querySelectorAll("[data-cal-mode]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          CLP.state.teacherCalendarMode = btn.getAttribute("data-cal-mode");
          CLP.state.teacherCalendarOffset = 0;
          CLP.renderCurrent();
        });
      });

      var btnPrev = container.querySelector("#btn-cal-prev");
      var btnToday = container.querySelector("#btn-cal-today");
      var btnNext = container.querySelector("#btn-cal-next");
      if (btnPrev) btnPrev.addEventListener("click", function () { CLP.state.teacherCalendarOffset--; CLP.renderCurrent(); });
      if (btnToday) btnToday.addEventListener("click", function () { CLP.state.teacherCalendarOffset = 0; CLP.renderCurrent(); });
      if (btnNext) btnNext.addEventListener("click", function () { CLP.state.teacherCalendarOffset++; CLP.renderCurrent(); });

      var btnAddSched = container.querySelector("#btn-add-schedule");
      if (btnAddSched) {
        btnAddSched.addEventListener("click", function () {
          var myClasses = CLP.getTeacherClasses(teacher);
          var branchSameSubj = CLP.data.classes.filter(function (c) {
            return c.teacherId !== teacher.id && c.branchId === teacher.branchId && c.subject === teacher.subject;
          });
          var schedClasses = myClasses.concat(branchSameSubj);
          var classOpts = schedClasses.map(function (c) {
            return "<option value='" + CLP.esc(c.id) + "'>Lớp " + CLP.esc(c.name) + " (" + c.hoursPerSession + " giờ)</option>";
          }).join("");

          CLP.openModal(
            "Thêm buổi dạy bổ sung vào lịch",
            "<form id='modal-form-add-sched'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Chọn lớp</label>" +
                "<select class='form-control' id='sched-class'>" + classOpts + "</select>" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Ngày dạy</label>" +
                "<input class='form-control' type='date' id='sched-date' value='" + CLP.getTodayInfo().iso + "' required />" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ</label>" +
                  "<input class='form-control' type='text' id='sched-time' value='18:00 - 19:30' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='sched-hours' value='1.5' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Nội dung buổi dạy</label>" +
                "<input class='form-control' type='text' id='sched-lesson' placeholder='VD: Phụ đạo ôn thi giữa kỳ' required />" +
              "</div>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
                "<button type='submit' class='btn btn-primary'>Thêm vào lịch</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-add-sched").addEventListener("submit", function (e) {
            e.preventDefault();
            var cid = document.getElementById("sched-class").value;
            var cls = CLP.data.classes.find(function (c) { return c.id === cid; });
            CLP.data.attendance.customScheduleOverrides.push({
              id: "OV" + Date.now(),
              teacherId: teacher.id,
              sourceTemplateId: null,
              originalDateIso: null,
              dateIso: document.getElementById("sched-date").value,
              classId: cid,
              timeSlot: document.getElementById("sched-time").value.trim(),
              hours: parseFloat(document.getElementById("sched-hours").value) || 1.5,
              room: cls ? cls.room : "Phòng 201",
              lessonTitle: document.getElementById("sched-lesson").value.trim(),
              cancelled: false
            });
            CLP.save();
            CLP.closeModal();
            CLP.showToast("Đã thêm buổi dạy vào lịch cá nhân.");
            CLP.renderCurrent();
          });
        });
      }

      container.querySelectorAll("[data-adjust-ev]").forEach(function (btn) {
        btn.addEventListener("click", function () {
          var dIso = btn.getAttribute("data-adjust-date");
          var evId = btn.getAttribute("data-adjust-ev");
          var parts = dIso.split("-");
          var dObj = new Date(parseInt(parts[0], 10), parseInt(parts[1], 10) - 1, parseInt(parts[2], 10));
          var ev = CLP.getTeacherEventsForDate(teacher.id, dObj).find(function (item) { return item.id === evId; });
          if (!ev) return;

          CLP.openModal(
            "Điều chỉnh lịch dạy: " + ev.title,
            "<form id='modal-form-adjust-sched'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Chuyển sang ngày</label>" +
                "<input class='form-control' type='date' id='adj-date' value='" + CLP.esc(dIso) + "' required />" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:1fr 120px; gap:10px; margin-bottom:12px;'>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Khung giờ</label>" +
                  "<input class='form-control' type='text' id='adj-time' value='" + CLP.esc(ev.timeSlot) + "' required />" +
                "</div>" +
                "<div class='form-group'>" +
                  "<label class='form-label'>Số giờ</label>" +
                  "<input class='form-control' type='number' step='0.5' min='0.5' id='adj-hours' value='" + ev.hours + "' required />" +
                "</div>" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Nội dung buổi dạy</label>" +
                "<input class='form-control' type='text' id='adj-lesson' value='" + CLP.esc(ev.lessonTitle) + "' required />" +
              "</div>" +
              "<label class='quiz-option' style='padding:8px 10px;'>" +
                "<input type='checkbox' id='adj-cancel' />" +
                "<span style='font-size:13px; color:var(--color-danger-text);'>Báo hủy / nghỉ buổi dạy này</span>" +
              "</label>" +
              "<div class='form-actions'>" +
                "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Đóng</button>" +
                "<button type='submit' class='btn btn-primary'>Lưu điều chỉnh</button>" +
              "</div>" +
            "</form>"
          );

          document.getElementById("modal-form-adjust-sched").addEventListener("submit", function (e) {
            e.preventDefault();
            var cancelled = document.getElementById("adj-cancel").checked;
            var newDate = document.getElementById("adj-date").value;
            var newTime = document.getElementById("adj-time").value.trim();
            var newHours = parseFloat(document.getElementById("adj-hours").value) || ev.hours;
            var newLesson = document.getElementById("adj-lesson").value.trim();

            var existingOv = CLP.data.attendance.customScheduleOverrides.find(function (ov) {
              return ov.id === ev.id || (ev.sourceTemplateId && ov.sourceTemplateId === ev.sourceTemplateId && ov.originalDateIso === dIso);
            });

            if (existingOv) {
              existingOv.dateIso = newDate;
              existingOv.timeSlot = newTime;
              existingOv.hours = newHours;
              existingOv.lessonTitle = newLesson;
              existingOv.cancelled = cancelled;
            } else {
              CLP.data.attendance.customScheduleOverrides.push({
                id: "OV" + Date.now(),
                teacherId: teacher.id,
                sourceTemplateId: ev.sourceTemplateId || null,
                originalDateIso: dIso,
                dateIso: newDate,
                classId: ev.classId,
                timeSlot: newTime,
                hours: newHours,
                room: ev.room,
                lessonTitle: newLesson,
                cancelled: cancelled
              });
            }

            CLP.save();
            CLP.closeModal();
            CLP.showToast(cancelled ? "Đã hủy buổi dạy trong lịch." : "Đã lưu điều chỉnh lịch dạy.");
            CLP.renderCurrent();
          });
        });
      });
    }
  };
})();
