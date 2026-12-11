/* ==========================================================================
   VFORGE 포트폴리오 — main.js
   테마 전환 · 내비게이션 · 견적 계산기 · 포트폴리오 필터/라이트박스 · 문의 문구 생성
   ========================================================================== */
(function () {
  "use strict";

  var KAKAO_URL = "https://pf.kakao.com/_xnCrxeX/chat";
  var won = new Intl.NumberFormat("ko-KR");

  /* ---------- 테마 ---------- */
  var root = document.documentElement;
  var themeToggle = document.getElementById("themeToggle");
  var THEME_KEY = "vforge-theme";

  function applyTheme(theme) {
    root.setAttribute("data-theme", theme);
    if (themeToggle) {
      var isDark = theme === "dark";
      themeToggle.setAttribute("aria-label", isDark ? "라이트 모드로 전환" : "다크 모드로 전환");
      themeToggle.setAttribute("title", isDark ? "라이트 모드" : "다크 모드");
    }
  }

  (function initTheme() {
    var saved = null;
    try {
      saved = window.localStorage.getItem(THEME_KEY);
    } catch (e) {
      saved = null;
    }
    if (saved === "dark" || saved === "light") {
      applyTheme(saved);
    } else {
      applyTheme("light");
    }
  })();

  if (themeToggle) {
    themeToggle.addEventListener("click", function () {
      var next = root.getAttribute("data-theme") === "dark" ? "light" : "dark";
      applyTheme(next);
      try {
        window.localStorage.setItem(THEME_KEY, next);
      } catch (e) {
        /* 저장이 막힌 환경에서는 이번 세션에만 적용 */
      }
    });
  }

  /* ---------- 헤더 · 모바일 내비 ---------- */
  var header = document.getElementById("siteHeader");
  var navToggle = document.getElementById("navToggle");
  var primaryNav = document.getElementById("primaryNav");

  function onScroll() {
    if (!header) return;
    header.classList.toggle("is-scrolled", window.scrollY > 8);
  }
  window.addEventListener("scroll", onScroll, { passive: true });
  onScroll();

  function closeNav() {
    if (!header) return;
    header.setAttribute("data-nav-open", "false");
    if (navToggle) {
      navToggle.setAttribute("aria-expanded", "false");
      navToggle.setAttribute("aria-label", "메뉴 열기");
    }
  }

  if (navToggle && header) {
    navToggle.addEventListener("click", function () {
      var open = header.getAttribute("data-nav-open") === "true";
      header.setAttribute("data-nav-open", open ? "false" : "true");
      navToggle.setAttribute("aria-expanded", open ? "false" : "true");
      navToggle.setAttribute("aria-label", open ? "메뉴 열기" : "메뉴 닫기");
    });
  }

  if (primaryNav) {
    primaryNav.addEventListener("click", function (event) {
      if (event.target.closest("a")) closeNav();
    });
  }

  document.addEventListener("keydown", function (event) {
    if (event.key === "Escape") closeNav();
  });

  window.addEventListener("resize", function () {
    if (window.innerWidth > 1024 && header && header.getAttribute("data-nav-open") === "true") {
      closeNav();
    }
  });

  /* ---------- 현재 섹션 표시 ---------- */
  var navLinks = primaryNav ? Array.prototype.slice.call(primaryNav.querySelectorAll("a")) : [];
  var sections = navLinks
    .map(function (link) {
      var id = link.getAttribute("href");
      return id && id.charAt(0) === "#" ? document.querySelector(id) : null;
    })
    .filter(Boolean);

  if ("IntersectionObserver" in window && sections.length) {
    var navObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (!entry.isIntersecting) return;
          navLinks.forEach(function (link) {
            link.classList.toggle("is-active", link.getAttribute("href") === "#" + entry.target.id);
          });
        });
      },
      { rootMargin: "-45% 0px -50% 0px", threshold: 0 }
    );
    sections.forEach(function (section) {
      navObserver.observe(section);
    });
  }

  /* ---------- 등장 애니메이션 ---------- */
  var reveals = Array.prototype.slice.call(document.querySelectorAll(".reveal"));
  var prefersReduced =
    window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  if ("IntersectionObserver" in window && !prefersReduced) {
    var revealObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          if (entry.isIntersecting) {
            entry.target.classList.add("is-in");
            revealObserver.unobserve(entry.target);
          }
        });
      },
      { rootMargin: "0px 0px -8% 0px", threshold: 0.08 }
    );
    reveals.forEach(function (el) {
      revealObserver.observe(el);
    });
  } else {
    reveals.forEach(function (el) {
      el.classList.add("is-in");
    });
  }

  /* ---------- 클립보드 ---------- */
  function copyText(text) {
    if (navigator.clipboard && window.isSecureContext) {
      return navigator.clipboard.writeText(text).catch(function () {
        return legacyCopy(text);
      });
    }
    return legacyCopy(text);
  }

  function legacyCopy(text) {
    return new Promise(function (resolve, reject) {
      var area = document.createElement("textarea");
      area.value = text;
      area.setAttribute("readonly", "");
      area.style.position = "fixed";
      area.style.top = "-1000px";
      area.style.opacity = "0";
      document.body.appendChild(area);
      area.select();
      try {
        document.execCommand("copy");
        resolve();
      } catch (err) {
        reject(err);
      } finally {
        document.body.removeChild(area);
      }
    });
  }

  /* ---------- 견적 계산기 ---------- */
  var SERVICES = {
    doc: {
      label: "문서 편집·교정",
      kind: "qty",
      unit: "장",
      min: 1,
      max: 60,
      defaultQty: 10,
      price: function (q) {
        return q * 1000;
      },
      breakdown: function (q) {
        return q + "장 × 1,000원";
      },
      days: function (q) {
        return "약 " + (q <= 10 ? 1 : q <= 30 ? 2 : 3) + "일";
      }
    },
    ppt: {
      label: "PPT 제작·리디자인",
      kind: "qty",
      unit: "장",
      min: 1,
      max: 40,
      defaultQty: 8,
      defaultOption: "pack",
      options: [
        { id: "pack", label: "발표용 패키지 (8~10장 18,000원)" },
        { id: "per", label: "장당 계산 (2,000원/장)" }
      ],
      price: function (q, opt) {
        if (opt === "pack") {
          if (q < 8) return q * 2000;
          if (q <= 10) return 18000;
          return 18000 + (q - 10) * 2000;
        }
        return q * 2000;
      },
      breakdown: function (q, opt) {
        if (opt === "pack") {
          if (q < 8) return q + "장 × 2,000원 (8장 미만은 장당 계산)";
          if (q <= 10) return "발표용 패키지 8~10장 정액 18,000원";
          return "패키지 18,000원 + 추가 " + (q - 10) + "장 × 2,000원";
        }
        return q + "장 × 2,000원";
      },
      days: function (q) {
        return "약 " + (q <= 10 ? "1~2" : q <= 20 ? "2~3" : "3~4") + "일";
      }
    },
    excel: {
      label: "엑셀 수식·데이터 정리",
      kind: "qty",
      unit: "파일",
      min: 1,
      max: 10,
      defaultQty: 1,
      price: function (q) {
        return q * 6000;
      },
      breakdown: function (q) {
        return q + "개 파일 × 6,000원";
      },
      days: function () {
        return "약 1일";
      }
    },
    dash: {
      label: "엑셀 자동화·대시보드",
      kind: "qty",
      unit: "파일",
      min: 1,
      max: 10,
      defaultQty: 1,
      price: function (q) {
        return q * 15000;
      },
      breakdown: function (q) {
        return q + "개 파일 × 15,000원";
      },
      days: function () {
        return "약 2일";
      }
    },
    web: {
      label: "홈페이지·랜딩페이지",
      kind: "option",
      defaultOption: "basic",
      options: [
        { id: "basic", label: "일반형 99,000원~", price: 99000, days: "3일", note: "모바일 원페이지" },
        { id: "3d", label: "3D 인터랙션형 290,000원~", price: 290000, days: "5~7일", note: "3D·맞춤 디자인" },
        { id: "premium", label: "프리미엄 보안형 490,000원~", price: 490000, days: "7~10일", note: "회원·관리자 화면" }
      ]
    },
    pc: {
      label: "PC 자동화 프로그램",
      kind: "custom"
    },
    sound: {
      label: "음원·로고송·BGM",
      kind: "option",
      defaultOption: "standard",
      options: [
        { id: "standard", label: "로고송·인트로 39,000원", price: 39000, days: "2~3일", note: "15~30초 징글" },
        { id: "deluxe", label: "매장 BGM 59,000원", price: 59000, days: "3일", note: "2~3분 배경음악" },
        { id: "premium", label: "풀세트 3곡 119,000원", price: 119000, days: "4~5일", note: "로고송+인트로+BGM" }
      ]
    }
  };

  var state = { service: "doc", qty: {}, option: {} };

  Object.keys(SERVICES).forEach(function (key) {
    var s = SERVICES[key];
    if (s.kind === "qty") state.qty[key] = s.defaultQty;
    if (s.options && s.defaultOption) state.option[key] = s.defaultOption;
  });

  var serviceChips = Array.prototype.slice.call(document.querySelectorAll("#serviceChips .chip"));
  var optionChipsWrap = document.getElementById("optionChips");
  var optionField = document.getElementById("optionField");
  var optionNote = document.getElementById("optionNote");
  var qtyField = document.getElementById("qtyField");
  var qtyRange = document.getElementById("qtyRange");
  var qtyNumber = document.getElementById("qtyNumber");
  var qtyLabel = document.getElementById("qtyLabel");
  var qtyUnit = document.getElementById("qtyUnit");
  var qtyHint = document.getElementById("qtyHint");
  var resultPrice = document.getElementById("resultPrice");
  var resultBreak = document.getElementById("resultBreak");
  var resultService = document.getElementById("resultService");
  var resultDays = document.getElementById("resultDays");
  var resultIncludes = document.getElementById("resultIncludes");
  var priceSuffix = document.querySelector(".result-amount span");

  function currentQuote() {
    var key = state.service;
    var s = SERVICES[key];

    if (s.kind === "custom") {
      return {
        key: key,
        price: null,
        priceText: "별도 견적",
        breakdown: "작업 범위를 확인한 뒤 금액을 정합니다.",
        days: "일정 협의",
        optionLabel: "",
        qty: null
      };
    }

    if (s.kind === "option") {
      var opt = s.options.filter(function (o) {
        return o.id === state.option[key];
      })[0] || s.options[0];
      return {
        key: key,
        price: opt.price,
        priceText: won.format(opt.price) + "원",
        breakdown: opt.label.replace(/\s*[\d,]+원~?/, "") + " 시작가 " + won.format(opt.price) + "원",
        days: "약 " + opt.days,
        optionLabel: opt.label.replace(/\s*[\d,]+원~?/, ""),
        qty: null
      };
    }

    var q = state.qty[key];
    var optId = s.options ? state.option[key] : null;
    var price = s.price(q, optId);
    var optObj = null;
    if (s.options) {
      optObj = s.options.filter(function (o) {
        return o.id === optId;
      })[0];
    }
    return {
      key: key,
      price: price,
      priceText: won.format(price) + "원",
      breakdown: s.breakdown(q, optId),
      days: s.days(q),
      optionLabel: optObj ? optObj.label.replace(/\s*\(.*\)$/, "") : "",
      qty: q
    };
  }

  function renderQuantity(serviceKey) {
    if (!qtyField) return;
    var s = SERVICES[serviceKey];
    var qtyFieldVisible = s.kind === "qty";
    qtyField.hidden = !qtyFieldVisible;
    if (!qtyFieldVisible) {
      qtyHint.textContent = "";
      return;
    }
    var q = state.qty[serviceKey];
    qtyRange.min = s.min;
    qtyRange.max = s.max;
    qtyRange.value = q;
    qtyRange.setAttribute("aria-valuetext", q + s.unit);

    qtyNumber.max = s.max === 60 ? 200 : s.max;
    qtyNumber.value = q;
    qtyLabel.textContent = s.unit === "파일" ? "파일 수" : "분량";
    qtyUnit.textContent = s.unit;
    qtyNumber.nextElementSibling.textContent = s.unit;

    if (serviceKey === "ppt") {
      qtyHint.textContent = "발표용 패키지는 8~10장 기준입니다. 11장부터는 장당 2,000원이 더해집니다.";
    } else if (serviceKey === "doc") {
      qtyHint.textContent = "1장부터 계산합니다. 30장이 넘으면 납기가 3일로 늘어납니다.";
    } else {
      qtyHint.textContent = "파일 1개 = 시트·표가 여러 개여도 한 묶음으로 봅니다.";
    }
  }

  function renderOptions(serviceKey) {
    if (!optionField) return;
    var s = SERVICES[serviceKey];
    var hasOptions = !!(s.options && s.options.length);
    optionField.hidden = !hasOptions;
    optionChipsWrap.innerHTML = "";
    if (!hasOptions) return;

    optionNote.textContent = serviceKey === "web" ? "종류를 골라 주세요" : "계산 방식을 골라 주세요";
    s.options.forEach(function (opt) {
      var btn = document.createElement("button");
      btn.type = "button";
      btn.className = "chip";
      btn.textContent = opt.label;
      btn.setAttribute("aria-pressed", state.option[serviceKey] === opt.id ? "true" : "false");
      btn.addEventListener("click", function () {
        state.option[serviceKey] = opt.id;
        renderOptions(serviceKey);
        renderResult();
        updateBuilderOutput();
      });
      optionChipsWrap.appendChild(btn);
    });
  }

  function renderResult() {
    if (!resultPrice) return;
    var quote = currentQuote();
    resultPrice.textContent = quote.priceText;
    resultBreak.textContent = quote.breakdown;
    resultService.textContent = SERVICES[quote.key].label;
    resultDays.textContent = quote.days;
    resultIncludes.textContent =
      quote.key === "pc"
        ? "사용 안내 · 기기 등록"
        : quote.key === "sound"
        ? "수정 1회 · mp3/wav"
        : "수정 2회 · 원본 파일";
    if (priceSuffix) priceSuffix.style.display = quote.price === null ? "none" : "";
  }

  function setService(key, opts) {
    if (!SERVICES[key]) return;
    state.service = key;
    serviceChips.forEach(function (chip) {
      chip.setAttribute("aria-pressed", chip.getAttribute("data-calc") === key ? "true" : "false");
    });
    renderQuantity(key);
    renderOptions(key);
    renderResult();

    var select = document.getElementById("bService");
    if (select && select.value !== key) select.value = key;
    updateBuilderOutput();

    if (opts && opts.scroll) {
      var target = document.getElementById("calculator");
      if (target) target.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "start" });
    }
  }

  serviceChips.forEach(function (chip) {
    chip.addEventListener("click", function () {
      setService(chip.getAttribute("data-calc"));
    });
  });

  document.querySelectorAll("[data-calc]").forEach(function (el) {
    if (el.classList.contains("chip")) return;
    el.addEventListener("click", function () {
      setService(el.getAttribute("data-calc"), { scroll: true });
    });
  });

  function clampQty(value, serviceKey) {
    var s = SERVICES[serviceKey];
    var num = parseInt(value, 10);
    if (isNaN(num)) num = s.defaultQty;
    var max = serviceKey === "doc" ? 200 : s.max;
    return Math.min(Math.max(num, s.min), max);
  }

  if (qtyRange) {
    qtyRange.addEventListener("input", function () {
      var key = state.service;
      state.qty[key] = clampQty(qtyRange.value, key);
      qtyNumber.value = state.qty[key];
      var s = SERVICES[key];
      qtyRange.setAttribute("aria-valuetext", state.qty[key] + s.unit);
      renderResult();
      updateBuilderOutput();
    });
  }

  if (qtyNumber) {
    qtyNumber.addEventListener("input", function () {
      var key = state.service;
      if (qtyNumber.value === "") return;
      var next = clampQty(qtyNumber.value, key);
      state.qty[key] = next;
      qtyRange.value = Math.min(next, Number(qtyRange.max));
      renderResult();
      updateBuilderOutput();
    });
    qtyNumber.addEventListener("blur", function () {
      var key = state.service;
      var next = clampQty(qtyNumber.value, key);
      state.qty[key] = next;
      qtyNumber.value = next;
      renderResult();
      updateBuilderOutput();
    });
  }

  /* ---------- 문의 문구 ---------- */
  var builder = document.getElementById("builderForm");
  var bService = document.getElementById("bService");
  var bDeadline = document.getElementById("bDeadline");
  var bMaterial = document.getElementById("bMaterial");
  var bContact = document.getElementById("bContact");
  var bRequest = document.getElementById("bRequest");
  var bOutput = document.getElementById("bOutput");
  var copyState = document.getElementById("copyState");

  function formatDeadline(value) {
    if (!value) return "";
    var parts = value.split("-");
    if (parts.length !== 3) return value;
    return parts[0] + "년 " + Number(parts[1]) + "월 " + Number(parts[2]) + "일";
  }

  function buildMessage() {
    var quote = currentQuote();
    var lines = ["안녕하세요, VFORGE에 작업 문의드립니다.", ""];

    var workLine = "· 작업: " + SERVICES[quote.key].label;
    if (quote.optionLabel) workLine += " / " + quote.optionLabel;
    lines.push(workLine);

    if (quote.qty) lines.push("· 분량: " + quote.qty + SERVICES[quote.key].unit);

    if (bDeadline && bDeadline.value) {
      lines.push("· 희망 마감: " + formatDeadline(bDeadline.value));
    }
    if (bMaterial && bMaterial.value) {
      lines.push("· 참고 자료: " + bMaterial.value);
    }
    if (bContact && bContact.value.trim()) {
      lines.push("· 답장 받을 곳: " + bContact.value.trim());
    }
    if (bRequest && bRequest.value.trim()) {
      lines.push("· 요청 사항: " + bRequest.value.trim());
    }

    lines.push("");
    if (quote.price === null) {
      lines.push("범위를 확인하신 뒤 견적과 일정을 안내해 주세요.");
    } else {
      lines.push(
        "계산기 기준 예상 견적은 " + quote.priceText + ", 예상 납기는 " + quote.days + "입니다."
      );
      lines.push("자료 확인 후 최종 금액과 일정을 안내해 주시면 진행하겠습니다.");
    }
    lines.push("감사합니다.");
    return lines.join("\n");
  }

  function updateBuilderOutput() {
    if (!bOutput) return;
    bOutput.value = buildMessage();
  }

  if (builder) {
    ["input", "change"].forEach(function (evt) {
      builder.addEventListener(evt, function (event) {
        if (event.target === bService) {
          setService(bService.value);
          return;
        }
        updateBuilderOutput();
      });
    });
    updateBuilderOutput();
  }

  function flashCopyState(message) {
    if (!copyState) return;
    copyState.textContent = message;
    window.clearTimeout(flashCopyState.timer);
    flashCopyState.timer = window.setTimeout(function () {
      copyState.textContent = "";
    }, 3200);
  }

  var builderCopy = document.getElementById("builderCopy");
  if (builderCopy) {
    builderCopy.addEventListener("click", function () {
      updateBuilderOutput();
      copyText(bOutput.value).then(
        function () {
          flashCopyState("복사했어요. 카톡에 붙여 넣으세요.");
        },
        function () {
          bOutput.focus();
          bOutput.select();
          flashCopyState("문구를 선택했어요. 직접 복사해 주세요.");
        }
      );
    });
  }

  var calcCopy = document.getElementById("calcCopy");
  if (calcCopy) {
    calcCopy.addEventListener("click", function () {
      var quote = currentQuote();
      var text =
        "[VFORGE 견적 문의]\n· 작업: " +
        SERVICES[quote.key].label +
        (quote.optionLabel ? " / " + quote.optionLabel : "") +
        (quote.qty ? "\n· 분량: " + quote.qty + SERVICES[quote.key].unit : "") +
        "\n· 계산기 기준 예상: " +
        quote.priceText +
        " / " +
        quote.days +
        "\n\n자료 확인 후 최종 금액과 일정을 안내 부탁드립니다.";
      copyText(text).then(
        function () {
          flashCopyState("견적 문구를 복사했어요.");
        },
        function () {
          flashCopyState("복사가 막혔어요. 계산기 내용을 그대로 알려 주세요.");
        }
      );
    });
  }

  var calcKakao = document.getElementById("calcKakao");
  if (calcKakao) {
    calcKakao.addEventListener("click", function () {
      var quote = currentQuote();
      var text =
        "안녕하세요, " +
        SERVICES[quote.key].label +
        (quote.optionLabel ? " (" + quote.optionLabel + ")" : "") +
        " 문의드립니다." +
        (quote.qty ? " 분량은 " + quote.qty + SERVICES[quote.key].unit + "입니다." : "") +
        (quote.price === null
          ? " 범위를 확인하신 뒤 견적 부탁드립니다."
          : " 계산기 기준 예상 견적은 " + quote.priceText + "입니다.");
      copyText(text).then(
        function () {
          flashCopyState("문구를 복사했어요. 카톡에 붙여 넣어 주세요.");
        },
        function () {}
      );
      window.open(KAKAO_URL, "_blank", "noopener");
    });
  }

  /* ---------- 포트폴리오 필터 ---------- */
  var filterButtons = Array.prototype.slice.call(document.querySelectorAll(".filter"));
  var workCards = Array.prototype.slice.call(document.querySelectorAll(".work-card"));
  var workBlocks = Array.prototype.slice.call(document.querySelectorAll(".work-block"));

  filterButtons.forEach(function (btn) {
    btn.addEventListener("click", function () {
      var filter = btn.getAttribute("data-filter");
      filterButtons.forEach(function (other) {
        other.setAttribute("aria-pressed", other === btn ? "true" : "false");
      });
      workCards.forEach(function (card) {
        var show = filter === "all" || card.getAttribute("data-cat") === filter;
        card.hidden = !show;
      });
      workBlocks.forEach(function (block) {
        var kind = block.getAttribute("data-block");
        var showBlock = filter === "all" || (kind === "web" ? filter === "web" : filter !== "web");
        block.hidden = !showBlock;
      });
    });
  });

  /* ---------- 라이트박스 ---------- */
  var lightbox = document.getElementById("lightbox");
  var lightboxImg = document.getElementById("lightboxImg");
  var lightboxTitle = document.getElementById("lightboxTitle");
  var lightboxCaption = document.getElementById("lightboxCaption");
  var lightboxClose = document.getElementById("lightboxClose");

  if (lightbox && typeof lightbox.showModal === "function") {
    document.querySelectorAll(".work-media").forEach(function (trigger) {
      trigger.addEventListener("click", function () {
        lightboxImg.src = trigger.getAttribute("data-img");
        lightboxImg.alt = trigger.getAttribute("data-title") + " 이미지";
        lightboxTitle.textContent = trigger.getAttribute("data-title");
        lightboxCaption.textContent = trigger.getAttribute("data-caption") || "";
        lightbox.showModal();
      });
    });

    if (lightboxClose) {
      lightboxClose.addEventListener("click", function () {
        lightbox.close();
      });
    }

    lightbox.addEventListener("click", function (event) {
      if (event.target === lightbox) lightbox.close();
    });
  }

  /* ---------- 상시 CTA (문의 섹션에서 숨김) ---------- */
  var ctaRail = document.getElementById("ctaRail");
  var ctaBar = document.getElementById("ctaBar");
  var contactSection = document.getElementById("contact");

  function setCtaHidden(hidden) {
    [ctaRail, ctaBar].forEach(function (el) {
      if (el) el.classList.toggle("is-hidden", hidden);
    });
  }

  if (contactSection && "IntersectionObserver" in window) {
    var ctaObserver = new IntersectionObserver(
      function (entries) {
        entries.forEach(function (entry) {
          setCtaHidden(entry.isIntersecting && entry.intersectionRatio > 0.12);
        });
      },
      { threshold: [0, 0.12, 0.4] }
    );
    ctaObserver.observe(contactSection);
  }

  /* ---------- 무료 견적·상담 신청 ---------- */
  var SERVICE_TO_QUOTE = {
    doc: "문서 교정·보고서",
    ppt: "PPT 제작·리디자인",
    excel: "엑셀 수식·데이터 정리",
    dash: "엑셀 자동화·대시보드",
    web: "홈페이지·랜딩페이지",
    sound: "음원·로고송·BGM",
    pc: "PC 자동화 프로그램"
  };

  var quoteForm = document.getElementById("quoteForm");
  var quoteDone = document.getElementById("quoteDone");
  var quoteState = document.getElementById("quoteState");
  var quoteSubmit = document.getElementById("quoteSubmit");
  var quoteAgain = document.getElementById("quoteAgain");
  var qService = document.getElementById("qService");
  var qBudget = document.getElementById("qBudget");
  var qContact = document.getElementById("qContact");
  var qDeadline = document.getElementById("qDeadline");
  var qName = document.getElementById("qName");
  var qMessage = document.getElementById("qMessage");
  var qConsent = document.getElementById("qConsent");
  /* 저장 위치: 장원님 Supabase(pixel-fanpage 프로젝트)의 portfolio_leads 테이블.
     anon(publishable) 키는 공개돼도 되는 키이고, 이 테이블은 'insert만' 허용됩니다. */
  var QUOTE_ENDPOINT = "https://ymnwgrhuhdujvsqjsopt.supabase.co/rest/v1/portfolio_leads";
  var QUOTE_KEY = "sb_publishable_wZS8V4N0KXcyOKyOryxJVQ_Khb9g_4j";
  var quoteSending = false;
  var quoteOpenedAt = Date.now();

  function setQuoteState(message, isError) {
    if (!quoteState) return;
    quoteState.textContent = message || "";
    quoteState.classList.toggle("is-error", !!isError);
  }

  /* 계산기에서 ‘이 견적으로 신청하기’ → 폼 채워 주기 */
  var calcToQuote = document.getElementById("calcToQuote");
  if (calcToQuote) {
    calcToQuote.addEventListener("click", function () {
      var quote = currentQuote();
      var label = SERVICE_TO_QUOTE[quote.key];
      if (qService && label) qService.value = label;
      if (qMessage && !qMessage.value.trim()) {
        var lines = ["계산기에서 정리한 내용입니다."];
        lines.push("· 작업: " + SERVICES[quote.key].label + (quote.optionLabel ? " / " + quote.optionLabel : ""));
        if (quote.qty) lines.push("· 분량: " + quote.qty + SERVICES[quote.key].unit);
        if (quote.price === null) {
          lines.push("· 예상 견적: 범위 확인 후 안내 부탁드립니다.");
        } else {
          lines.push("· 계산기 예상: " + quote.priceText + " · " + quote.days);
        }
        qMessage.value = lines.join("\n");
      }
      if (quoteState) setQuoteState("");
    });
  }

  function quoteFields() {
    return {
      name: qName ? qName.value.trim().slice(0, 80) : "",
      service: qService ? qService.value : "",
      budget: qBudget ? qBudget.value : "",
      contact: qContact ? qContact.value.trim().slice(0, 200) : "",
      deadline: qDeadline ? qDeadline.value : "",
      message: qMessage ? qMessage.value.trim().slice(0, 4000) : "",
      source: "홈페이지 무료 견적 폼 · " + (window.location.href || "").slice(0, 120),
      user_agent: (navigator.userAgent || "").slice(0, 300)
    };
  }

  function mailtoFallback() {
    var p = quoteFields();
    var body = [
      "필요한 서비스: " + (p.service || "-"),
      "예산대: " + (p.budget || "-"),
      "답장받을 연락처: " + (p.contact || "-"),
      "희망 마감일: " + (p.deadline || "상관없음"),
      "이름 또는 호칭: " + (p.name || "-"),
      "",
      p.message || ""
    ].join("\n");
    return "mailto:dondo9700@gmail.com?subject=" + encodeURIComponent("[VFORGE] 무료 견적 신청") + "&body=" + encodeURIComponent(body);
  }

  function showQuoteDone() {
    if (quoteForm) quoteForm.hidden = true;
    if (quoteDone) {
      quoteDone.hidden = false;
      quoteDone.scrollIntoView({ behavior: prefersReduced ? "auto" : "smooth", block: "center" });
    }
    setQuoteState("");
  }

  if (quoteForm) {
    quoteForm.addEventListener("submit", function (event) {
      event.preventDefault();
      if (quoteSending) return;

      var missing = [];
      if (!qService || !qService.value) missing.push("서비스");
      if (!qBudget || !qBudget.value) missing.push("예산대");
      if (!qContact || !qContact.value.trim()) missing.push("연락처");
      if (!qMessage || !qMessage.value.trim()) missing.push("요청 내용");
      if (!qConsent || !qConsent.checked) missing.push("동의");

      if (missing.length) {
        setQuoteState("필수 칸을 채워 주세요: " + missing.join(", "), true);
        var first = !qService.value
          ? qService
          : !qBudget.value
          ? qBudget
          : !qContact.value.trim()
          ? qContact
          : !qMessage.value.trim()
          ? qMessage
          : qConsent;
        if (first && first.focus) first.focus();
        return;
      }

      /* 도배 방지 1: 숨김 칸(honeypot)이 채워졌거나, 너무 빨리 눌렀으면 봇으로 보고 조용히 넘긴다 */
      var honey = quoteForm.querySelector('[name="_honey"]');
      if ((honey && honey.value) || Date.now() - quoteOpenedAt < 2500) {
        showQuoteDone();
        return;
      }

      quoteSending = true;
      if (quoteSubmit) quoteSubmit.disabled = true;
      setQuoteState("보내는 중…");

      fetch(QUOTE_ENDPOINT, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Accept: "application/json",
          apikey: QUOTE_KEY,
          Authorization: "Bearer " + QUOTE_KEY,
          Prefer: "return=minimal"
        },
        body: JSON.stringify(quoteFields())
      })
        .then(function (response) {
          if (!response.ok) {
            return response.text().then(function (text) {
              throw new Error(text || "전송 실패 " + response.status);
            });
          }
          showQuoteDone();
        })
        .catch(function () {
          setQuoteState("", true);
          if (quoteState) {
            quoteState.textContent = "자동 전송이 막혔어요. ";
            var link = document.createElement("a");
            link.href = mailtoFallback();
            link.textContent = "이 내용 그대로 이메일로 보내기";
            quoteState.appendChild(link);
            quoteState.appendChild(document.createTextNode(" 또는 다시 한 번 눌러 주세요."));
            quoteState.classList.add("is-error");
          }
        })
        .then(function () {
          quoteSending = false;
          if (quoteSubmit) quoteSubmit.disabled = false;
        });
    });
  }

  if (quoteAgain) {
    quoteAgain.addEventListener("click", function () {
      if (quoteDone) quoteDone.hidden = true;
      if (quoteForm) {
        quoteForm.hidden = false;
        quoteForm.reset();
      }
      setQuoteState("");
    });
  }

  /* ---------- 음원 플레이어 ---------- */
  var audioPlayers = Array.prototype.slice.call(document.querySelectorAll("[data-audio]"));
  var audioRefs = [];

  function fmtTime(sec) {
    if (!isFinite(sec) || sec < 0) sec = 0;
    var m = Math.floor(sec / 60);
    var s = Math.floor(sec % 60);
    return m + ":" + (s < 10 ? "0" + s : s);
  }

  audioPlayers.forEach(function (player) {
    var audio = player.querySelector("audio");
    var btn = player.querySelector("[data-play]");
    var bar = player.querySelector("[data-seek]");
    var fill = player.querySelector("[data-fill]");
    var timeEl = player.querySelector("[data-time]");
    var durEl = player.querySelector("[data-dur]");
    if (!audio || !btn || !bar) return;

    var fallbackDur = parseFloat(bar.getAttribute("aria-valuemax")) || 0;
    var baseLabel = (btn.getAttribute("aria-label") || "음원 재생").replace(/\s*(재생|일시정지)$/, "");
    audioRefs.push(audio);

    function duration() {
      return isFinite(audio.duration) && audio.duration > 0 ? audio.duration : fallbackDur;
    }

    function paint() {
      var dur = duration();
      var cur = audio.currentTime || 0;
      var pct = dur ? Math.min(100, (cur / dur) * 100) : 0;
      if (fill) fill.style.width = pct + "%";
      if (timeEl) timeEl.textContent = fmtTime(cur);
      if (durEl) durEl.textContent = fmtTime(dur);
      bar.setAttribute("aria-valuenow", String(Math.round(cur)));
      bar.setAttribute("aria-valuemax", String(Math.round(dur)));
      bar.setAttribute("aria-valuetext", fmtTime(cur) + " / " + fmtTime(dur));
    }

    function pauseOthers() {
      audioRefs.forEach(function (other) {
        if (other !== audio && !other.paused) other.pause();
      });
    }

    function toggle() {
      if (audio.paused) {
        pauseOthers();
        var started = audio.play();
        if (started && typeof started.catch === "function") {
          started.catch(function () {
            player.classList.add("has-error");
            player.classList.remove("is-playing");
          });
        }
      } else {
        audio.pause();
      }
    }

    function seekTo(clientX) {
      var rect = bar.getBoundingClientRect();
      var ratio = rect.width ? (clientX - rect.left) / rect.width : 0;
      ratio = Math.min(1, Math.max(0, ratio));
      var dur = duration();
      if (!dur) return;
      audio.currentTime = ratio * dur;
      paint();
    }

    btn.addEventListener("click", toggle);

    bar.addEventListener("click", function (event) {
      seekTo(event.clientX);
    });

    bar.addEventListener("keydown", function (event) {
      var dur = duration();
      if (!dur) return;
      var cur = audio.currentTime || 0;
      if (event.key === "ArrowRight" || event.key === "ArrowLeft") {
        event.preventDefault();
        audio.currentTime = Math.min(dur, Math.max(0, cur + (event.key === "ArrowRight" ? 5 : -5)));
        paint();
      } else if (event.key === "Home") {
        event.preventDefault();
        audio.currentTime = 0;
        paint();
      } else if (event.key === "End") {
        event.preventDefault();
        audio.currentTime = dur;
        paint();
      }
    });

    audio.addEventListener("play", function () {
      player.classList.add("is-playing");
      player.classList.remove("has-error");
      btn.setAttribute("aria-label", baseLabel + " 일시정지");
      paint();
    });

    audio.addEventListener("pause", function () {
      player.classList.remove("is-playing");
      btn.setAttribute("aria-label", baseLabel + " 재생");
    });

    audio.addEventListener("ended", function () {
      player.classList.remove("is-playing");
      try {
        audio.currentTime = 0;
      } catch (e) {
        /* 위치를 되돌리지 못하는 환경은 그대로 둠 */
      }
      paint();
    });

    audio.addEventListener("timeupdate", paint);
    audio.addEventListener("loadedmetadata", paint);
    audio.addEventListener("error", function () {
      player.classList.add("has-error");
      player.classList.remove("is-playing");
    });

    paint();
  });

  /* ---------- 초기 렌더 ---------- */
  if (qtyField && resultPrice) setService("doc");
})();
