(function () {
  "use strict";

  // ===== إعدادات يمكنك تعديلها =====
  var OPEN_HOUR = 9;      // بداية الدوام
  var CLOSE_HOUR = 21;    // نهاية الدوام
  var SLOT_MINUTES = 60;  // مدة كل موعد
  var CLOSED_WEEKDAY = -1; // يوم الإجازة: 0=الأحد ... 5=الجمعة، -1 = لا يوجد
  var WHATSAPP_NUMBER = "201022664020"; // رقم واتساب الورشة (بصيغة دولية) لاستلام تفاصيل كل حجز
  var STORAGE_KEY = "shindy_meka_bookings";
  // ==================================

  var form = document.getElementById("book");
  var dateInput = document.getElementById("date");
  var timeSelect = document.getElementById("time");
  var modal = document.getElementById("modal");
  var modalText = document.getElementById("modalText");

  document.getElementById("year").textContent = new Date().getFullYear();

  // القائمة على الجوال
  var menuBtn = document.getElementById("menuBtn");
  var nav = document.getElementById("nav");
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") {
      nav.classList.remove("open");
      menuBtn.setAttribute("aria-expanded", "false");
    }
  });

  // التخزين
  function getBookings() {
    try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; }
    catch (e) { return []; }
  }
  function saveBookings(list) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(list)); } catch (e) {}
  }

  // التاريخ: من اليوم فصاعداً
  function todayISO() {
    var d = new Date();
    d.setMinutes(d.getMinutes() - d.getTimezoneOffset());
    return d.toISOString().slice(0, 10);
  }
  dateInput.min = todayISO();

  function pad(n) { return String(n).padStart(2, "0"); }

  function buildSlots() {
    var chosen = dateInput.value;
    timeSelect.innerHTML = '<option value="">اختر الوقت</option>';
    if (!chosen) return;

    var day = new Date(chosen + "T00:00:00").getDay();
    if (day === CLOSED_WEEKDAY) {
      timeSelect.innerHTML = '<option value="">هذا اليوم إجازة</option>';
      return;
    }

    var taken = getBookings()
      .filter(function (b) { return b.date === chosen; })
      .map(function (b) { return b.time; });

    var now = new Date();
    var isToday = chosen === todayISO();

    for (var m = OPEN_HOUR * 60; m + SLOT_MINUTES <= CLOSE_HOUR * 60; m += SLOT_MINUTES) {
      var label = pad(Math.floor(m / 60)) + ":" + pad(m % 60);
      var past = isToday && m <= now.getHours() * 60 + now.getMinutes();
      var opt = document.createElement("option");
      opt.value = label;
      opt.textContent = label;
      if (taken.indexOf(label) !== -1) { opt.disabled = true; opt.textContent += " (محجوز)"; }
      else if (past) { opt.disabled = true; opt.textContent += " (انتهى)"; }
      timeSelect.appendChild(opt);
    }
  }
  dateInput.addEventListener("change", buildSlots);

  // التحقق
  function setError(name, msg) {
    var field = form.elements[name].closest(".field");
    field.classList.toggle("invalid", !!msg);
    form.querySelector('.error[data-for="' + name + '"]').textContent = msg || "";
  }

  function validate() {
    var ok = true;
    var v = function (n) { return form.elements[n].value.trim(); };

    var checks = [
      ["name", v("name").length >= 2, "اكتب اسمك"],
      ["phone", /^[+]?[0-9\s-]{8,15}$/.test(v("phone")), "اكتب رقم جوال صحيح"],
      ["brand", !!v("brand"), "اختر ماركة السيارة"],
      ["service", !!v("service"), "اختر نوع الخدمة"],
      ["date", !!v("date"), "اختر التاريخ"],
      ["time", !!v("time"), "اختر الوقت"]
    ];
    checks.forEach(function (c) {
      setError(c[0], c[1] ? "" : c[2]);
      if (!c[1]) ok = false;
    });
    return ok;
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) return;

    var data = {
      name: form.name.value.trim(),
      phone: form.phone.value.trim(),
      brand: form.brand.value,
      model: form.model.value.trim(),
      service: form.service.value,
      date: form.date.value,
      time: form.time.value,
      notes: form.notes.value.trim(),
      createdAt: new Date().toISOString()
    };

    var list = getBookings();
    if (list.some(function (b) { return b.date === data.date && b.time === data.time; })) {
      setError("time", "هذا الموعد حُجز للتو، اختر وقتاً آخر");
      buildSlots();
      return;
    }
    list.push(data);
    saveBookings(list);

    modalText.textContent =
      "شكراً " + data.name + "\n" +
      data.service + " — " + data.brand + "\n" +
      data.date + " الساعة " + data.time + "\n" +
      "سنتصل بك لتأكيد الموعد.";
    modal.hidden = false;
    document.getElementById("modalClose").focus();

    if (WHATSAPP_NUMBER) {
      var msg = "حجز جديد\nالاسم: " + data.name + "\nالجوال: " + data.phone +
        "\nالسيارة: " + data.brand + " " + data.model +
        "\nالخدمة: " + data.service +
        "\nالموعد: " + data.date + " " + data.time +
        (data.notes ? "\nالعطل: " + data.notes : "");
      window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(msg), "_blank");
    }

    form.reset();
    timeSelect.innerHTML = '<option value="">اختر الوقت</option>';
  });

  document.getElementById("modalClose").addEventListener("click", function () { modal.hidden = true; });
  modal.addEventListener("click", function (e) { if (e.target === modal) modal.hidden = true; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") modal.hidden = true; });
})();
