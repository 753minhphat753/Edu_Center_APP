/* ============================================================================
   MÀN HÌNH VAI TRÒ: GIÁO VIÊN
   Bao gồm 4 mục:
   1. Học liệu (chỉ xem & tải lên tài liệu thuộc môn giáo viên phụ trách)
   2. Bài tập (bộ lọc đầy đủ + up thêm bài tập linh hoạt Trắc nghiệm & Tự luận)
   3. Kết quả & nhận xét (chọn lớp -> chọn bài tập đã giao -> chấm điểm & đánh giá)
   4. Chấm công của tôi (theo dõi thời gian thật, thông báo lớp hôm nay, lịch tuần/tháng)
   ============================================================================ */

window.CLP_VIEWS = window.CLP_VIEWS || {};

window.CLP_VIEWS.teacher = {
  render: function (screen, CLP) {
    switch (screen) {
      case "materials":
        return this.renderMaterials(CLP);
      case "assignments":
        return this.renderAssignments(CLP);
      case "results":
        return this.renderResults(CLP);
      case "my-attendance":
        return this.renderMyAttendance(CLP);
      default:
        return this.renderMaterials(CLP);
    }
  },

  /* --------------------------------------------------------------------------
     1. HỌC LIỆU (GIỚI HẠN THEO MÔN PHỤ TRÁCH CỦA GIÁO VIÊN)
     -------------------------------------------------------------------------- */
  renderMaterials: function (CLP) {
    var teacher = CLP.getDemoTeacher();
    var mySubject = teacher.subject;
    var f = CLP.state.teacherMaterialFilter || { classId: "all", lesson: "all" };

    // Chỉ lấy tài liệu thuộc môn giáo viên đang phụ trách
    var subjectMaterials = CLP.data.materials.filter(function (m) {
      return m.subject === mySubject;
    });

    // Chỉ liệt kê các lớp học thuộc môn giáo viên phụ trách
    var subjectClasses = CLP.data.classes.filter(function (c) {
      return c.subject === mySubject && c.branchId === teacher.branchId;
    });

    var lessonSet = [];
    subjectMaterials.forEach(function (m) {
      var matchCls = f.classId === "all" || m.classId === f.classId;
      if (matchCls && lessonSet.indexOf(m.lesson) === -1) {
        lessonSet.push(m.lesson);
      }
    });

    var filtered = subjectMaterials.filter(function (m) {
      if (f.classId !== "all" && m.classId !== f.classId) return false;
      if (f.lesson !== "all" && m.lesson !== f.lesson) return false;
      return true;
    });

    var classOpts = "<option value='all'>Tất cả lớp môn " + CLP.esc(mySubject) + "</option>" +
      subjectClasses.map(function (c) {
        return "<option value='" + CLP.esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + "</option>";
      }).join("");

    var lessonOpts = "<option value='all'>Tất cả bài học</option>" +
      lessonSet.map(function (ls) {
        return "<option value='" + CLP.esc(ls) + "'" + (f.lesson === ls ? " selected" : "") + ">" + CLP.esc(ls) + "</option>";
      }).join("");

    var listHtml = filtered.map(function (m) {
      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(m.title) + "</div>" +
            "<div class='item-card-meta'>" +
              "<span class='badge badge-primary'>" + CLP.esc(m.subject) + "</span>" +
              "<span class='badge badge-gray'>Lớp " + CLP.esc(CLP.getClassName(m.classId)) + "</span>" +
              "<span>" + CLP.esc(m.lesson) + "</span>" +
              "<span>•</span>" +
              "<span>Tệp: " + CLP.esc(m.fileName) + "</span>" +
              "<span>•</span>" +
              "<span>" + CLP.esc(m.createdAt) + "</span>" +
            "</div>" +
          "</div>" +
          "<div class='item-card-actions'>" +
            "<button type='button' class='btn btn-outline btn-sm' data-view-material='" + CLP.esc(m.id) + "'>Xem nội dung</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Học liệu môn " + CLP.esc(mySubject) + "</h2>" +
          "<p class='page-desc'>Chỉ hiển thị tài liệu liên quan đến môn <strong>" + CLP.esc(mySubject) + "</strong> do " + CLP.esc(teacher.name) + " phụ trách.</p>" +
        "</div>" +
        "<button type='button' class='btn btn-primary' id='btn-upload-material'>+ Tải lên học liệu</button>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:16px;'>" +
          "<div class='form-group'>" +
            "<span class='form-label'>Môn phụ trách</span>" +
            "<div style='padding:8px 12px; border:1px solid var(--color-primary-border); background:var(--color-primary-soft); color:var(--color-primary); border-radius:var(--radius-sm); font-weight:600;'>" + CLP.esc(mySubject) + "</div>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-mat-class'>Lớp học</label>" +
            "<select class='form-control' id='filter-mat-class'>" + classOpts + "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-mat-lesson'>Bài học / Chuyên đề</label>" +
            "<select class='form-control' id='filter-mat-lesson'>" + lessonOpts + "</select>" +
          "</div>" +
          "<button type='button' class='btn btn-outline' id='btn-reset-mat-filter'>Đặt lại</button>" +
        "</div>" +

        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Không có học liệu môn " + CLP.esc(mySubject) + " khớp bộ lọc.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     2. BÀI TẬP: BỘ LỌC + UP THÊM BÀI TẬP (TRẮC NGHIỆM & TỰ LUẬN)
     -------------------------------------------------------------------------- */
  renderAssignments: function (CLP) {
    var teacher = CLP.getDemoTeacher();
    var mySubject = teacher.subject;
    var f = CLP.state.teacherAssignmentFilter || { classId: "all", topic: "all", difficulty: "all", type: "all" };

    var myAssignments = CLP.data.assignments.filter(function (a) {
      return a.subject === mySubject;
    });

    var subjectClasses = CLP.data.classes.filter(function (c) {
      return c.subject === mySubject && c.branchId === teacher.branchId;
    });

    var topics = [];
    myAssignments.forEach(function (a) {
      if (topics.indexOf(a.topic) === -1) topics.push(a.topic);
    });

    var filtered = myAssignments.filter(function (a) {
      if (f.classId !== "all" && a.assignedClassIds.indexOf(f.classId) === -1) return false;
      if (f.topic !== "all" && a.topic !== f.topic) return false;
      if (f.difficulty !== "all" && a.difficulty !== f.difficulty) return false;
      if (f.type !== "all" && (a.type || "quiz") !== f.type) return false;
      return true;
    });

    var classOpts = "<option value='all'>Tất cả lớp</option>" + subjectClasses.map(function (c) {
      return "<option value='" + CLP.esc(c.id) + "'" + (f.classId === c.id ? " selected" : "") + ">Đã giao: " + CLP.esc(c.name) + "</option>";
    }).join("");

    var topicOpts = "<option value='all'>Tất cả dạng bài</option>" + topics.map(function (tp) {
      return "<option value='" + CLP.esc(tp) + "'" + (f.topic === tp ? " selected" : "") + ">" + CLP.esc(tp) + "</option>";
    }).join("");

    var listHtml = filtered.map(function (a) {
      var diffClass = CLP.getDifficultyBadge(a.difficulty);
      var isEssay = a.type === "essay";
      var typeBadge = isEssay
        ? "<span class='badge badge-warning'>Tự luận</span>"
        : "<span class='badge badge-primary'>Trắc nghiệm (" + a.questions.length + " câu)</span>";

      var assignedNames = a.assignedClassIds.length
        ? a.assignedClassIds.map(function (cid) { return CLP.getClassName(cid); }).join(", ")
        : "Chưa giao cho lớp nào";

      return (
        "<div class='item-card'>" +
          "<div class='item-card-main'>" +
            "<div class='item-card-title'>" + CLP.esc(a.title) + "</div>" +
            "<div class='item-card-meta'>" +
              typeBadge +
              "<span class='badge badge-gray'>Dạng bài: " + CLP.esc(a.topic) + "</span>" +
              "<span class='badge " + diffClass + "'>Mức độ: " + CLP.esc(a.difficulty) + "</span>" +
              (a.dueDate ? "<span>Hạn: " + CLP.esc(a.dueDate) + "</span>" : "") +
            "</div>" +
            "<p class='item-card-desc'>Đã giao cho: <strong>" + CLP.esc(assignedNames) + "</strong></p>" +
          "</div>" +
          "<div class='item-card-actions'>" +
            "<button type='button' class='btn btn-outline btn-sm' data-view-assignment='" + CLP.esc(a.id) + "'>Xem chi tiết & đáp án</button>" +
            "<button type='button' class='btn btn-primary btn-sm' data-assign-class='" + CLP.esc(a.id) + "'>Giao cho lớp</button>" +
          "</div>" +
        "</div>"
      );
    }).join("");

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Bài tập môn " + CLP.esc(mySubject) + "</h2>" +
          "<p class='page-desc'>Lọc, xem đáp án/lời giải, giao cho lớp hoặc tải thêm bộ bài tập trắc nghiệm & tự luận mới.</p>" +
        "</div>" +
        "<button type='button' class='btn btn-primary' id='btn-add-assignment'>+ Thêm / Up bài tập</button>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:16px;'>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-ass-type'>Hình thức</label>" +
            "<select class='form-control' id='filter-ass-type'>" +
              "<option value='all'" + (f.type === "all" ? " selected" : "") + ">Tất cả hình thức</option>" +
              "<option value='quiz'" + (f.type === "quiz" ? " selected" : "") + ">Trắc nghiệm</option>" +
              "<option value='essay'" + (f.type === "essay" ? " selected" : "") + ">Tự luận</option>" +
            "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-ass-topic'>Dạng bài</label>" +
            "<select class='form-control' id='filter-ass-topic'>" + topicOpts + "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-ass-diff'>Mức độ khó</label>" +
            "<select class='form-control' id='filter-ass-diff'>" +
              "<option value='all'" + (f.difficulty === "all" ? " selected" : "") + ">Tất cả mức độ</option>" +
              "<option value='Dễ'" + (f.difficulty === "Dễ" ? " selected" : "") + ">Dễ</option>" +
              "<option value='Trung bình'" + (f.difficulty === "Trung bình" ? " selected" : "") + ">Trung bình</option>" +
              "<option value='Khó'" + (f.difficulty === "Khó" ? " selected" : "") + ">Khó</option>" +
            "</select>" +
          "</div>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='filter-ass-class'>Lớp đã giao</label>" +
            "<select class='form-control' id='filter-ass-class'>" + classOpts + "</select>" +
          "</div>" +
          "<button type='button' class='btn btn-outline' id='btn-reset-ass-filter'>Đặt lại</button>" +
        "</div>" +

        "<div class='item-list'>" +
          (listHtml || "<div class='empty-state'>Không có bài tập nào khớp bộ lọc đang chọn.</div>") +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     3. KẾT QUẢ & NHẬN XÉT THEO BÀI TẬP ĐƯỢC GIAO CHO LỚP
     Chọn Lớp -> Chọn Bài tập được giao -> Danh sách học sinh -> Ghi điểm & đánh giá
     -------------------------------------------------------------------------- */
  renderResults: function (CLP) {
    var teacher = CLP.getDemoTeacher();
    var myClasses = CLP.data.classes.filter(function (c) {
      return c.teacherId === teacher.id || (c.branchId === teacher.branchId && c.subject === teacher.subject);
    });
    if (!myClasses.length) myClasses = CLP.data.classes;

    var selectedClassId = CLP.state.teacherResultClassId;
    if (!myClasses.some(function (c) { return c.id === selectedClassId; })) {
      selectedClassId = myClasses[0].id;
      CLP.state.teacherResultClassId = selectedClassId;
    }

    var classOptions = myClasses.map(function (c) {
      return "<option value='" + CLP.esc(c.id) + "'" + (c.id === selectedClassId ? " selected" : "") + ">Lớp " + CLP.esc(c.name) + " (" + CLP.esc(c.subject) + ")</option>";
    }).join("");

    // Danh sách bài tập ĐÃ ĐƯỢC GIAO cho lớp đang chọn
    var assignedToClass = CLP.data.assignments.filter(function (a) {
      return a.assignedClassIds.indexOf(selectedClassId) !== -1;
    });

    var selectedAssignmentId = CLP.state.teacherResultAssignmentId;
    var selectedAssignment = assignedToClass.find(function (a) { return a.id === selectedAssignmentId; }) || assignedToClass[0] || null;
    if (selectedAssignment) {
      CLP.state.teacherResultAssignmentId = selectedAssignment.id;
    }

    var assignmentOpts = assignedToClass.length
      ? assignedToClass.map(function (a) {
          var label = a.title + (a.type === "essay" ? " [Tự luận]" : " [Trắc nghiệm]");
          return "<option value='" + CLP.esc(a.id) + "'" + (selectedAssignment && a.id === selectedAssignment.id ? " selected" : "") + ">" + CLP.esc(label) + "</option>";
        }).join("")
      : "<option value=''>-- Lớp này chưa được giao bài tập nào --</option>";

    var contentHtml = "";
    if (!selectedAssignment) {
      contentHtml =
        "<div class='empty-state'>" +
          "Lớp <strong>" + CLP.esc(CLP.getClassName(selectedClassId)) + "</strong> chưa có bài tập nào được giao. " +
          "Vui lòng vào mục <strong>Bài tập</strong> và bấm <strong>Giao cho lớp</strong> để chấm điểm & đánh giá." +
        "</div>";
    } else {
      var students = CLP.data.students.filter(function (s) { return s.classId === selectedClassId; });
      var rows = students.map(function (st) {
        var sub = CLP.getSubmission(st.id, selectedAssignment.id);
        var submitBadge = sub
          ? "<span class='badge badge-success'>Đã nộp (" + CLP.esc(sub.date) + ")</span>"
          : "<span class='badge badge-gray'>Chưa nộp bài</span>";

        var scoreDisplay = sub && typeof sub.score === "number"
          ? "<strong>" + sub.score.toFixed(1) + "</strong> / 10"
          : "<span style='color:var(--color-text-light);'>Chưa chấm</span>";

        var commentDisplay = sub && sub.teacherComment
          ? CLP.esc(sub.teacherComment)
          : "<span style='color:var(--color-text-light);'>Chưa có đánh giá cho bài này</span>";

        return (
          "<tr>" +
            "<td>" + CLP.esc(st.id) + "</td>" +
            "<td><strong>" + CLP.esc(st.name) + "</strong></td>" +
            "<td>" + submitBadge + "</td>" +
            "<td>" + scoreDisplay + "</td>" +
            "<td style='max-width:280px; font-size:13px;'>" + commentDisplay + "</td>" +
            "<td><button type='button' class='btn btn-primary btn-sm' data-grade-student='" + CLP.esc(st.id) + "'>Chấm điểm & Đánh giá</button></td>" +
          "</tr>"
        );
      }).join("");

      contentHtml =
        "<div class='card-header'>" +
          "<div>" +
            "<h3 class='card-title'>" + CLP.esc(selectedAssignment.title) + "</h3>" +
            "<p style='font-size:13px; color:var(--color-text-light); margin-top:4px;'>" +
              "Hình thức: <strong>" + (selectedAssignment.type === "essay" ? "Tự luận" : "Trắc nghiệm") + "</strong> • " +
              "Lớp " + CLP.esc(CLP.getClassName(selectedClassId)) + " (" + students.length + " học sinh)" +
            "</p>" +
          "</div>" +
          "<span class='badge " + CLP.getDifficultyBadge(selectedAssignment.difficulty) + "'>" + CLP.esc(selectedAssignment.difficulty) + "</span>" +
        "</div>" +
        "<div class='table-wrap'>" +
          "<table class='data-table'>" +
            "<thead><tr><th>Mã HS</th><th>Học sinh</th><th>Trạng thái</th><th>Điểm số</th><th>Đánh giá của giáo viên</th><th>Thao tác</th></tr></thead>" +
            "<tbody>" + rows + "</tbody>" +
          "</table>" +
        "</div>";
    }

    return (
      "<div class='page-header'>" +
        "<div>" +
          "<h2 class='page-title'>Kết quả & nhận xét theo bài tập</h2>" +
          "<p class='page-desc'>Chọn lớp và bài tập đã giao để xem danh sách học sinh, chấm điểm và viết đánh giá.</p>" +
        "</div>" +
      "</div>" +

      "<section class='card'>" +
        "<div class='toolbar' style='margin-bottom:18px;'>" +
          "<div class='form-group'>" +
            "<label class='form-label' for='teacher-result-class'>1. Chọn lớp học</label>" +
            "<select class='form-control' id='teacher-result-class'>" + classOptions + "</select>" +
          "</div>" +
          "<div class='form-group' style='flex:1; min-width:240px;'>" +
            "<label class='form-label' for='teacher-result-assignment'>2. Chọn bài tập đã giao cho lớp</label>" +
            "<select class='form-control' id='teacher-result-assignment'>" + assignmentOpts + "</select>" +
          "</div>" +
        "</div>" +
        contentHtml +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     4. CHẤM CÔNG THEO THỜI GIAN THẬT & LỊCH TUẦN / THÁNG (CÓ THỂ ĐIỀU CHỈNH)
     -------------------------------------------------------------------------- */
  renderMyAttendance: function (CLP) {
    var teacher = CLP.getDemoTeacher();
    var today = CLP.getTodayInfo();
    var todayEvents = CLP.getTeacherEventsForDate(teacher.id, today.dateObj);
    var todayTeaching = todayEvents.filter(function (e) { return e.kind === "teaching"; });
    var todayTraining = todayEvents.filter(function (e) { return e.kind === "training"; });

    // Thông báo theo thời gian thực số lớp dạy hôm nay
    var notifySummary = todayTeaching.length > 0
      ? "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn có " + todayTeaching.length + " lớp cần dạy" +
        (todayTraining.length ? " và " + todayTraining.length + " lịch tập huấn." : ".")
      : "Hôm nay (" + today.weekdayLabel + ", " + today.display + ") bạn không có lớp giảng dạy nào.";

    var todayHtml = todayTeaching.length
      ? todayTeaching.map(function (ev) {
          var checkinKey = today.iso + "_" + ev.id;
          var checkedTime = CLP.data.attendance.todayCheckins[checkinKey];
          var statusBlock = checkedTime
            ? "<span class='badge badge-success'>Đã chấm công lúc " + CLP.esc(checkedTime) + "</span>"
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
              "<div class='item-card-actions'>" + statusBlock + "</div>" +
            "</div>"
          );
        }).join("")
      : "<div class='empty-state'>Không có buổi dạy nào trong ngày hôm nay. Bạn có thể bấm '+ Thêm / Điều chỉnh lịch' bên dưới để thêm buổi dạy bù.</div>";

    // Lịch tuần hoặc tháng (có thể điều chỉnh)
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
      // Ở chế độ Tháng chỉ hiển thị các ngày có lịch (hoặc hôm nay) để gọn dễ nhìn trên điện thoại & máy tính
      if (calMode === "month" && events.length === 0 && dIso !== today.iso) {
        return;
      }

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

    // Tính công & lương ước tính tháng hiện tại của giáo viên
    var curMonthRecords = (CLP.data.attendance.monthlyRecords[today.monthKey] && CLP.data.attendance.monthlyRecords[today.monthKey][teacher.id]) || [];
    var totalHours = curMonthRecords.reduce(function (sum, item) { return sum + (item.hours || 1.5); }, 0);
    var rate = CLP.data.center.hourlyRate || 50000;
    var estimatedSalary = totalHours * rate;

    var historyRows = CLP.data.attendance.teacherHistory.map(function (h) {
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
          "<h2 class='page-title'>Chấm công & Lịch dạy của tôi</h2>" +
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
          (scheduleRowsHtml || "<div class='empty-state'>Tháng này chưa có lịch dạy hoặc tập huấn nào.</div>") +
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
            "<tbody>" + historyRows + "</tbody>" +
          "</table>" +
        "</div>" +
      "</section>"
    );
  },

  /* --------------------------------------------------------------------------
     XỬ LÝ SỰ KIỆN CHO MÀN HÌNH GIÁO VIÊN
     -------------------------------------------------------------------------- */
  bindEvents: function (container, CLP) {
    var teacher = CLP.getDemoTeacher();

    // 1. Bộ lọc Học liệu (giới hạn môn phụ trách)
    var clsSel = container.querySelector("#filter-mat-class");
    var lesSel = container.querySelector("#filter-mat-lesson");
    var resetMatBtn = container.querySelector("#btn-reset-mat-filter");

    if (clsSel && lesSel) {
      clsSel.addEventListener("change", function () {
        CLP.state.teacherMaterialFilter = { classId: clsSel.value, lesson: "all" };
        CLP.renderCurrent();
      });
      lesSel.addEventListener("change", function () {
        CLP.state.teacherMaterialFilter = { classId: clsSel.value, lesson: lesSel.value };
        CLP.renderCurrent();
      });
    }

    if (resetMatBtn) {
      resetMatBtn.addEventListener("click", function () {
        CLP.state.teacherMaterialFilter = { classId: "all", lesson: "all" };
        CLP.renderCurrent();
      });
    }

    // Xem nội dung học liệu
    container.querySelectorAll("[data-view-material]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var mid = btn.getAttribute("data-view-material");
        var mat = CLP.data.materials.find(function (m) { return m.id === mid; });
        if (!mat) return;

        CLP.openModal(
          mat.title,
          "<div>" +
            "<div class='item-card-meta' style='margin-bottom:14px;'>" +
              "<span class='badge badge-primary'>" + CLP.esc(mat.subject) + "</span>" +
              "<span class='badge badge-gray'>Lớp " + CLP.esc(CLP.getClassName(mat.classId)) + "</span>" +
              "<span>" + CLP.esc(mat.lesson) + "</span>" +
            "</div>" +
            "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:12px;'>Tệp đính kèm mẫu: <strong>" + CLP.esc(mat.fileName) + "</strong></p>" +
            "<div class='quiz-explanation' style='white-space:pre-line; line-height:1.6;'>" + CLP.esc(mat.content) + "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-primary' onclick='window.CLP.closeModal()'>Đóng</button>" +
            "</div>" +
          "</div>"
        );
      });
    });

    // Tải lên học liệu mới (thuộc môn giáo viên phụ trách)
    var btnUpload = container.querySelector("#btn-upload-material");
    if (btnUpload) {
      btnUpload.addEventListener("click", function () {
        var subjectClasses = CLP.data.classes.filter(function (c) {
          return c.subject === teacher.subject && c.branchId === teacher.branchId;
        });
        var classOpts = subjectClasses.map(function (c) {
          return "<option value='" + CLP.esc(c.id) + "'>Lớp " + CLP.esc(c.name) + "</option>";
        }).join("");

        CLP.openModal(
          "Tải lên học liệu môn " + teacher.subject,
          "<form id='modal-form-upload'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Môn học phụ trách</label>" +
              "<input class='form-control' type='text' value='" + CLP.esc(teacher.subject) + "' disabled />" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Lớp học</label>" +
              "<select class='form-control' id='up-class'>" + classOpts + "</select>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Bài học / Chuyên đề</label>" +
              "<input class='form-control' type='text' id='up-lesson' placeholder='VD: Chuyên đề 2: Hình học vuông' required />" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Tên bài giảng / tài liệu</label>" +
              "<input class='form-control' type='text' id='up-title' placeholder='VD: Bài 5: Ứng dụng tỉ số lượng giác' required />" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Tên file giả lập</label>" +
              "<input class='form-control' type='text' id='up-filename' placeholder='VD: Toan9A_Bai5_LuongGiac.pdf' required />" +
            "</div>" +
            "<div class='form-group'>" +
              "<label class='form-label'>Nội dung tóm tắt bài học</label>" +
              "<textarea class='form-control' id='up-content' placeholder='Nhập tóm tắt kiến thức trọng tâm...'></textarea>" +
            "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Thêm vào danh sách</button>" +
            "</div>" +
          "</form>"
        );

        document.getElementById("modal-form-upload").addEventListener("submit", function (e) {
          e.preventDefault();
          CLP.data.materials.unshift({
            id: "HL" + Date.now(),
            title: document.getElementById("up-title").value.trim(),
            subject: teacher.subject,
            classId: document.getElementById("up-class").value,
            lesson: document.getElementById("up-lesson").value.trim(),
            fileName: document.getElementById("up-filename").value.trim(),
            createdAt: CLP.getTodayDateStr(),
            teacherId: teacher.id,
            content: document.getElementById("up-content").value.trim() || "Tài liệu môn " + teacher.subject + " do giáo viên tải lên."
          });

          CLP.closeModal();
          CLP.showToast("Đã tải lên học liệu mới cho môn " + teacher.subject + ".");
          CLP.renderCurrent();
        });
      });
    }

    // 2. Bộ lọc Bài tập
    var assType = container.querySelector("#filter-ass-type");
    var assTopic = container.querySelector("#filter-ass-topic");
    var assDiff = container.querySelector("#filter-ass-diff");
    var assClass = container.querySelector("#filter-ass-class");
    var resetAssBtn = container.querySelector("#btn-reset-ass-filter");

    if (assType && assTopic && assDiff && assClass) {
      var updateAssFilter = function () {
        CLP.state.teacherAssignmentFilter = {
          type: assType.value,
          topic: assTopic.value,
          difficulty: assDiff.value,
          classId: assClass.value
        };
        CLP.renderCurrent();
      };
      assType.addEventListener("change", updateAssFilter);
      assTopic.addEventListener("change", updateAssFilter);
      assDiff.addEventListener("change", updateAssFilter);
      assClass.addEventListener("change", updateAssFilter);
    }

    if (resetAssBtn) {
      resetAssBtn.addEventListener("click", function () {
        CLP.state.teacherAssignmentFilter = { classId: "all", topic: "all", difficulty: "all", type: "all" };
        CLP.renderCurrent();
      });
    }

    // Thêm / Up thêm bài tập (linh hoạt Trắc nghiệm & Tự luận)
    var btnAddAss = container.querySelector("#btn-add-assignment");
    if (btnAddAss) {
      btnAddAss.addEventListener("click", function () {
        var subjectClasses = CLP.data.classes.filter(function (c) {
          return c.subject === teacher.subject && c.branchId === teacher.branchId;
        });
        var classCheckboxes = subjectClasses.map(function (c) {
          return (
            "<label class='quiz-option' style='padding:7px 10px;'>" +
              "<input type='checkbox' name='new-ass-cls' value='" + CLP.esc(c.id) + "' />" +
              "<span>Lớp " + CLP.esc(c.name) + "</span>" +
            "</label>"
          );
        }).join("");

        function buildQuestionBlock(idx) {
          return (
            "<div class='question-builder-box' data-q-block='" + idx + "'>" +
              "<div style='font-weight:600; font-size:13px; margin-bottom:8px;'>Câu hỏi " + (idx + 1) + "</div>" +
              "<input class='form-control q-text' type='text' placeholder='Nhập nội dung câu hỏi...' style='margin-bottom:8px;' />" +
              "<div style='display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:6px; margin-bottom:8px;'>" +
                "<input class='form-control q-opt-0' type='text' placeholder='Đáp án A' />" +
                "<input class='form-control q-opt-1' type='text' placeholder='Đáp án B' />" +
                "<input class='form-control q-opt-2' type='text' placeholder='Đáp án C' />" +
                "<input class='form-control q-opt-3' type='text' placeholder='Đáp án D' />" +
              "</div>" +
              "<div style='display:grid; grid-template-columns:130px 1fr; gap:8px;'>" +
                "<select class='form-control q-correct'>" +
                  "<option value='0'>Đúng: A</option>" +
                  "<option value='1'>Đúng: B</option>" +
                  "<option value='2'>Đúng: C</option>" +
                  "<option value='3'>Đúng: D</option>" +
                "</select>" +
                "<input class='form-control q-exp' type='text' placeholder='Lời giải ngắn gọn...' />" +
              "</div>" +
            "</div>"
          );
        }

        CLP.openModal(
          "Thêm / Up bài tập mới (Môn " + teacher.subject + ")",
          "<form id='modal-form-add-ass'>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Hình thức bài tập</label>" +
              "<select class='form-control' id='new-ass-type'>" +
                "<option value='quiz'>Trắc nghiệm (tạo câu hỏi online)</option>" +
                "<option value='essay'>Tự luận (up file đề bài / yêu cầu viết)</option>" +
              "</select>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Tên bộ bài tập</label>" +
              "<input class='form-control' type='text' id='new-ass-title' placeholder='VD: Luyện tập hệ thức Vi-ét' required />" +
            "</div>" +
            "<div style='display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:10px; margin-bottom:12px;'>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Dạng bài</label>" +
                "<input class='form-control' type='text' id='new-ass-topic' placeholder='VD: Đại số' value='Đại số' required />" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Mức độ khó</label>" +
                "<select class='form-control' id='new-ass-diff'>" +
                  "<option value='Dễ'>Dễ</option>" +
                  "<option value='Trung bình' selected>Trung bình</option>" +
                  "<option value='Khó'>Khó</option>" +
                "</select>" +
              "</div>" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label'>Giao ngay cho lớp (tùy chọn)</label>" +
              "<div style='display:flex; gap:8px; flex-wrap:wrap;'>" + classCheckboxes + "</div>" +
            "</div>" +

            "<div id='wrap-quiz-builder'>" +
              "<div style='display:flex; align-items:center; justify-content:space-between; margin-bottom:8px;'>" +
                "<span class='form-label' style='margin:0;'>Danh sách câu hỏi trắc nghiệm</span>" +
                "<button type='button' class='btn btn-outline btn-sm' id='btn-add-q-row'>+ Thêm câu hỏi</button>" +
              "</div>" +
              "<div id='q-builder-list'>" + buildQuestionBlock(0) + "</div>" +
            "</div>" +

            "<div id='wrap-essay-builder' class='hidden'>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Tên file đề bài đính kèm (giả lập)</label>" +
                "<input class='form-control' type='text' id='new-ass-file' placeholder='VD: DeTuLuan_Toan9A.pdf' />" +
              "</div>" +
              "<div class='form-group' style='margin-bottom:12px;'>" +
                "<label class='form-label'>Đề bài / Yêu cầu tự luận</label>" +
                "<textarea class='form-control' id='new-ass-prompt' placeholder='Nhập nội dung đề bài tự luận cho học sinh...'></textarea>" +
              "</div>" +
              "<div class='form-group'>" +
                "<label class='form-label'>Hướng dẫn giải / Đáp án tham khảo</label>" +
                "<textarea class='form-control' id='new-ass-solution' placeholder='Nhập hướng dẫn chấm hoặc đáp án mẫu...'></textarea>" +
              "</div>" +
            "</div>" +

            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Lưu bài tập</button>" +
            "</div>" +
          "</form>"
        );

        var typeSel = document.getElementById("new-ass-type");
        var wrapQuiz = document.getElementById("wrap-quiz-builder");
        var wrapEssay = document.getElementById("wrap-essay-builder");
        typeSel.addEventListener("change", function () {
          var isEssay = typeSel.value === "essay";
          wrapQuiz.classList.toggle("hidden", isEssay);
          wrapEssay.classList.toggle("hidden", !isEssay);
        });

        var qCount = 1;
        document.getElementById("btn-add-q-row").addEventListener("click", function () {
          var list = document.getElementById("q-builder-list");
          list.insertAdjacentHTML("beforeend", buildQuestionBlock(qCount));
          qCount++;
        });

        document.getElementById("modal-form-add-ass").addEventListener("submit", function (e) {
          e.preventDefault();
          var assTypeVal = typeSel.value;
          var title = document.getElementById("new-ass-title").value.trim();
          var topic = document.getElementById("new-ass-topic").value.trim() || "Tổng hợp";
          var diff = document.getElementById("new-ass-diff").value;
          if (!title) return;

          var assignedIds = [];
          document.querySelectorAll("input[name='new-ass-cls']:checked").forEach(function (cb) {
            assignedIds.push(cb.value);
          });

          var newItem = {
            id: "BT" + Date.now(),
            type: assTypeVal,
            title: title,
            subject: teacher.subject,
            topic: topic,
            difficulty: diff,
            assignedClassIds: assignedIds,
            isExtraPractice: true,
            dueDate: CLP.getTodayDateStr(),
            questions: []
          };

          if (assTypeVal === "quiz") {
            var blocks = document.querySelectorAll("[data-q-block]");
            blocks.forEach(function (blk) {
              var qText = blk.querySelector(".q-text").value.trim();
              if (!qText) return;
              newItem.questions.push({
                q: qText,
                options: [
                  blk.querySelector(".q-opt-0").value.trim() || "Phương án A",
                  blk.querySelector(".q-opt-1").value.trim() || "Phương án B",
                  blk.querySelector(".q-opt-2").value.trim() || "Phương án C",
                  blk.querySelector(".q-opt-3").value.trim() || "Phương án D"
                ],
                correctIndex: parseInt(blk.querySelector(".q-correct").value, 10) || 0,
                explanation: blk.querySelector(".q-exp").value.trim() || "Theo hướng dẫn của giáo viên."
              });
            });
            if (!newItem.questions.length) {
              CLP.showToast("Vui lòng nhập ít nhất 1 câu hỏi trắc nghiệm.");
              return;
            }
          } else {
            newItem.fileName = document.getElementById("new-ass-file").value.trim() || "BaiTapTuLuan.pdf";
            newItem.essayPrompt = document.getElementById("new-ass-prompt").value.trim() || "Xem chi tiết đề bài trong tệp đính kèm.";
            newItem.essaySolution = document.getElementById("new-ass-solution").value.trim() || "Giáo viên chấm trực tiếp theo bài nộp của học sinh.";
          }

          CLP.data.assignments.unshift(newItem);
          CLP.closeModal();
          CLP.showToast("Đã thêm bộ bài tập mới vào danh sách.");
          CLP.renderCurrent();
        });
      });
    }

    // Xem chi tiết bài tập (trắc nghiệm hoặc tự luận)
    container.querySelectorAll("[data-view-assignment]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var aid = btn.getAttribute("data-view-assignment");
        var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
        if (!a) return;

        var bodyHtml = "";
        if (a.type === "essay") {
          bodyHtml =
            "<div class='quiz-question'>" +
              "<div class='quiz-q-title'>Đề bài tự luận</div>" +
              "<p style='white-space:pre-line; margin-bottom:10px;'>" + CLP.esc(a.essayPrompt) + "</p>" +
              (a.fileName ? "<p style='font-size:13px; color:var(--color-text-light);'>Tệp đính kèm: <strong>" + CLP.esc(a.fileName) + "</strong></p>" : "") +
              "<div class='quiz-explanation' style='white-space:pre-line;'><strong>Hướng dẫn chấm / Lời giải:</strong>\n" + CLP.esc(a.essaySolution) + "</div>" +
            "</div>";
        } else {
          var letters = ["A", "B", "C", "D"];
          bodyHtml = a.questions.map(function (q, idx) {
            var optsHtml = q.options.map(function (opt, oIdx) {
              var isRight = oIdx === q.correctIndex;
              return (
                "<div class='quiz-option" + (isRight ? " opt-correct" : "") + "'>" +
                  "<strong>" + letters[oIdx] + ".</strong> " + CLP.esc(opt) +
                  (isRight ? " <span class='badge badge-success' style='margin-left:auto;'>Đáp án đúng</span>" : "") +
                "</div>"
              );
            }).join("");

            return (
              "<div class='quiz-question'>" +
                "<div class='quiz-q-title'>Câu " + (idx + 1) + ": " + CLP.esc(q.q) + "</div>" +
                "<div class='quiz-options'>" + optsHtml + "</div>" +
                "<div class='quiz-explanation'><strong>Lời giải:</strong> " + CLP.esc(q.explanation) + "</div>" +
              "</div>"
            );
          }).join("");
        }

        CLP.openModal(
          a.title,
          "<div class='item-card-meta' style='margin-bottom:14px;'>" +
            "<span class='badge badge-primary'>" + CLP.esc(a.subject) + "</span>" +
            "<span class='badge badge-gray'>Dạng bài: " + CLP.esc(a.topic) + "</span>" +
            "<span class='badge " + CLP.getDifficultyBadge(a.difficulty) + "'>" + CLP.esc(a.difficulty) + "</span>" +
          "</div>" +
          bodyHtml +
          "<div class='form-actions'>" +
            "<button type='button' class='btn btn-primary' onclick='window.CLP.closeModal()'>Đóng</button>" +
          "</div>"
        );
      });
    });

    // Giao bài tập cho lớp
    container.querySelectorAll("[data-assign-class]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var aid = btn.getAttribute("data-assign-class");
        var a = CLP.data.assignments.find(function (item) { return item.id === aid; });
        if (!a) return;

        var subjectClasses = CLP.data.classes.filter(function (c) {
          return c.subject === teacher.subject && c.branchId === teacher.branchId;
        });

        var checks = subjectClasses.map(function (c) {
          var checked = a.assignedClassIds.indexOf(c.id) !== -1 ? " checked" : "";
          return (
            "<label class='quiz-option'>" +
              "<input type='checkbox' name='assign-cls' value='" + CLP.esc(c.id) + "'" + checked + " />" +
              "<span><strong>Lớp " + CLP.esc(c.name) + "</strong> – Môn " + CLP.esc(c.subject) + "</span>" +
            "</label>"
          );
        }).join("");

        CLP.openModal(
          "Giao bài tập cho lớp",
          "<form id='modal-form-assign'>" +
            "<p style='margin-bottom:12px;'>Chọn các lớp sẽ nhận bộ bài tập: <strong>" + CLP.esc(a.title) + "</strong></p>" +
            "<div class='quiz-options'>" + checks + "</div>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Lưu giao bài</button>" +
            "</div>" +
          "</form>"
        );

        document.getElementById("modal-form-assign").addEventListener("submit", function (e) {
          e.preventDefault();
          var selected = [];
          document.querySelectorAll("input[name='assign-cls']:checked").forEach(function (cb) {
            selected.push(cb.value);
          });
          // Giữ lại các lớp chi nhánh khác nếu có, cập nhật lớp chi nhánh hiện tại
          var otherIds = a.assignedClassIds.filter(function (cid) {
            return !subjectClasses.some(function (sc) { return sc.id === cid; });
          });
          a.assignedClassIds = otherIds.concat(selected);
          CLP.closeModal();
          CLP.showToast("Đã cập nhật lớp được giao bài tập.");
          CLP.renderCurrent();
        });
      });
    });

    // 3. Kết quả & nhận xét theo bài tập được giao
    var resClassSel = container.querySelector("#teacher-result-class");
    var resAssSel = container.querySelector("#teacher-result-assignment");
    if (resClassSel) {
      resClassSel.addEventListener("change", function () {
        CLP.state.teacherResultClassId = resClassSel.value;
        CLP.state.teacherResultAssignmentId = null;
        CLP.renderCurrent();
      });
    }
    if (resAssSel) {
      resAssSel.addEventListener("change", function () {
        CLP.state.teacherResultAssignmentId = resAssSel.value;
        CLP.renderCurrent();
      });
    }

    // Chấm điểm & viết đánh giá cho từng học sinh ở bài tập đã chọn
    container.querySelectorAll("[data-grade-student]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var sid = btn.getAttribute("data-grade-student");
        var aid = CLP.state.teacherResultAssignmentId;
        var st = CLP.data.students.find(function (s) { return s.id === sid; });
        var ass = CLP.data.assignments.find(function (a) { return a.id === aid; });
        if (!st || !ass) return;

        var sub = CLP.getSubmission(sid, aid);
        var currentScore = sub && typeof sub.score === "number" ? sub.score : "";
        var currentComment = sub && sub.teacherComment ? sub.teacherComment : "";

        var previewSubmission = "";
        if (sub && ass.type === "essay" && sub.essayAnswer) {
          previewSubmission = "<div class='quiz-explanation' style='margin-bottom:12px;'><strong>Bài làm tự luận của học sinh:</strong><br/>" + CLP.esc(sub.essayAnswer) + "</div>";
        } else if (sub && ass.type !== "essay") {
          previewSubmission = "<p style='font-size:13px; color:var(--color-text-muted); margin-bottom:12px;'>Học sinh đã làm trắc nghiệm: đúng <strong>" + sub.correctCount + "/" + sub.totalCount + " câu</strong>.</p>";
        } else {
          previewSubmission = "<p style='font-size:13px; color:var(--color-text-light); margin-bottom:12px;'>Học sinh chưa nộp bài online (giáo viên vẫn có thể nhập điểm chấm trực tiếp trên lớp).</p>";
        }

        CLP.openModal(
          "Chấm điểm & Đánh giá: " + st.name,
          "<form id='modal-form-grade'>" +
            "<p style='font-size:13px; color:var(--color-text-muted); margin-bottom:10px;'>Bài tập: <strong>" + CLP.esc(ass.title) + "</strong></p>" +
            previewSubmission +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='grade-score'>Điểm số (thang 10)</label>" +
              "<input class='form-control' type='number' min='0' max='10' step='0.5' id='grade-score' value='" + currentScore + "' placeholder='VD: 8.5' required />" +
            "</div>" +
            "<div class='form-group' style='margin-bottom:12px;'>" +
              "<label class='form-label' for='grade-comment'>Đánh giá / Nhận xét của giáo viên</label>" +
              "<textarea class='form-control' id='grade-comment' placeholder='Ghi nhận xét về bài làm của học sinh...' required>" + CLP.esc(currentComment) + "</textarea>" +
            "</div>" +
            "<label class='quiz-option' style='margin-bottom:12px; padding:8px 10px;'>" +
              "<input type='checkbox' id='grade-sync-parent' checked />" +
              "<span style='font-size:13px;'>Đồng thời gửi nhận xét này sang mục theo dõi của Phụ huynh</span>" +
            "</label>" +
            "<div class='form-actions'>" +
              "<button type='button' class='btn btn-outline' onclick='window.CLP.closeModal()'>Hủy</button>" +
              "<button type='submit' class='btn btn-primary'>Lưu điểm & đánh giá</button>" +
            "</div>" +
          "</form>"
        );

        document.getElementById("modal-form-grade").addEventListener("submit", function (e) {
          e.preventDefault();
          var scoreVal = parseFloat(document.getElementById("grade-score").value);
          var commentVal = document.getElementById("grade-comment").value.trim();
          var syncParent = document.getElementById("grade-sync-parent").checked;
          if (isNaN(scoreVal) || scoreVal < 0 || scoreVal > 10) return;

          if (sub) {
            sub.score = scoreVal;
            sub.teacherComment = commentVal;
          } else {
            CLP.data.studentSubmissions.push({
              id: "SUB" + Date.now(),
              studentId: sid,
              assignmentId: aid,
              date: CLP.getTodayDateStr(),
              score: scoreVal,
              correctCount: 0,
              totalCount: ass.questions.length,
              answers: [],
              essayAnswer: "",
              teacherComment: commentVal
            });
          }

          if (syncParent && commentVal) {
            CLP.data.teacherNotes.unshift({
              id: "NX" + Date.now(),
              studentId: sid,
              teacherId: teacher.id,
              date: CLP.getTodayDateStr(),
              content: "[" + ass.title + " – " + scoreVal.toFixed(1) + "đ] " + commentVal
            });
          }

          CLP.closeModal();
          CLP.showToast("Đã lưu điểm và đánh giá cho em " + st.name + ".");
          CLP.renderCurrent();
        });
      });
    });

    // 4. Chấm công buổi dạy hôm nay theo thời gian thật
    container.querySelectorAll("[data-checkin-ev]").forEach(function (btn) {
      btn.addEventListener("click", function () {
        var evId = btn.getAttribute("data-checkin-ev");
        var today = CLP.getTodayInfo();
        var todayEvents = CLP.getTeacherEventsForDate(teacher.id, today.dateObj);
        var ev = todayEvents.find(function (item) { return item.id === evId; });
        if (!ev) return;

        var checkinKey = today.iso + "_" + ev.id;
        if (CLP.data.attendance.todayCheckins[checkinKey]) return;

        CLP.data.attendance.todayCheckins[checkinKey] = today.timeStr;

        // Ghi vào lịch sử chi tiết của giáo viên
        CLP.data.attendance.teacherHistory.unshift({
          date: today.display,
          className: CLP.getClassName(ev.classId),
          timeSlot: ev.timeSlot,
          hours: ev.hours,
          checkedInTime: today.timeStr
        });

        // Đồng bộ vào bảng công & tính lương của Quản lý trong tháng hiện tại
        var monthObj = CLP.data.attendance.months.find(function (m) { return m.key === today.monthKey; });
        if (monthObj && monthObj.sampleDays.indexOf(today.shortDate) === -1) {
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
          hours: ev.hours
        });

        CLP.showToast("Đã chấm công lớp " + CLP.getClassName(ev.classId) + " (" + ev.hours + " giờ) lúc " + today.timeStr + ".");
        CLP.renderCurrent();
      });
    });

    // Điều khiển lịch tuần / tháng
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

    // Thêm buổi dạy mới vào lịch tuần/tháng
    var btnAddSched = container.querySelector("#btn-add-schedule");
    if (btnAddSched) {
      btnAddSched.addEventListener("click", function () {
        var myClasses = CLP.data.classes.filter(function (c) {
          return c.teacherId === teacher.id || (c.branchId === teacher.branchId && c.subject === teacher.subject);
        });
        var classOpts = myClasses.map(function (c) {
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
          CLP.closeModal();
          CLP.showToast("Đã thêm buổi dạy vào lịch cá nhân.");
          CLP.renderCurrent();
        });
      });
    }

    // Điều chỉnh một buổi dạy sẵn có trong lịch tuần/tháng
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

          CLP.closeModal();
          CLP.showToast(cancelled ? "Đã hủy buổi dạy trong lịch." : "Đã lưu điều chỉnh lịch dạy.");
          CLP.renderCurrent();
        });
      });
    });
  }
};
