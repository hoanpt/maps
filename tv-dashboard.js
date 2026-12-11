/**
 * ============================================================================
 * CDC ĐÀ NẴNG - HỆ THỐNG GIÁM SÁT TRỰC TUYẾN MÀN HÌNH TV (WALLBOARD MODE)
 * Truy cập trực tiếp qua ?mode=tv (không cần đăng nhập / PIN)
 * Chỉ hiển thị số liệu vĩ mô, luồng ca dịch realtime & Ổ dịch nhỏ SXH (phi PII)
 * ============================================================================
 */
(function () {
  "use strict";

  const TV_STORAGE_KEY = "CDC_TV_WALLBOARD_CONFIG_V1";

  const WIDGET_META = [
    {
      id: "kpi_realtime",
      name: "Số liệu Ca dịch & ODN Realtime",
      desc: "KPI tổng hợp 2026, tuần đang diễn tiến realtime, tỷ suất/100k và nhấp nháy cảnh báo tăng đột biến.",
      icon: "fa-bolt",
      span: 12,
      slideGroup: 1
    },
    {
      id: "realtime_feed",
      name: "Luồng biến động ca dịch & ODN mới",
      desc: "Cập nhật biến động theo xã/phường mới nhất và danh sách ODN SXH vừa ghi nhận từ Google Sheet.",
      icon: "fa-wave-square",
      span: 6,
      slideGroup: 1
    },
    {
      id: "trend_curve",
      name: "Đường cong dịch tễ 52 tuần",
      desc: "Biểu đồ diễn biến SXH & TCM năm 2026 so sánh cùng kỳ năm 2025.",
      icon: "fa-chart-line",
      span: 6,
      slideGroup: 2
    },
    {
      id: "odn_map",
      name: "Bản đồ GIS Ổ dịch nhỏ SXH",
      desc: "Bản đồ các ổ dịch nhỏ SXH (Đỏ: Chưa XL, Cam: Lần 1, Xanh: Hoàn thành) + bán kính 200m.",
      icon: "fa-map-location-dot",
      span: 7,
      slideGroup: 3
    },
    {
      id: "odn_backlog",
      name: "Giám sát & Đôn đốc xử lý ODN SXH",
      desc: "Tiến độ xử lý Lần 1 / Lần 2 và danh sách các ODN đang tồn đọng cần đôn đốc.",
      icon: "fa-shield-virus",
      span: 5,
      slideGroup: 3
    },
    {
      id: "hotspots_top5",
      name: "Top 5 Xã/Phường Điểm Nóng",
      desc: "Top 5 xã/phường có số ca SXH mới cao nhất và tỷ suất mắc / 100.000 dân cao nhất.",
      icon: "fa-fire",
      span: 6,
      slideGroup: 2
    },
    {
      id: "disease_structure",
      name: "Dịch tễ học SXH theo năm (FETP) & Khu vực",
      desc: "Biểu đồ SXH theo năm 2016–2026 (Theo HD FETP) và phân bố khu vực TTYT Đà Nẵng.",
      icon: "fa-chart-column",
      span: 6,
      slideGroup: 4
    },
    {
      id: "priority_wards",
      name: "Địa bàn trọng điểm SXHD (Mục I.3)",
      desc: "Bảng theo dõi Top 20 địa bàn trọng điểm phòng, chống SXHD theo số ca tích lũy & 4 tuần.",
      icon: "fa-list-ol",
      span: 7,
      slideGroup: 4
    },
    {
      id: "campaign_muc_vi",
      name: "Chiến dịch Ra quân 02 Tuần/Lần (Mục VI)",
      desc: "Biểu đồ thanh ngang mức độ nguy cơ các địa phương duy trì ra quân 02 tuần/lần.",
      icon: "fa-people-group",
      span: 5,
      slideGroup: 4
    }
  ];

  const PRESETS = {
    overview: {
      label: "Tổng hợp Toàn TP",
      widgets: {
        kpi_realtime: true,
        realtime_feed: true,
        trend_curve: true,
        hotspots_top5: true,
        odn_map: true,
        odn_backlog: true,
        disease_structure: false,
        priority_wards: false,
        campaign_muc_vi: false
      }
    },
    odn_ops: {
      label: "Điều hành ODN & Ra quân",
      widgets: {
        kpi_realtime: true,
        realtime_feed: true,
        odn_map: true,
        odn_backlog: true,
        campaign_muc_vi: true,
        trend_curve: false,
        hotspots_top5: false,
        disease_structure: false,
        priority_wards: false
      }
    },
    briefing: {
      label: "Giao ban & Lập kế hoạch",
      widgets: {
        kpi_realtime: true,
        trend_curve: true,
        disease_structure: true,
        hotspots_top5: true,
        priority_wards: true,
        campaign_muc_vi: true,
        realtime_feed: false,
        odn_map: false,
        odn_backlog: false
      }
    }
  };

  function getDefaultConfig() {
    return {
      preset: "overview",
      layoutMode: "grid", // "grid" | "carousel"
      slideSeconds: 25,
      pollSeconds: 60,
      spikeThresholdPct: 30,
      customTickerText: "CHỈ ĐẠO: Các TYT xã/phường trọng điểm duy trì ra quân diệt lăng quăng 01 tuần/lần; xử lý triệt để ODN SXH Lần 1 & Lần 2 trong 48h.",
      widgets: Object.assign({}, PRESETS.overview.widgets)
    };
  }

  function loadConfig() {
    try {
      const raw = localStorage.getItem(TV_STORAGE_KEY);
      if (!raw) return getDefaultConfig();
      const parsed = JSON.parse(raw);
      const def = getDefaultConfig();
      return {
        ...def,
        ...parsed,
        widgets: { ...def.widgets, ...(parsed.widgets || {}) }
      };
    } catch (_) {
      return getDefaultConfig();
    }
  }

  function saveConfig(cfg) {
    try {
      localStorage.setItem(TV_STORAGE_KEY, JSON.stringify(cfg));
    } catch (_) {}
  }

  function escapeHtml(str) {
    if (str === null || str === undefined) return "";
    return String(str)
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function fmtNum(n) {
    return (Number(n) || 0).toLocaleString("vi-VN");
  }

  const tvState = {
    active: false,
    config: loadConfig(),
    clockTimer: null,
    pollTimer: null,
    pollCountdown: 60,
    carouselTimer: null,
    carouselPaused: false,
    currentSlideIndex: 0,
    slides: [],
    tvMap: null,
    tvMapLayer: null,
    tvCharts: {},
    spikeAlert: null,
    spikeClearTimer: null,
    lastDelta: null,
    initialSnapshot: null
  };

  function getEnabledWidgets() {
    return WIDGET_META.filter(w => Boolean(tvState.config.widgets[w.id]));
  }

  function buildSlides(enabledList) {
    if (tvState.config.layoutMode !== "carousel") {
      return [enabledList];
    }
    const groups = new Map();
    enabledList.forEach(w => {
      const g = w.slideGroup || 1;
      if (!groups.has(g)) groups.set(g, []);
      groups.get(g).push(w);
    });
    const slides = Array.from(groups.values());
    return slides.length > 0 ? slides : [[]];
  }

  function enterTvMode(pushUrl = true) {
    const view = document.getElementById("tv-wallboard-view");
    if (!view) return;
    tvState.active = true;
    document.body.classList.add("tv-mode-active");
    view.style.display = "flex";

    if (pushUrl) {
      try {
        const url = new URL(window.location.href);
        url.searchParams.set("mode", "tv");
        window.history.replaceState({}, "", url.toString());
      } catch (_) {}
    }

    if (!tvState.initialSnapshot && window.cdcMacroService?.getRealtimeSnapshot) {
      tvState.initialSnapshot = window.cdcMacroService.getRealtimeSnapshot();
    }

    startClock();
    renderWallboard();
    startAutoPolling();
    startCarouselTimer();
  }

  function exitTvMode() {
    const view = document.getElementById("tv-wallboard-view");
    if (!view) return;
    tvState.active = false;
    document.body.classList.remove("tv-mode-active");
    view.style.display = "none";

    stopTimers();
    destroyCharts();

    try {
      const url = new URL(window.location.href);
      url.searchParams.delete("mode");
      window.history.replaceState({}, "", url.toString());
    } catch (_) {}

    if (document.fullscreenElement && document.exitFullscreen) {
      document.exitFullscreen().catch(() => {});
    }
  }

  function stopTimers() {
    if (tvState.clockTimer) {
      clearInterval(tvState.clockTimer);
      tvState.clockTimer = null;
    }
    if (tvState.pollTimer) {
      clearInterval(tvState.pollTimer);
      tvState.pollTimer = null;
    }
    if (tvState.carouselTimer) {
      clearInterval(tvState.carouselTimer);
      tvState.carouselTimer = null;
    }
  }

  function destroyCharts() {
    Object.values(tvState.tvCharts).forEach(ch => {
      try {
        if (ch && typeof ch.destroy === "function") ch.destroy();
      } catch (_) {}
    });
    tvState.tvCharts = {};
  }

  function startClock() {
    if (tvState.clockTimer) clearInterval(tvState.clockTimer);
    const updateClock = () => {
      const now = new Date();
      const clockEl = document.getElementById("tv-live-clock");
      const dateEl = document.getElementById("tv-live-date");
      if (clockEl) {
        clockEl.innerText = now.toLocaleTimeString("vi-VN", {
          hour: "2-digit",
          minute: "2-digit",
          second: "2-digit"
        });
      }
      if (dateEl) {
        dateEl.innerText = now.toLocaleDateString("vi-VN", {
          weekday: "short",
          day: "2-digit",
          month: "2-digit",
          year: "numeric"
        });
      }
    };
    updateClock();
    tvState.clockTimer = setInterval(updateClock, 1000);
  }

  function startAutoPolling() {
    if (tvState.pollTimer) clearInterval(tvState.pollTimer);
    const intervalSec = parseInt(tvState.config.pollSeconds, 10) || 0;
    const statusText = document.getElementById("tv-sync-countdown");
    if (intervalSec <= 0) {
      if (statusText) statusText.innerText = "Tự động: Tắt";
      return;
    }
    tvState.pollCountdown = intervalSec;
    if (statusText) statusText.innerText = `Tự động: ${tvState.pollCountdown}s`;

    tvState.pollTimer = setInterval(() => {
      if (!tvState.active) return;
      tvState.pollCountdown -= 1;
      if (tvState.pollCountdown <= 0) {
        tvState.pollCountdown = intervalSec;
        triggerTvLivePoll(false);
      }
      if (statusText) statusText.innerText = `Tự động: ${tvState.pollCountdown}s`;
    }, 1000);
  }

  async function triggerTvLivePoll(isManual = false) {
    const btnIcon = document.getElementById("tv-btn-sync-icon");
    if (btnIcon) btnIcon.classList.add("fa-spin");
    try {
      if (window.cdcMacroService?.syncLive) {
        await window.cdcMacroService.syncLive(isManual);
      } else if (window.syncOdnFromGoogleSheet) {
        await window.syncOdnFromGoogleSheet(isManual);
      }
      if (tvState.active) renderWallboard();
    } finally {
      if (btnIcon) btnIcon.classList.remove("fa-spin");
    }
  }

  function startCarouselTimer() {
    if (tvState.carouselTimer) clearInterval(tvState.carouselTimer);
    const controls = document.getElementById("tv-carousel-controls");
    const isCarousel = tvState.config.layoutMode === "carousel" && tvState.slides.length > 1;
    if (controls) controls.style.display = isCarousel ? "flex" : "none";

    if (!isCarousel || tvState.carouselPaused) return;
    const sec = Math.max(8, parseInt(tvState.config.slideSeconds, 10) || 25);
    tvState.carouselTimer = setInterval(() => {
      if (!tvState.active || tvState.carouselPaused) return;
      nextSlide();
    }, sec * 1000);
  }

  function nextSlide() {
    if (tvState.slides.length <= 1) return;
    tvState.currentSlideIndex = (tvState.currentSlideIndex + 1) % tvState.slides.length;
    renderWallboard();
  }

  function prevSlide() {
    if (tvState.slides.length <= 1) return;
    tvState.currentSlideIndex = (tvState.currentSlideIndex - 1 + tvState.slides.length) % tvState.slides.length;
    renderWallboard();
  }

  function toggleCarouselPause() {
    tvState.carouselPaused = !tvState.carouselPaused;
    const icon = document.getElementById("tv-carousel-play-icon");
    if (icon) {
      icon.className = tvState.carouselPaused ? "fa-solid fa-play" : "fa-solid fa-pause";
    }
    startCarouselTimer();
  }

  function toggleFullscreen() {
    if (!document.fullscreenElement) {
      document.documentElement.requestFullscreen?.().catch(() => {});
    } else {
      document.exitFullscreen?.().catch(() => {});
    }
  }

  function computeSpikeState(snap) {
    const threshold = Number(tvState.config.spikeThresholdPct) || 30;
    const surgingWards = (snap.wardUpdates || []).filter(w => {
      if (w.sxh < 5) return false;
      if (w.prevSxh <= 0) return w.sxh >= 6;
      const pct = ((w.sxh - w.prevSxh) / w.prevSxh) * 100;
      return pct >= threshold;
    });

    const macro = window.CDC_2026_MACRO_DATA || {};
    const kpis = macro.kpis || {};
    const sxhPctNum = parseFloat(String(kpis.sxh?.weekChange || "0").replace(",", ".").replace(/[^0-9.-]/g, "")) || 0;
    const tcmPctNum = parseFloat(String(kpis.tcm?.weekChange || "0").replace(",", ".").replace(/[^0-9.-]/g, "")) || 0;
    const odnPctNum = parseFloat(String(kpis.sxh?.odnWeekChange || "0").replace(",", ".").replace(/[^0-9.-]/g, "")) || 0;

    const delta = tvState.lastDelta;
    const manualOrPollSpike = Boolean(tvState.spikeAlert) || Boolean(delta && delta.isSpike);

    return {
      isAnySpike: manualOrPollSpike || surgingWards.length > 0 || sxhPctNum >= threshold || tcmPctNum >= threshold || odnPctNum >= threshold,
      sxhSpike: (tvState.spikeAlert?.target === "sxh") || Boolean(delta && delta.dSxhOngoing > 0) || sxhPctNum >= threshold,
      tcmSpike: (tvState.spikeAlert?.target === "tcm") || Boolean(delta && delta.dTcmOngoing > 0) || tcmPctNum >= threshold,
      odnSpike: (tvState.spikeAlert?.target === "odn") || Boolean(delta && delta.dOdn > 0) || odnPctNum >= threshold,
      totalSpike: Boolean(tvState.spikeAlert) || Boolean(delta && delta.isSpike),
      surgingWards,
      bannerMsg: tvState.spikeAlert?.message ||
        (delta?.hasChange ? `BIẾN ĐỘNG REALTIME: ${delta.reasons.join(" • ")}` : "") ||
        (surgingWards.length > 0 ? `CẢNH BÁO TĂNG ĐỘT BIẾN TẠI ${surgingWards.length} ĐỊA BÀN (${surgingWards.slice(0, 3).map(w => w.ward).join(", ")})` : "")
    };
  }

  function renderWallboard() {
    if (!tvState.active) return;
    const stage = document.getElementById("tv-widgets-stage");
    if (!stage) return;

    const enabled = getEnabledWidgets();
    tvState.slides = buildSlides(enabled);
    if (tvState.currentSlideIndex >= tvState.slides.length) {
      tvState.currentSlideIndex = 0;
    }

    const slideIndicator = document.getElementById("tv-slide-indicator");
    if (slideIndicator) {
      slideIndicator.innerText = `Trang ${tvState.currentSlideIndex + 1}/${tvState.slides.length}`;
    }

    const snap = window.cdcMacroService?.getRealtimeSnapshot
      ? window.cdcMacroService.getRealtimeSnapshot()
      : {
          reportWeek: 49,
          ongoingWeek: 49,
          totalCases2026: window.CDC_2026_MACRO_DATA?.kpis?.totalCases2026 || 21883,
          sxhTotal: window.CDC_2026_MACRO_DATA?.kpis?.sxh?.total2026 || 17128,
          sxhThisWeek: window.CDC_2026_MACRO_DATA?.kpis?.sxh?.thisWeek || 151,
          sxhPrevWeek: window.CDC_2026_MACRO_DATA?.kpis?.sxh?.prevWeek || 226,
          sxhOdnTotal: window.CDC_2026_MACRO_DATA?.kpis?.sxh?.odnTotal || 950,
          sxhOdnThisWeek: window.CDC_2026_MACRO_DATA?.kpis?.sxh?.odnThisWeek || 8,
          tcmTotal: window.CDC_2026_MACRO_DATA?.kpis?.tcm?.total2026 || 4755,
          tcmThisWeek: window.CDC_2026_MACRO_DATA?.kpis?.tcm?.thisWeek || 95,
          tcmPrevWeek: window.CDC_2026_MACRO_DATA?.kpis?.tcm?.prevWeek || 105,
          ongoingSxh: 0,
          ongoingTcm: 0,
          ongoingOdn: 0,
          ongoingTotal: 0,
          odnListCount: (window.state?.odnList || window.ODN_SXH_DATA || []).length,
          odnPending: 0,
          odnDone1: 0,
          odnDone2: 0,
          wardUpdates: []
        };

    const spike = computeSpikeState(snap);
    const epiBadge = document.getElementById("tv-epi-week-badge");
    if (epiBadge) {
      const ongoingStr = snap.ongoingWeek > snap.reportWeek ? ` • Realtime T${snap.ongoingWeek}` : "";
      epiBadge.innerText = `TUẦN BÁO CÁO ${snap.reportWeek}${ongoingStr}`;
    }

    const alertBanner = document.getElementById("tv-spike-banner");
    const alertText = document.getElementById("tv-spike-banner-text");
    if (alertBanner && alertText) {
      if (spike.isAnySpike && spike.bannerMsg) {
        alertBanner.style.display = "flex";
        alertText.innerText = spike.bannerMsg;
      } else {
        alertBanner.style.display = "none";
      }
    }

    const activeWidgets = tvState.slides[tvState.currentSlideIndex] || [];
    destroyCharts();
    if (tvState.tvMap) {
      try { tvState.tvMap.remove(); } catch (_) {}
      tvState.tvMap = null;
      tvState.tvMapLayer = null;
    }

    if (activeWidgets.length === 0) {
      stage.innerHTML = `
        <div class="tv-empty-state">
          <i class="fa-solid fa-sliders"></i>
          <h3>Chưa có chỉ số nào được chọn hiển thị</h3>
          <p>Nhấn nút <strong>Cấu hình màn hình</strong> ở góc trên để lựa chọn các bảng số liệu cần theo dõi.</p>
          <button onclick="window.tvWallboard.openSettings()" class="tv-btn tv-btn-primary">
            <i class="fa-solid fa-sliders"></i> Chọn chỉ số hiển thị
          </button>
        </div>`;
      updateTicker(snap, spike);
      return;
    }

    stage.innerHTML = activeWidgets.map(w => {
      const spanClass = `tv-span-${w.span || 6}`;
      return `
        <section class="tv-card ${spanClass}" data-widget="${w.id}">
          <div class="tv-card-header">
            <div class="tv-card-title">
              <i class="fa-solid ${w.icon}"></i>
              <span>${escapeHtml(w.name)}</span>
            </div>
            <div class="tv-card-badge" id="tv-badge-${w.id}"></div>
          </div>
          <div class="tv-card-body" id="tv-body-${w.id}"></div>
        </section>`;
    }).join("");

    // Populate each active widget
    activeWidgets.forEach(w => {
      populateWidget(w.id, snap, spike);
    });

    updateTicker(snap, spike);
  }

  function populateWidget(id, snap, spike) {
    const body = document.getElementById(`tv-body-${id}`);
    const badge = document.getElementById(`tv-badge-${id}`);
    if (!body) return;
    const macro = window.CDC_2026_MACRO_DATA || {};
    const kpis = macro.kpis || {};
    const delta = tvState.lastDelta;

    if (id === "kpi_realtime") {
      if (badge) {
        badge.innerHTML = `<span class="tv-live-pill"><span class="tv-live-dot"></span> LIVE POLLING GOOGLE SHEET</span>`;
      }
      const dTotalTxt = delta?.dTotal > 0 ? `<span class="tv-delta-pill tv-spike-flash">+${delta.dTotal} mới</span>` : "";
      const ongoingWeekLabel = snap.ongoingWeek > snap.reportWeek
        ? `Tuần ${snap.ongoingWeek} • Đang cập nhật`
        : `Tuần ${snap.reportWeek} • Mới nhất`;
      const ongoingCases = snap.ongoingWeek > snap.reportWeek ? snap.ongoingTotal : (snap.sxhThisWeek + snap.tcmThisWeek);
      const ongoingSxh = snap.ongoingWeek > snap.reportWeek ? snap.ongoingSxh : snap.sxhThisWeek;
      const ongoingTcm = snap.ongoingWeek > snap.reportWeek ? snap.ongoingTcm : snap.tcmThisWeek;
      const ongoingOdn = snap.ongoingWeek > snap.reportWeek ? snap.ongoingOdn : snap.sxhOdnThisWeek;

      body.innerHTML = `
        <div class="tv-kpi-grid">
          <div class="tv-kpi-box tv-kpi-sxh ${spike.sxhSpike ? "tv-spike-flash" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-mosquito"></i> SỐT XUẤT HUYẾT 2026</div>
            <div class="tv-kpi-val">${fmtNum(snap.sxhTotal)}</div>
            <div class="tv-kpi-sub">Tuần ${snap.reportWeek}: <strong>${fmtNum(snap.sxhThisWeek)}</strong> ca (${escapeHtml(kpis.sxh?.weekChange || "0%")}) • CK25: ${escapeHtml(kpis.sxh?.ratio2025 || "-")}</div>
          </div>

          <div class="tv-kpi-box tv-kpi-tcm ${spike.tcmSpike ? "tv-spike-flash" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-hands-bubbles"></i> TAY CHÂN MIỆNG 2026</div>
            <div class="tv-kpi-val">${fmtNum(snap.tcmTotal)}</div>
            <div class="tv-kpi-sub">Tuần ${snap.reportWeek}: <strong>${fmtNum(snap.tcmThisWeek)}</strong> ca (${escapeHtml(kpis.tcm?.weekChange || "0%")}) • CK25: ${escapeHtml(kpis.tcm?.ratio2025 || "-")}</div>
          </div>

          <div class="tv-kpi-box tv-kpi-odn ${spike.odnSpike ? "tv-spike-flash" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-biohazard"></i> Ổ DỊCH NHỎ SXH (ODN)</div>
            <div class="tv-kpi-val">${fmtNum(snap.odnListCount || snap.sxhOdnTotal)}</div>
            <div class="tv-kpi-sub">Báo cáo: <strong>${fmtNum(snap.sxhOdnTotal)}</strong> ổ • T${snap.reportWeek}: <strong>${fmtNum(snap.sxhOdnThisWeek)}</strong> ổ (${escapeHtml(kpis.sxh?.odnWeekChange || "0%")})</div>
          </div>

          <div class="tv-kpi-box tv-kpi-status ${snap.odnPending > 0 ? "tv-spike-flash-soft" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-list-check"></i> TIẾN ĐỘ XỬ LÝ ODN SXH</div>
            <div class="tv-kpi-val" style="color:${snap.odnPending > 0 ? "#ef4444" : "#22c55e"};">${fmtNum(snap.odnPending)} <small>chưa XL</small></div>
            <div class="tv-kpi-sub">XL Lần 1: <strong>${fmtNum(snap.odnDone1)}</strong> • Hoàn thành Lần 2: <strong>${fmtNum(snap.odnDone2)}</strong></div>
          </div>

          <div class="tv-kpi-box tv-kpi-realtime ${(spike.sxhSpike || spike.tcmSpike) ? "tv-spike-flash" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-bolt"></i> REALTIME ${escapeHtml(ongoingWeekLabel)}</div>
            <div class="tv-kpi-val">${fmtNum(ongoingCases)} <small>ca</small></div>
            <div class="tv-kpi-sub">SXH: <strong>${fmtNum(ongoingSxh)}</strong> • TCM: <strong>${fmtNum(ongoingTcm)}</strong> • ODN: <strong>${fmtNum(ongoingOdn)}</strong></div>
          </div>

          <div class="tv-kpi-box tv-kpi-total ${spike.totalSpike ? "tv-spike-flash" : ""}">
            <div class="tv-kpi-lbl"><i class="fa-solid fa-hospital-user"></i> TỔNG CA DỊCH 2026 ${dTotalTxt}</div>
            <div class="tv-kpi-val">${fmtNum(snap.totalCases2026)}</div>
            <div class="tv-kpi-sub">Tỷ suất: <strong>${kpis.incidenceRatePer100k || 0}</strong> /100k • Tử vong: <strong style="color:#f87171;">${kpis.totalDeaths ?? 2} ca</strong></div>
          </div>
        </div>`;
      return;
    }

    if (id === "realtime_feed") {
      if (badge) {
        badge.innerHTML = `<span class="tv-tag tv-tag-blue">Tuần ${snap.ongoingWeek} & ODN mới nhất</span>`;
      }
      const wardRows = (snap.wardUpdates || []).slice(0, 7);
      const odnList = (window.state?.odnList || window.ODN_SXH_DATA || []).slice().sort((a, b) => (b.weekNum - a.weekNum) || (b.cases - a.cases));
      const latestOdn = odnList.slice(0, 5);
      const threshold = Number(tvState.config.spikeThresholdPct) || 30;

      body.innerHTML = `
        <div class="tv-split-two">
          <div>
            <div class="tv-subhead"><i class="fa-solid fa-arrow-trend-up"></i> Ca dịch ghi nhận Tuần ${snap.ongoingWeek} theo Xã/Phường</div>
            <div class="tv-feed-list">
              ${wardRows.length === 0 ? `<div class="tv-muted">Chưa có ca mới phát sinh trong tuần ${snap.ongoingWeek}.</div>` :
                wardRows.map(w => {
                  const pct = w.prevSxh > 0 ? Math.round(((w.sxh - w.prevSxh) / w.prevSxh) * 100) : (w.sxh >= 6 ? 100 : 0);
                  const isSurging = w.sxh >= 5 && pct >= threshold;
                  return `
                    <div class="tv-feed-item ${isSurging ? "tv-spike-flash" : ""}">
                      <div>
                        <strong>${escapeHtml(w.ward)}</strong>
                        <span class="tv-muted-inline">(${escapeHtml(w.district)})</span>
                      </div>
                      <div class="tv-feed-metrics">
                        <span class="tv-pill tv-pill-red">${w.sxh} SXH</span>
                        <span class="tv-pill tv-pill-amber">${w.tcm} TCM</span>
                        ${w.odn > 0 ? `<span class="tv-pill tv-pill-purple">${w.odn} ODN</span>` : ""}
                        ${isSurging ? `<span class="tv-pill tv-pill-alert">▲ ĐỘT BIẾN</span>` : ""}
                      </div>
                    </div>`;
                }).join("")}
            </div>
          </div>

          <div>
            <div class="tv-subhead"><i class="fa-solid fa-location-crosshairs"></i> ODN SXH mới ghi nhận gần nhất (phi PII)</div>
            <div class="tv-feed-list">
              ${latestOdn.map(o => {
                const stCls = o.status === "PENDING" ? "tv-pill-alert" : (o.status === "DONE_1" ? "tv-pill-amber" : "tv-pill-green");
                const stTxt = o.status === "PENDING" ? "Chưa XL" : (o.status === "DONE_1" ? "Đã XL L1" : "Xong L2");
                return `
                  <div class="tv-feed-item ${o.status === "PENDING" ? "tv-spike-flash-soft" : ""}">
                    <div>
                      <strong>${escapeHtml(o.ward)}</strong> — <span class="tv-muted-inline">${escapeHtml(o.tdp || "Tổ DP")}</span>
                      <div class="tv-feed-submeta">${escapeHtml(o.week)} • Phát hiện: ${escapeHtml(o.detectDate || "-")}</div>
                    </div>
                    <div class="tv-feed-metrics">
                      <span class="tv-pill tv-pill-blue">${o.cases || 2} ca</span>
                      <span class="tv-pill ${stCls}">${stTxt}</span>
                    </div>
                  </div>`;
              }).join("")}
            </div>
          </div>
        </div>`;
      return;
    }

    if (id === "trend_curve") {
      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-cyan">49+ Tuần dịch tễ 2026 vs 2025</span>`;
      body.innerHTML = `<div class="tv-chart-box"><canvas id="tv-chart-trend"></canvas></div>`;
      renderTrendChart();
      return;
    }

    if (id === "disease_structure") {
      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-blue">FETP 2016–2026 &amp; Khu vực</span>`;
      body.innerHTML = `
        <div class="tv-split-two">
          <div class="tv-chart-box-sm"><canvas id="tv-chart-pie"></canvas></div>
          <div class="tv-chart-box-sm"><canvas id="tv-chart-regions"></canvas></div>
        </div>`;
      renderStructureCharts();
      return;
    }

    if (id === "hotspots_top5") {
      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-red">Top 5 Điểm nóng Tuần ${snap.reportWeek}</span>`;
      const wards = (macro.wards || []).slice();
      const topSxh = wards.slice().sort((a, b) => (b.sxh_w || 0) - (a.sxh_w || 0) || (b.sxh_cum || 0) - (a.sxh_cum || 0)).slice(0, 5);
      const topRate = wards.slice().sort((a, b) => (b.sxh_rate || 0) - (a.sxh_rate || 0)).slice(0, 5);

      body.innerHTML = `
        <div class="tv-split-two">
          <div>
            <div class="tv-subhead"><i class="fa-solid fa-fire"></i> Top 5 Ca SXH Tuần ${snap.reportWeek}</div>
            <table class="tv-table">
              <thead><tr><th>#</th><th>Xã/Phường</th><th class="num">Tuần ${snap.reportWeek}</th><th class="num">Lũy kế</th></tr></thead>
              <tbody>
                ${topSxh.map((w, i) => `
                  <tr>
                    <td><span class="tv-rank">${i + 1}</span></td>
                    <td><strong>${escapeHtml(w.ward)}</strong><div class="tv-table-sub">${escapeHtml(w.district)}</div></td>
                    <td class="num"><strong class="tv-text-red">${fmtNum(w.sxh_w)}</strong></td>
                    <td class="num">${fmtNum(w.sxh_cum)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
          <div>
            <div class="tv-subhead"><i class="fa-solid fa-gauge-high"></i> Top 5 Tỷ suất / 100.000 dân</div>
            <table class="tv-table">
              <thead><tr><th>#</th><th>Xã/Phường</th><th class="num">/100k dân</th><th class="num">Lũy kế</th></tr></thead>
              <tbody>
                ${topRate.map((w, i) => `
                  <tr>
                    <td><span class="tv-rank">${i + 1}</span></td>
                    <td><strong>${escapeHtml(w.ward)}</strong><div class="tv-table-sub">${escapeHtml(w.district)}</div></td>
                    <td class="num"><strong class="tv-text-amber">${(w.sxh_rate || 0).toFixed(1)}</strong></td>
                    <td class="num">${fmtNum(w.sxh_cum)}</td>
                  </tr>`).join("")}
              </tbody>
            </table>
          </div>
        </div>`;
      return;
    }

    if (id === "odn_map") {
      if (badge) {
        badge.innerHTML = `
          <span class="tv-map-legend">
            <span><i style="background:#ef4444"></i> Chưa XL (${snap.odnPending})</span>
            <span><i style="background:#f59e0b"></i> Lần 1 (${snap.odnDone1})</span>
            <span><i style="background:#22c55e"></i> Lần 2 (${snap.odnDone2})</span>
          </span>`;
      }
      body.innerHTML = `<div id="tv-odn-map" class="tv-map-canvas"></div>`;
      setTimeout(() => renderTvOdnMap(), 60);
      return;
    }

    if (id === "odn_backlog") {
      const list = window.state?.odnList || window.ODN_SXH_DATA || [];
      const total = list.length || 1;
      const done1Plus = list.filter(o => o.status === "DONE_1" || o.status === "DONE_2").length;
      const done2 = list.filter(o => o.status === "DONE_2").length;
      const pct1 = Math.round((done1Plus / total) * 100);
      const pct2 = Math.round((done2 / total) * 100);
      const pendingList = list.filter(o => o.status !== "DONE_2")
        .sort((a, b) => (a.status === "PENDING" ? -1 : 1) - (b.status === "PENDING" ? -1 : 1) || (b.weekNum - a.weekNum))
        .slice(0, 7);

      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-amber">${fmtNum(snap.odnPending)} ổ chưa xử lý</span>`;
      body.innerHTML = `
        <div class="tv-progress-group">
          <div class="tv-progress-row">
            <span>Xử lý Lần 1 (Diệt LQ + Phun HC): <strong>${done1Plus}/${total} (${pct1}%)</strong></span>
            <div class="tv-bar"><div class="tv-bar-fill tv-bar-amber" style="width:${pct1}%"></div></div>
          </div>
          <div class="tv-progress-row">
            <span>Hoàn thành Lần 2 (Đóng ổ dịch): <strong>${done2}/${total} (${pct2}%)</strong></span>
            <div class="tv-bar"><div class="tv-bar-fill tv-bar-green" style="width:${pct2}%"></div></div>
          </div>
        </div>
        <div class="tv-subhead" style="margin-top:10px;"><i class="fa-solid fa-bell"></i> Danh sách cần đôn đốc xử lý ngay</div>
        <table class="tv-table">
          <thead><tr><th>Xã/Phường & Tổ DP</th><th>Tuần</th><th class="num">Ca</th><th>Trạng thái</th></tr></thead>
          <tbody>
            ${pendingList.map(o => `
              <tr class="${o.status === "PENDING" ? "tv-row-alert" : ""}">
                <td><strong>${escapeHtml(o.ward)}</strong><div class="tv-table-sub">${escapeHtml(o.tdp || "-")}</div></td>
                <td>${escapeHtml(o.week)}</td>
                <td class="num"><strong>${o.cases || 2}</strong></td>
                <td>${o.status === "PENDING" ? '<span class="tv-pill tv-pill-alert">Chưa XL</span>' : '<span class="tv-pill tv-pill-amber">Chờ XL L2</span>'}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;
      return;
    }

    if (id === "priority_wards") {
      const wk = snap.reportWeek || 49;
      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-purple">Top 10 Trọng điểm (Mục I.3 - Tuần ${wk})</span>`;
      const metrics = typeof window.getPriorityWardsMetrics === "function"
        ? window.getPriorityWardsMetrics(wk).slice(0, 10)
        : (macro.wards || []).slice().sort((a, b) => (b.sxh_cum || 0) - (a.sxh_cum || 0)).slice(0, 10).map(w => ({
            ward: w.ward, district: w.district, inWeek: w.sxh_w, cum: w.sxh_cum, rate: w.sxh_rate, sum4w: w.sxh_4w, odnCum: w.odn_cum
          }));

      body.innerHTML = `
        <table class="tv-table tv-table-compact">
          <thead>
            <tr><th>#</th><th>Xã/Phường</th><th class="num">T${wk}</th><th class="num">4 Tuần</th><th class="num">Lũy kế</th><th class="num">/100k</th><th class="num">ODN</th></tr>
          </thead>
          <tbody>
            ${metrics.map((m, idx) => `
              <tr>
                <td><span class="tv-rank">${idx + 1}</span></td>
                <td><strong>${escapeHtml(m.ward)}</strong> <span class="tv-muted-inline">(${escapeHtml(m.district)})</span></td>
                <td class="num"><strong class="tv-text-red">${fmtNum(m.inWeek)}</strong></td>
                <td class="num">${fmtNum(m.sum4w)}</td>
                <td class="num"><strong>${fmtNum(m.cum)}</strong></td>
                <td class="num">${(m.rate || 0).toFixed(1)}</td>
                <td class="num">${fmtNum(m.odnCum)}</td>
              </tr>`).join("")}
          </tbody>
        </table>`;
      return;
    }

    if (id === "campaign_muc_vi") {
      const wk = snap.reportWeek || 49;
      if (badge) badge.innerHTML = `<span class="tv-tag tv-tag-green">Ra quân 02 Tuần/Lần (Mục VI)</span>`;
      const metrics = typeof window.getPriorityWardsMetrics === "function" ? window.getPriorityWardsMetrics(wk) : [];
      const group2 = metrics.filter(m => !m.isPriority20).slice().sort((a, b) => b.cum - a.cum);
      const maxCum = group2.length > 0 ? Math.max(...group2.map(m => m.cum || 0), 1) : 1;

      body.innerHTML = `
        <div class="tv-campaign-col tv-camp-normal">
          <div class="tv-camp-title"><i class="fa-solid fa-calendar-check"></i> CÁC ĐỊA PHƯƠNG DUY TRÌ RA QUÂN 02 TUẦN / LẦN (${group2.length} xã/phường)</div>
          <div style="display:grid; grid-template-columns:repeat(2, minmax(0,1fr)); gap:8px;">
            ${group2.slice(0, 12).map(m => {
              const pct = Math.min(100, Math.max(10, Math.round(((m.cum || 0) / maxCum) * 100)));
              const barColor = m.cum >= 180 ? "#f97316" : (m.cum >= 80 ? "#eab308" : "#22c55e");
              return `
                <div style="padding:6px 8px; border-radius:8px; background:rgba(15,23,42,0.45); border:1px solid rgba(148,163,184,0.16);">
                  <div style="display:flex; justify-content:space-between; font-size:0.78rem; margin-bottom:4px;">
                    <strong>${escapeHtml(m.ward)}</strong>
                    <span style="color:${barColor}; font-weight:700;">${fmtNum(m.cum)} ca</span>
                  </div>
                  <div class="tv-bar"><div class="tv-bar-fill" style="width:${pct}%; background:${barColor};"></div></div>
                </div>`;
            }).join("")}
          </div>
        </div>`;
    }
  }

  function renderTrendChart() {
    const canvas = document.getElementById("tv-chart-trend");
    const macro = window.CDC_2026_MACRO_DATA;
    if (!canvas || !macro || typeof Chart === "undefined") return;

    const curve = macro.sxhEpiCurve;
    const wk = macro.currentReportWeek || 50;
    const labels = [];
    for (let w = 1; w <= 52; w++) labels.push("T" + w);

    const sxh26 = curve?.y2026
      ? curve.y2026.map((v, idx) => (idx < wk ? v : null))
      : (macro.weeklyTrends || []).map(t => t.sxh_2026 ?? t.sxh ?? 0);
    const thresh = curve?.thresholdMean2SD || [];
    const sxh22 = curve?.y2022 || [];
    const sxh19 = curve?.y2019 || [];

    const isLight = document.body.classList.contains("light-theme") || document.documentElement.getAttribute("data-theme") === "light";
    const textColor = isLight ? "#1e293b" : "#e2e8f0";
    const gridColor = isLight ? "rgba(15,23,42,0.08)" : "rgba(255,255,255,0.08)";

    tvState.tvCharts.trend = new Chart(canvas.getContext("2d"), {
      type: "line",
      data: {
        labels,
        datasets: [
          { label: "SXH Năm 2026", data: sxh26, borderColor: "#f97316", backgroundColor: "rgba(249,115,22,0.14)", borderWidth: 3, tension: 0.3, fill: true, pointRadius: 2 },
          { label: "TB 5 năm (2020–2025, trừ 2022) + 2×SD", data: thresh, borderColor: "#a855f7", borderDash: [6, 4], borderWidth: 2.3, tension: 0.3, fill: false, pointRadius: 0 },
          { label: "SXH Năm 2022", data: sxh22, borderColor: "#ef4444", borderWidth: 2, tension: 0.3, fill: false, pointRadius: 1 },
          { label: "SXH Năm 2019", data: sxh19, borderColor: "#38bdf8", borderWidth: 2, tension: 0.3, fill: false, pointRadius: 1 }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: { labels: { color: textColor, font: { size: 13, weight: "600" } } }
        },
        scales: {
          x: { ticks: { color: textColor, maxTicksLimit: 13, font: { size: 11 } }, grid: { color: gridColor } },
          y: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: gridColor }, beginAtZero: true }
        }
      }
    });
  }

  function renderStructureCharts() {
    const pieCanvas = document.getElementById("tv-chart-pie");
    const regCanvas = document.getElementById("tv-chart-regions");
    const macro = window.CDC_2026_MACRO_DATA;
    if (!macro || typeof Chart === "undefined") return;

    const isLight = document.body.classList.contains("light-theme") || document.documentElement.getAttribute("data-theme") === "light";
    const textColor = isLight ? "#1e293b" : "#e2e8f0";

    if (pieCanvas) {
      const fetp = macro.annualSxhFetp || {
        avg2020_2025: 4945,
        years: [
          { year: 2016, cases: 8576 }, { year: 2017, cases: 7135 }, { year: 2018, cases: 9722 },
          { year: 2019, cases: 20219 }, { year: 2020, cases: 5106 }, { year: 2021, cases: 2697 },
          { year: 2022, cases: 33955 }, { year: 2023, cases: 7141 }, { year: 2024, cases: 5435 },
          { year: 2025, cases: 4176 }, { year: 2026, cases: 19365 }
        ]
      };
      tvState.tvCharts.pie = new Chart(pieCanvas.getContext("2d"), {
        type: "bar",
        data: {
          labels: fetp.years.map(y => String(y.year)),
          datasets: [
            {
              type: "bar",
              label: "SXH theo năm (FETP)",
              data: fetp.years.map(y => y.cases),
              backgroundColor: fetp.years.map(y => y.year === 2026 ? "#f97316" : "#38bdf8"),
              borderRadius: 4
            },
            {
              type: "line",
              label: `TB 2020–2025 (${fmtNum(fetp.avg2020_2025 || 4945)})`,
              data: fetp.years.map(() => fetp.avg2020_2025 || 4945),
              borderColor: "#facc15",
              borderDash: [5, 4],
              borderWidth: 2,
              pointRadius: 0
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { position: "bottom", labels: { color: textColor, font: { size: 11, weight: "600" } } }
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 10 } }, grid: { display: false } },
            y: { ticks: { color: textColor, font: { size: 10 } }, beginAtZero: true }
          }
        }
      });
    }

    if (regCanvas) {
      const distAgg = {};
      (macro.wards || []).forEach(w => {
        const d = w.district || "Khác";
        distAgg[d] = (distAgg[d] || 0) + (w.total_cum || 0);
      });
      const topRegs = Object.entries(distAgg).sort((a, b) => b[1] - a[1]).slice(0, 8);
      tvState.tvCharts.regions = new Chart(regCanvas.getContext("2d"), {
        type: "bar",
        data: {
          labels: topRegs.map(x => x[0]),
          datasets: [{
            label: "Tổng ca tích lũy 2026",
            data: topRegs.map(x => x[1]),
            backgroundColor: "#38bdf8",
            borderRadius: 6
          }]
        },
        options: {
          indexAxis: "y",
          responsive: true,
          maintainAspectRatio: false,
          animation: false,
          plugins: {
            legend: { display: false }
          },
          scales: {
            x: { ticks: { color: textColor, font: { size: 11 } }, grid: { color: "rgba(148,163,184,0.12)" } },
            y: { ticks: { color: textColor, font: { size: 11, weight: "600" } }, grid: { display: false } }
          }
        }
      });
    }
  }

  function renderTvOdnMap() {
    const mapEl = document.getElementById("tv-odn-map");
    if (!mapEl || typeof L === "undefined") return;

    const tileUrl = "https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}";
    const subdomains = ["0", "1", "2", "3"];

    const map = L.map(mapEl, { zoomControl: true, attributionControl: false }).setView([15.96, 108.15], 10);
    L.tileLayer(tileUrl, { subdomains, maxZoom: 19 }).addTo(map);
    const layer = L.layerGroup().addTo(map);

    const list = window.state?.odnList || window.ODN_SXH_DATA || [];
    list.forEach(o => {
      if (!o.lat || !o.lng) return;
      const color = o.status === "PENDING" ? "#ef4444" : (o.status === "DONE_1" ? "#f59e0b" : "#22c55e");
      if (o.status === "PENDING") {
        L.circle([o.lat, o.lng], {
          radius: 220,
          color: "#ef4444",
          weight: 1.5,
          fillColor: "#ef4444",
          fillOpacity: 0.14
        }).addTo(layer);
      }
      const m = L.circleMarker([o.lat, o.lng], {
        radius: o.status === "PENDING" ? 7 : 5,
        color: "#ffffff",
        weight: 1.2,
        fillColor: color,
        fillOpacity: 0.92
      });
      const stLabel = o.status === "PENDING" ? "Chưa xử lý" : (o.status === "DONE_1" ? "Đã XL Lần 1" : "Hoàn thành Lần 2");
      m.bindPopup(`
        <div style="font-family:Inter,sans-serif;font-size:12px;line-height:1.45;">
          <strong>${escapeHtml(o.ward)}</strong> — ${escapeHtml(o.tdp || "")}<br/>
          Tuần: <b>${escapeHtml(o.week)}</b> • Số ca: <b>${o.cases || 2}</b><br/>
          Trạng thái: <b style="color:${color}">${stLabel}</b>
        </div>`);
      m.addTo(layer);
    });

    tvState.tvMap = map;
    tvState.tvMapLayer = layer;
    setTimeout(() => map.invalidateSize(), 200);
  }

  function updateTicker(snap, spike) {
    const tickerEl = document.getElementById("tv-ticker-track");
    if (!tickerEl) return;
    const items = [
      `📊 TỔNG HỢP CDC ĐÀ NẴNG 2026: ${fmtNum(snap.totalCases2026)} CA (SXH: ${fmtNum(snap.sxhTotal)} • TCM: ${fmtNum(snap.tcmTotal)} • ODN SXH: ${fmtNum(snap.sxhOdnTotal)})`,
      `⚡ REALTIME TUẦN ${snap.ongoingWeek}: ${fmtNum(snap.ongoingTotal || (snap.sxhThisWeek + snap.tcmThisWeek))} CA (SXH: ${fmtNum(snap.ongoingSxh || snap.sxhThisWeek)}, TCM: ${fmtNum(snap.ongoingTcm || snap.tcmThisWeek)})`,
      `🦟 GIÁM SÁT ODN SXH: ${fmtNum(snap.odnPending)} Ổ CHƯA XỬ LÝ • ${fmtNum(snap.odnDone1)} ĐÃ XL LẦN 1 • ${fmtNum(snap.odnDone2)} HOÀN THÀNH LẦN 2`
    ];
    if (spike.surgingWards.length > 0) {
      items.unshift(`🚨 CẢNH BÁO TĂNG ĐỘT BIẾN: ${spike.surgingWards.map(w => `${w.ward} (${w.sxh} SXH)`).join(", ")}`);
    }
    if (tvState.config.customTickerText) {
      items.push(`📢 ${tvState.config.customTickerText}`);
    }
    const content = items.join("   ✦   ");
    tickerEl.innerText = `${content}   ✦   ${content}`;
  }

  function openSettings() {
    const modal = document.getElementById("modal-tv-settings");
    if (!modal) return;
    renderSettingsModalBody();
    modal.style.display = "flex";
  }

  function closeSettings() {
    const modal = document.getElementById("modal-tv-settings");
    if (modal) modal.style.display = "none";
  }

  function renderSettingsModalBody() {
    const container = document.getElementById("tv-settings-widgets-list");
    if (container) {
      container.innerHTML = WIDGET_META.map(w => {
        const checked = tvState.config.widgets[w.id] ? "checked" : "";
        return `
          <label class="tv-setting-chk">
            <input type="checkbox" data-tv-widget="${w.id}" ${checked} />
            <div class="tv-setting-chk-text">
              <div><i class="fa-solid ${w.icon}"></i> <strong>${escapeHtml(w.name)}</strong></div>
              <small>${escapeHtml(w.desc)}</small>
            </div>
          </label>`;
      }).join("");
    }

    const layoutSel = document.getElementById("tv-cfg-layout");
    const slideSel = document.getElementById("tv-cfg-slide-sec");
    const pollSel = document.getElementById("tv-cfg-poll-sec");
    const spikeInp = document.getElementById("tv-cfg-spike-pct");
    const tickerInp = document.getElementById("tv-cfg-ticker-text");

    if (layoutSel) layoutSel.value = tvState.config.layoutMode;
    if (slideSel) slideSel.value = String(tvState.config.slideSeconds);
    if (pollSel) pollSel.value = String(tvState.config.pollSeconds);
    if (spikeInp) spikeInp.value = String(tvState.config.spikeThresholdPct);
    if (tickerInp) tickerInp.value = tvState.config.customTickerText || "";

    document.querySelectorAll(".tv-preset-btn").forEach(btn => {
      btn.classList.toggle("active", btn.dataset.preset === tvState.config.preset);
    });
  }

  function applyPreset(presetKey) {
    const preset = PRESETS[presetKey];
    if (!preset) return;
    tvState.config.preset = presetKey;
    tvState.config.widgets = Object.assign({}, preset.widgets);
    renderSettingsModalBody();
  }

  function saveSettingsFromModal() {
    document.querySelectorAll("[data-tv-widget]").forEach(cb => {
      tvState.config.widgets[cb.dataset.tvWidget] = cb.checked;
    });
    const layoutSel = document.getElementById("tv-cfg-layout");
    const slideSel = document.getElementById("tv-cfg-slide-sec");
    const pollSel = document.getElementById("tv-cfg-poll-sec");
    const spikeInp = document.getElementById("tv-cfg-spike-pct");
    const tickerInp = document.getElementById("tv-cfg-ticker-text");

    if (layoutSel) tvState.config.layoutMode = layoutSel.value === "carousel" ? "carousel" : "grid";
    if (slideSel) tvState.config.slideSeconds = parseInt(slideSel.value, 10) || 25;
    if (pollSel) tvState.config.pollSeconds = parseInt(pollSel.value, 10) ?? 60;
    if (spikeInp) tvState.config.spikeThresholdPct = Math.max(5, parseInt(spikeInp.value, 10) || 30);
    if (tickerInp) tvState.config.customTickerText = tickerInp.value.trim();

    saveConfig(tvState.config);
    closeSettings();
    tvState.currentSlideIndex = 0;
    renderWallboard();
    startAutoPolling();
    startCarouselTimer();
  }

  function triggerDemoSpike(target = "sxh", message = "CẢNH BÁO REALTIME: Số ca SXH mới phát sinh tăng đột biến tại cơ sở y tế (+12 ca trong phiên vừa qua)!") {
    tvState.spikeAlert = { target, message, at: Date.now() };
    if (tvState.spikeClearTimer) clearTimeout(tvState.spikeClearTimer);
    renderWallboard();
    tvState.spikeClearTimer = setTimeout(() => {
      tvState.spikeAlert = null;
      renderWallboard();
    }, 30000);
  }

  // Lắng nghe sự kiện đồng bộ dữ liệu realtime từ app.js
  window.addEventListener("cdc:data-updated", (e) => {
    if (e.detail?.delta) {
      tvState.lastDelta = e.detail.delta;
    }
    if (tvState.active) {
      renderWallboard();
    }
  });

  // Auto-open nếu URL có ?mode=tv hoặc #tv
  document.addEventListener("DOMContentLoaded", () => {
    try {
      const params = new URLSearchParams(window.location.search);
      if (params.get("mode") === "tv" || window.location.hash === "#tv") {
        // Đợi nhẹ để loadData() hoàn tất khởi tạo dữ liệu ban đầu
        setTimeout(() => enterTvMode(false), 120);
      }
    } catch (_) {}
  });

  window.tvWallboard = {
    enter: () => enterTvMode(true),
    exit: () => exitTvMode(),
    render: () => renderWallboard(),
    pollNow: () => triggerTvLivePoll(true),
    nextSlide,
    prevSlide,
    toggleCarouselPause,
    toggleFullscreen,
    openSettings,
    closeSettings,
    applyPreset,
    saveSettingsFromModal,
    triggerDemoSpike,
    getConfig: () => tvState.config,
    isActive: () => tvState.active
  };
})();
