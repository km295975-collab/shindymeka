(function () {
  "use strict";

  // ===== إعدادات الورشة =====
  var OPEN_HOUR = 11;        // الفتح 11 الصبح
  var CLOSE_HOUR = 22;       // القفل 10 بالليل
  var SLOT_MINUTES = 60;     // مدة كل ميعاد
  var CLOSED_WEEKDAY = 0;    // الأحد إجازة (0 = الأحد)
  var WHATSAPP_NUMBER = "201022664020";
  var TZ = "Africa/Cairo";
  var STORAGE_KEY = "shindy_meka_bookings";
  // ==========================

  var form = document.getElementById("book");
  var dateInput = document.getElementById("date");
  var timeSelect = document.getElementById("time");
  var modal = document.getElementById("modal");
  var modalText = document.getElementById("modalText");
  var DAYS = ["Sunday","Monday","Tuesday","Wednesday","Thursday","Friday","Saturday"];

  function pad(n) { return String(n).padStart(2, "0"); }

  // الوقت الحالي بتوقيت القاهرة
  function cairoNow() {
    var p = {};
    new Intl.DateTimeFormat("en-US", { timeZone: TZ, year: "numeric", month: "2-digit", day: "2-digit",
      hour: "2-digit", minute: "2-digit", weekday: "long", hourCycle: "h23" })
      .formatToParts(new Date()).forEach(function (x) { p[x.type] = x.value; });
    return { iso: p.year + "-" + p.month + "-" + p.day, minutes: (+p.hour) * 60 + (+p.minute), weekday: DAYS.indexOf(p.weekday) };
  }

  // 13:00 -> 1:00 م
  function label12(h, m) {
    return ((h % 12) || 12) + ":" + pad(m) + " " + (h < 12 ? "ص" : "م");
  }

  document.getElementById("year").textContent = new Date().getFullYear();

  // ===== القائمة على الموبايل =====
  var menuBtn = document.getElementById("menuBtn");
  var nav = document.getElementById("nav");
  menuBtn.addEventListener("click", function () {
    var open = nav.classList.toggle("open");
    menuBtn.setAttribute("aria-expanded", open);
  });
  nav.addEventListener("click", function (e) {
    if (e.target.tagName === "A") { nav.classList.remove("open"); menuBtn.setAttribute("aria-expanded", "false"); }
  });

  // ===== حالة الفتح دلوقتي =====
  function updateStatus() {
    var n = cairoNow(), box = document.getElementById("status"), txt = document.getElementById("statusText");
    var t = n.minutes, open = n.weekday !== CLOSED_WEEKDAY && t >= OPEN_HOUR * 60 && t < CLOSE_HOUR * 60;
    var msg;
    if (open) msg = "مفتوحين دلوقتي، لحد 10 بالليل";
    else if (n.weekday === CLOSED_WEEKDAY) msg = "النهارده الأحد إجازة، بنفتح بكرة 11 الصبح";
    else if (t < OPEN_HOUR * 60) msg = "مقفولين دلوقتي، بنفتح النهارده 11 الصبح";
    else if ((n.weekday + 1) % 7 === CLOSED_WEEKDAY) msg = "مقفولين دلوقتي، بنفتح الاتنين 11 الصبح";
    else msg = "مقفولين دلوقتي، بنفتح بكرة 11 الصبح";
    box.className = "status " + (open ? "open" : "closed");
    txt.textContent = msg;
  }
  updateStatus();
  setInterval(updateStatus, 60000);

  // ===== التخزين =====
  function getBookings() { try { return JSON.parse(localStorage.getItem(STORAGE_KEY)) || []; } catch (e) { return []; } }
  function saveBookings(l) { try { localStorage.setItem(STORAGE_KEY, JSON.stringify(l)); } catch (e) {} }

  dateInput.min = cairoNow().iso;

  // ===== المواعيد المتاحة =====
  function buildSlots() {
    var chosen = dateInput.value;
    timeSelect.innerHTML = '<option value="">اختار الساعة</option>';
    setError("date", "");
    if (!chosen) return;

    var day = new Date(chosen + "T00:00:00").getDay();
    if (day === CLOSED_WEEKDAY) {
      setError("date", "الأحد إجازة، اختار يوم تاني");
      return;
    }

    var taken = getBookings().filter(function (b) { return b.date === chosen; }).map(function (b) { return b.time; });
    var now = cairoNow(), isToday = chosen === now.iso, count = 0;

    for (var m = OPEN_HOUR * 60; m + SLOT_MINUTES <= CLOSE_HOUR * 60; m += SLOT_MINUTES) {
      var h = Math.floor(m / 60), mm = m % 60;
      var opt = document.createElement("option");
      opt.value = pad(h) + ":" + pad(mm);
      opt.textContent = label12(h, mm);
      if (taken.indexOf(opt.value) !== -1) { opt.disabled = true; opt.textContent += " (محجوز)"; }
      else if (isToday && m <= now.minutes) { opt.disabled = true; opt.textContent += " (عدّى)"; }
      else count++;
      timeSelect.appendChild(opt);
    }
    if (!count) setError("time", "مفيش مواعيد فاضية في اليوم ده، اختار يوم تاني");
    else setError("time", "");
  }
  dateInput.addEventListener("change", buildSlots);

  // ===== التحقق =====
  function setError(name, msg) {
    var field = form.elements[name].closest(".field");
    field.classList.toggle("invalid", !!msg);
    form.querySelector('.error[data-for="' + name + '"]').textContent = msg || "";
  }

  function validate() {
    var ok = true, v = function (n) { return form.elements[n].value.trim(); };
    var sunday = v("date") && new Date(v("date") + "T00:00:00").getDay() === CLOSED_WEEKDAY;
    var checks = [
      ["name", v("name").length >= 2, "اكتب اسمك"],
      ["phone", /^(\+?20)?0?1[0125][0-9]{8}$/.test(v("phone").replace(/[\s-]/g, "")), "اكتب رقم موبايل صح (مثال: 01012345678)"],
      ["brand", !!v("brand"), "اختار ماركة العربية"],
      ["service", !!v("service"), "اختار الخدمة"],
      ["date", !!v("date") && !sunday, sunday ? "الأحد إجازة، اختار يوم تاني" : "اختار اليوم"],
      ["time", !!v("time"), "اختار الساعة"]
    ];
    checks.forEach(function (c) { setError(c[0], c[1] ? "" : c[2]); if (!c[1]) ok = false; });
    return ok;
  }

  // ===== إرسال الحجز =====
  form.addEventListener("submit", function (e) {
    e.preventDefault();
    if (!validate()) return;

    var timeLabel = timeSelect.options[timeSelect.selectedIndex].textContent;
    var data = {
      name: form.name.value.trim(), phone: form.phone.value.trim(), brand: form.brand.value,
      model: form.model.value.trim(), service: form.service.value, date: form.date.value,
      time: form.time.value, notes: form.notes.value.trim(), createdAt: new Date().toISOString()
    };

    var list = getBookings();
    if (list.some(function (b) { return b.date === data.date && b.time === data.time; })) {
      setError("time", "الميعاد ده اتحجز حالاً، اختار ساعة تانية");
      buildSlots();
      return;
    }

    var btn = form.querySelector('button[type="submit"]');
    btn.classList.add("loading"); btn.disabled = true;

    setTimeout(function () {
      list.push(data); saveBookings(list);
      btn.classList.remove("loading"); btn.disabled = false;

      modalText.textContent = "شكراً يا " + data.name + "\n" + data.service + " - " + data.brand + "\n" +
        data.date + " الساعة " + timeLabel + "\nهنكلمك نأكد الميعاد.";
      modal.hidden = false;
      document.getElementById("modalClose").focus();

      if (WHATSAPP_NUMBER) {
        var msg = "حجز جديد\nالاسم: " + data.name + "\nالموبايل: " + data.phone +
          "\nالعربية: " + data.brand + " " + data.model + "\nالخدمة: " + data.service +
          "\nالميعاد: " + data.date + " الساعة " + timeLabel + (data.notes ? "\nالعطل: " + data.notes : "");
        window.open("https://wa.me/" + WHATSAPP_NUMBER + "?text=" + encodeURIComponent(msg), "_blank");
      }
      form.reset();
      timeSelect.innerHTML = '<option value="">اختار الساعة</option>';
    }, 700);
  });

  document.getElementById("modalClose").addEventListener("click", function () { modal.hidden = true; });
  modal.addEventListener("click", function (e) { if (e.target === modal) modal.hidden = true; });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape") modal.hidden = true; });

  // ===== أنيميشن الظهور وقت السكرول =====
  var header = document.getElementById("header");
  window.addEventListener("scroll", function () { header.classList.toggle("scrolled", window.scrollY > 10); }, { passive: true });

  var targets = document.querySelectorAll(".section-title, .section-sub, .services article, .brands li, .steps li, .contact-grid > *");
  if ("IntersectionObserver" in window && !window.matchMedia("(prefers-reduced-motion: reduce)").matches) {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (en) { if (en.isIntersecting) { en.target.classList.add("in"); io.unobserve(en.target); } });
    }, { threshold: 0.15 });
    targets.forEach(function (el, i) {
      el.classList.add("reveal");
      el.style.setProperty("--d", ((i % 4) * 0.08) + "s");
      io.observe(el);
    });
  }
})();
