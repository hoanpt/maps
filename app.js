/**
 * ============================================================================
 * CDC ĐÀ NẴNG - HỆ THỐNG BẢN ĐỒ DỊCH TỄ HỌC SỐ (DIGITAL EPIDEMIOLOGY MAP)
 * Core Application Engine & GIS Module
 * ============================================================================
 */

// STATE MANAGEMENT
const state = {
  rawCases: [],
  filteredCases: [],
  odnList: [],
  filteredOdnList: [],
  facilities: [],
  districtsGeo: null,
  sidebarMapMode: "odn", // "odn" (mặc định cho TYT, UBND, Admin) | "cases" (chỉ Admin / phân quyền)
  activeDisease: "ALL",
  activeDiagType: "ALL",
  activeWard: "ALL",
  activeStatus: "ALL",
  activeMonth: "ALL",
  odnFilterWeek: "ALL",
  odnFilterWard: "ALL",
  odnFilterStatus: "ALL",
  odnFilterCoord: "ALL",
  odnAllWeeks: [],
  isSimulating: false,
  simCases: [],
  isPlayingTime: false,
  playInterval: null,
  allMonths: [],
  charts: {
    disease: null,
    trend: null,
    ward: null
  },
  guestCharts: {
    trend: null,
    disease: null,
    districts: null,
    sxhdHeavy: null,
    labSxh: null
  },
  activeGuestSection: "sec-overview",
  infectiousWeek: 50,
  heavyChartMode: "month",
  labChartMode: "mac",
  expandedLists: {
    hotspotsAreas: false,
    priority20: false,
    campaign2w: false,
    districtsRisk: false,
    districtsTable: false,
    homeGisList: false
  },
  homeGisFullscreen: false,
  guestDistrictFilter: "all",
  guestRegionStats: [],
  priorityWeek: 50,
  prioritySort: "odn4w",
  campaignLiveMap: null,
  execHotspotWeeks: 1,
  execHotspotDisease: "ALL",
  selectedExecHotspot: null,
  homeGisOverlay: "campaign",
  homeGisSelectedWard: "ALL",
  homeGisListFilter: "ALL",
  currentMainView: "dashboard"
};
window.state = state;

// MAP & LAYERS
let map;
let baseLayers = {};
let layerGroups = {
  districts: null,      // Layer 1: Ranh giới hành chính
  wardPolygons: null,   // Layer Polygon: Bôi màu ranh giới 94 Xã/Phường (Đỏ / Cam / Xanh)
  portalWards: null,    // Layer Portal: 20 xã/phường 01w vs 02w & chỉ số từ Portal
  odnMarkers: null,     // Layer ODN: Ổ dịch nhỏ SXH (Sheet ODN SXH)
  tcmMarkers: null,     // Layer TCM: Điểm nóng Tay chân miệng trên bản đồ
  caseMarkers: null,    // Layer 2: Điểm ca bệnh chi tiết (Admin / phân quyền)
  bufferZone: null,     // Layer 3: Vùng đệm 200m ODN / ca SXH
  heatmap: null,        // Layer 4: Bản đồ nhiệt Leaflet.heat
  choropleth: null,     // Layer 5: Phân vùng nguy cơ
  facilities: null,     // Layer 7: Cơ sở y tế & Nguồn lực
  simulation: null      // Lớp ca bệnh giả lập
};

// MÃ MÀU CHUẨN CÁC BỆNH TRUYỀN NHIỄM
const DISEASE_COLORS = {
  SXH: "#f97316",      // Sốt xuất huyết: Cam
  TCM: "#eab308",      // Tay chân miệng: Vàng
  CUM: "#06b6d4",      // Cúm: Xanh cyan
  LAO: "#a855f7",      // Lao: Tím
  SOI: "#ef4444",      // Sởi: Đỏ
  SOT_RET: "#842029",  // Sốt rét: Nâu đỏ
  KHAC: "#64748b"      // Khác: Xám
};

const DISEASE_LABELS = {
  ALL: "Tất cả bệnh",
  SXH: "Sốt xuất huyết Dengue",
  TCM: "Tay - Chân - Miệng",
  CUM: "Cúm",
  LAO: "Bệnh Lao",
  SOI: "Sởi",
  SOT_RET: "Sốt rét",
  KHAC: "Bệnh khác"
};

// DANH SÁCH 20 XÃ/PHƯỜNG NGUY CƠ CAO (RA QUÂN DIỆT LĂNG QUĂNG/BỌ GẬY 01 TUẦN/LẦN - TUẦN 50)
const CANONICAL_HIGH_RISK_20_W50 = [
  { ward: "Phường Ngũ Hành Sơn", cases4w: 1076, odn4w: 33 },
  { ward: "Phường An Khê", cases4w: 480, odn4w: 32 },
  { ward: "Phường Sơn Trà", cases4w: 413, odn4w: 16 },
  { ward: "Phường Liên Chiểu", cases4w: 256, odn4w: 14 },
  { ward: "Phường Hòa Xuân", cases4w: 201, odn4w: 13 },
  { ward: "Phường Thanh Khê", cases4w: 418, odn4w: 12 },
  { ward: "Phường An Hải", cases4w: 337, odn4w: 12 },
  { ward: "Phường Cẩm Lệ", cases4w: 397, odn4w: 12 },
  { ward: "Xã Thăng Bình", cases4w: 327, odn4w: 12 },
  { ward: "Phường Hải Vân", cases4w: 211, odn4w: 10 },
  { ward: "Phường Hòa Cường", cases4w: 304, odn4w: 9 },
  { ward: "Phường Điện Bàn Đông", cases4w: 527, odn4w: 9 },
  { ward: "Phường Điện Bàn Bắc", cases4w: 250, odn4w: 9 },
  { ward: "Phường Hòa Khánh", cases4w: 204, odn4w: 8 },
  { ward: "Phường Hải Châu", cases4w: 246, odn4w: 6 },
  { ward: "Xã Hòa Tiến", cases4w: 62, odn4w: 6 },
  { ward: "Xã Núi Thành", cases4w: 66, odn4w: 6 },
  { ward: "Xã Thăng Trường", cases4w: 132, odn4w: 6 },
  { ward: "Xã Đại Lộc", cases4w: 130, odn4w: 6 },
  { ward: "Xã Hòa Vang", cases4w: 40, odn4w: 5 }
];
const CANONICAL_HIGH_RISK_20_MAP = new Map(
  CANONICAL_HIGH_RISK_20_W50.map((x, idx) => [x.ward, { ...x, order: idx }])
);
window.CANONICAL_HIGH_RISK_20_W50 = CANONICAL_HIGH_RISK_20_W50;

// ============================================================================
// QUẢN LÝ GIAO DIỆN CHẾ ĐỘ SÁNG / TỐI (THEME MANAGER)
// ============================================================================
function initTheme() {
  const saved = localStorage.getItem("CDC_THEME_MODE") || "dark";
  applyTheme(saved, false);
}
window.initTheme = initTheme;

function toggleTheme() {
  const current = document.documentElement.getAttribute("data-theme") || "dark";
  const nextTheme = current === "dark" ? "light" : "dark";
  applyTheme(nextTheme, true);
}
window.toggleTheme = toggleTheme;

function applyTheme(theme, save = true) {
  if (save) {
    try {
      localStorage.setItem("CDC_THEME_MODE", theme);
    } catch (e) {}
  }

  document.documentElement.setAttribute("data-theme", theme);
  if (theme === "light") {
    document.documentElement.classList.add("light-theme");
    if (document.body) document.body.classList.add("light-theme");
  } else {
    document.documentElement.classList.remove("light-theme");
    if (document.body) document.body.classList.remove("light-theme");
  }

  // Cập nhật biểu tượng và chữ hiển thị trên nút toggle
  const icon = document.getElementById("theme-toggle-icon");
  const text = document.getElementById("theme-toggle-text");
  const btn = document.getElementById("btn-toggle-theme");

  if (theme === "light") {
    if (icon) {
      icon.className = "fa-solid fa-moon";
      icon.style.color = "#3b82f6";
    }
    if (text) text.innerText = "Giao Diện Sáng";
    if (btn) btn.title = "Đang ở chế độ Sáng. Bấm để chuyển sang chế độ Tối";
  } else {
    if (icon) {
      icon.className = "fa-solid fa-sun";
      icon.style.color = "#fbbf24";
    }
    if (text) text.innerText = "Giao Diện Tối";
    if (btn) btn.title = "Đang ở chế độ Tối. Bấm để chuyển sang chế độ Sáng";
  }

  // Cập nhật màu sắc biểu đồ Chart.js
  updateChartsTheme(theme);

  // Cập nhật bản đồ Leaflet
  updateMapTheme(theme);

  // Thông báo cập nhật lại watermark theo chế độ sáng / tối
  window.dispatchEvent(new CustomEvent("theme:changed", { detail: { theme } }));
}
window.applyTheme = applyTheme;

function updateChartsTheme(theme) {
  const isLight = (theme === "light");
  const tickColor = isLight ? "#64748b" : "#94a3b8";
  const labelColor = isLight ? "#1e293b" : "#f8fafc";
  const legendColor = isLight ? "#334155" : "#cbd5e1";
  const gridColor = isLight ? "rgba(203, 213, 225, 0.6)" : "rgba(51, 65, 85, 0.35)";
  const doughnutBorder = isLight ? "#ffffff" : "#0f172a";

  // Guest Charts
  if (state.guestCharts) {
    if (state.guestCharts.trend) {
      const c = state.guestCharts.trend;
      if (c.options.scales && c.options.scales.x) {
        c.options.scales.x.ticks.color = tickColor;
      }
      if (c.options.scales && c.options.scales.y) {
        c.options.scales.y.ticks.color = tickColor;
        c.options.scales.y.grid.color = gridColor;
      }
      if (c.options.plugins && c.options.plugins.legend && c.options.plugins.legend.labels) {
        c.options.plugins.legend.labels.color = legendColor;
      }
      c.update("none");
    }

    if (state.guestCharts.disease) {
      const c = state.guestCharts.disease;
      if (c.options.scales && c.options.scales.x) {
        c.options.scales.x.ticks.color = tickColor;
      }
      if (c.options.scales && c.options.scales.y) {
        c.options.scales.y.ticks.color = tickColor;
        c.options.scales.y.grid.color = gridColor;
      }
      if (c.options.plugins && c.options.plugins.legend) {
        c.options.plugins.legend.labels.color = legendColor;
      }
      c.update("none");
    }

    if (state.guestCharts.districts) {
      const c = state.guestCharts.districts;
      if (c.options.scales && c.options.scales.x) {
        c.options.scales.x.ticks.color = tickColor;
        c.options.scales.x.grid.color = gridColor;
      }
      if (c.options.scales && c.options.scales.y) {
        c.options.scales.y.ticks.color = labelColor;
      }
      if (c.options.plugins && c.options.plugins.legend) {
        c.options.plugins.legend.labels.color = legendColor;
      }
      c.update("none");
    }
    ["sxhdHeavy", "labSxh"].forEach(k => {
      const c = state.guestCharts[k];
      if (!c) return;
      if (c.options.scales && c.options.scales.x) {
        c.options.scales.x.ticks.color = tickColor;
      }
      if (c.options.scales && c.options.scales.y) {
        c.options.scales.y.ticks.color = tickColor;
        c.options.scales.y.grid.color = gridColor;
      }
      if (c.options.plugins && c.options.plugins.legend && c.options.plugins.legend.labels) {
        c.options.plugins.legend.labels.color = legendColor;
      }
      c.update("none");
    });
  }

  // Sidebar Charts
  if (state.charts) {
    if (state.charts.disease) {
      const c = state.charts.disease;
      if (c.options.plugins && c.options.plugins.legend) {
        c.options.plugins.legend.labels.color = tickColor;
      }
      c.update("none");
    }
    if (state.charts.trend) {
      const c = state.charts.trend;
      if (c.options.scales && c.options.scales.x) c.options.scales.x.ticks.color = tickColor;
      if (c.options.scales && c.options.scales.y) {
        c.options.scales.y.ticks.color = tickColor;
        c.options.scales.y.grid.color = gridColor;
      }
      c.update("none");
    }
  }
}

function updateMapTheme(theme) {
  if (typeof map === "undefined" || !map || typeof baseLayers === "undefined" || !baseLayers) return;
  const isLight = (theme === "light");
  const layerSelect = document.getElementById("select-base-layer");
  if (layerSelect) {
    if (!isLight && layerSelect.value === "light") {
      layerSelect.value = "dark";
      layerSelect.dispatchEvent(new Event("change"));
    } else if (isLight && layerSelect.value === "dark") {
      layerSelect.value = "light";
      layerSelect.dispatchEvent(new Event("change"));
    }
  }
}

// ============================================================================
// KHỞI ĐỘNG ỨNG DỤNG
// ============================================================================
document.addEventListener("DOMContentLoaded", async () => {
  console.log("Khởi động Hệ thống Bản đồ Dịch tễ học số CDC Đà Nẵng...");
  
  // Khởi tạo Chế độ Giao diện (Sáng / Tối)
  initTheme();
  
  try {
    // 1. Tải dữ liệu
    await loadData();
  } catch (err) {
    console.warn("Lỗi tải dữ liệu:", err);
  }

  try {
    // 2. Gắn khung Bản đồ GIS vào cuối Trang chủ công khai & khởi tạo Leaflet
    mountGisMapContainer("home");
    initMap();
  } catch (err) {
    console.error("Lỗi khởi tạo bản đồ:", err);
  }

  try {
    // 3. Khởi tạo UI tương tác & Sự kiện
    initUIEvents();
  } catch (err) {
    console.warn("Lỗi khởi tạo UI:", err);
  }

  try {
    // 4. Khởi tạo các biểu đồ Chart.js (Sidebar & Guest Dashboard)
    initCharts();
    initGuestCharts();
    initClinicalReportsCharts();
    initInfectiousWeekSelector();
    updateChartsTheme(document.documentElement.getAttribute("data-theme") || "dark");
  } catch (err) {
    console.warn("Lỗi khởi tạo biểu đồ:", err);
  }

  try {
    // 5. Áp dụng trạng thái đăng nhập (Bắt buộc đăng nhập từ đầu mới mở khóa dữ liệu & bản đồ)
    try {
      const urlParams = new URLSearchParams(window.location.search);
      if (urlParams.get("mode") === "tv" || window.location.hash === "#tv") {
        window._pendingTvMode = true;
      }
    } catch (_) {}

    if (typeof updateAuthUI === "function") {
      updateAuthUI();
    } else {
      updateViewMode();
    }

    if (window.authService && window.authService.isAuthenticated()) {
      applyOdnFilters();
      applyFilters();
      updateGuestDashboard();
      setGuestSection(state.activeGuestSection || "sec-overview");
    }

    document.addEventListener("keydown", (ev) => {
      if (ev.key === "Escape" && state.homeGisFullscreen) {
        toggleHomeGisFullscreen(false);
      }
    });
    
    // 6. Đồng bộ ngầm dữ liệu Google Sheet 2026 của CDC Đà Nẵng (nếu có mạng)
    if (window.cdcMacroService) {
      setTimeout(() => {
        window.cdcMacroService.syncLive(false).catch(e => console.warn("Background sync warning:", e));
      }, 1000);
    }
  } catch (err) {
    console.warn("Lỗi lọc dữ liệu ban đầu:", err);
  }
});

// ============================================================================
// HỆ THỐNG LƯU TRỮ DỮ LIỆU BỀN VỮNG INDEXEDDB (HỖ TRỢ DATASET LỚN > 5MB)
// ============================================================================
const IDB_CONFIG = {
  dbName: "CDCDanangDB",
  version: 1,
  storeName: "epidemiology_custom"
};

function openEpidemiologyDB() {
  return new Promise((resolve) => {
    if (typeof window === "undefined" || !window.indexedDB) {
      resolve(null);
      return;
    }
    const req = window.indexedDB.open(IDB_CONFIG.dbName, IDB_CONFIG.version);
    req.onupgradeneeded = (e) => {
      const db = e.target.result;
      if (!db.objectStoreNames.contains(IDB_CONFIG.storeName)) {
        db.createObjectStore(IDB_CONFIG.storeName, { keyPath: "key" });
      }
    };
    req.onsuccess = (e) => resolve(e.target.result);
    req.onerror = (e) => {
      console.warn("Lỗi mở IndexedDB:", e.target.error);
      resolve(null);
    };
  });
}

async function saveCustomCasesToIDB(cases, meta = {}) {
  try {
    const db = await openEpidemiologyDB();
    if (!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction([IDB_CONFIG.storeName], "readwrite");
      const store = tx.objectStore(IDB_CONFIG.storeName);
      store.put({
        key: "custom_dataset",
        cases: cases,
        meta: {
          updatedAt: new Date().toISOString(),
          total: cases.length,
          source: meta.source || "excel",
          fileName: meta.fileName || "",
          sheetUrl: meta.sheetUrl || ""
        }
      });
      tx.oncomplete = () => resolve(true);
      tx.onerror = (e) => {
        console.warn("Lỗi ghi IndexedDB:", e.target.error);
        resolve(false);
      };
    });
  } catch (err) {
    console.warn("Lỗi saveCustomCasesToIDB:", err);
    return false;
  }
}

async function loadCustomCasesFromIDB() {
  try {
    const db = await openEpidemiologyDB();
    if (!db) return null;
    return new Promise((resolve) => {
      const tx = db.transaction([IDB_CONFIG.storeName], "readonly");
      const store = tx.objectStore(IDB_CONFIG.storeName);
      const req = store.get("custom_dataset");
      req.onsuccess = (e) => resolve(e.target.result || null);
      req.onerror = (e) => {
        console.warn("Lỗi đọc IndexedDB:", e.target.error);
        resolve(null);
      };
    });
  } catch (err) {
    console.warn("Lỗi loadCustomCasesFromIDB:", err);
    return null;
  }
}

async function clearCustomCasesFromIDB() {
  try {
    const db = await openEpidemiologyDB();
    if (!db) return false;
    return new Promise((resolve) => {
      const tx = db.transaction([IDB_CONFIG.storeName], "readwrite");
      const store = tx.objectStore(IDB_CONFIG.storeName);
      store.delete("custom_dataset");
      tx.oncomplete = () => resolve(true);
      tx.onerror = () => resolve(false);
    });
  } catch (err) {
    console.warn("Lỗi clearCustomCasesFromIDB:", err);
    return false;
  }
}

// ============================================================================
// TẢI DỮ LIỆU (Tự động thích ứng cả mở file:// và http://)
// ============================================================================
async function loadData() {
  // 1. Kiểm tra xem có file Excel tùy chỉnh / Google Sheet lưu trong IndexedDB không
  try {
    const idbResult = await loadCustomCasesFromIDB();
    if (idbResult && Array.isArray(idbResult.cases) && idbResult.cases.length > 0) {
      state.rawCases = idbResult.cases;
      state.isCustomExcelLoaded = true;
      state.customMeta = idbResult.meta || {};
      console.log(`Đã tải ${idbResult.cases.length} ca bệnh từ IndexedDB (${state.customMeta.source || 'tùy chỉnh'}).`);
    } else {
      // Fallback kiểm tra localStorage (nếu có bản cũ)
      const customDataStr = localStorage.getItem("CDC_CUSTOM_EPIDEMIOLOGY_DATA");
      if (customDataStr) {
        const parsed = JSON.parse(customDataStr);
        if (Array.isArray(parsed) && parsed.length > 0) {
          state.rawCases = parsed;
          state.isCustomExcelLoaded = true;
          saveCustomCasesToIDB(parsed, { source: "excel" });
          localStorage.removeItem("CDC_CUSTOM_EPIDEMIOLOGY_DATA");
        }
      }
    }
  } catch (err) {
    console.warn("Lỗi đọc dữ liệu tùy chỉnh:", err);
  }

  // Nếu chưa có dữ liệu tùy chỉnh, nạp bộ dữ liệu mặc định ban đầu
  if (!state.rawCases || state.rawCases.length === 0) {
    if (window.EPIDEMIOLOGY_DATA && window.EPIDEMIOLOGY_DATA.cases) {
      state.rawCases = window.EPIDEMIOLOGY_DATA.cases;
    } else {
      try {
        const resp = await fetch("data_epidemiology.json");
        const json = await resp.json();
        state.rawCases = json.cases || [];
      } catch (e) {
        console.warn("Không tải được data_epidemiology.json qua fetch:", e);
        state.rawCases = [];
      }
    }
  }

  // 2. Dữ liệu cơ sở y tế
  if (window.DANANG_FACILITIES) {
    state.facilities = window.DANANG_FACILITIES;
  } else {
    try {
      const resp = await fetch("danang_facilities.json");
      state.facilities = await resp.json();
    } catch (e) {
      state.facilities = [];
    }
  }

  // 3. Dữ liệu ranh giới quận huyện Đà Nẵng
  if (window.DANANG_DISTRICTS) {
    state.districtsGeo = window.DANANG_DISTRICTS;
  }

  // Chuẩn bị danh sách tháng
  const monthSet = new Set();
  state.rawCases.forEach(c => {
    if (c.dt && c.dt.length >= 7) {
      const m = c.dt.substring(0, 7);
      if (m.startsWith("2025") || m.startsWith("2026")) {
        monthSet.add(m);
      }
    }
  });
  state.allMonths = Array.from(monthSet).sort();

  // Populate danh sách xã/phường vào dropdown (cho chế độ Admin xem ca bệnh)
  populateWardDropdown();

  // Nạp dữ liệu Ổ dịch nhỏ SXH (Sheet ODN SXH)
  if (window.ODN_SXH_DATA && Array.isArray(window.ODN_SXH_DATA.records)) {
    state.odnList = window.ODN_SXH_DATA.records.slice();
  } else {
    state.odnList = [];
  }
  refreshOdnWeeksList();
  populateOdnFilters();

  // Populate time slider range
  initTimeSliderRange();

  // Khởi tạo khung tuần Địa bàn trọng điểm & Mục VI
  if (window.CDC_2026_MACRO_DATA && window.CDC_2026_MACRO_DATA.currentReportWeek) {
    state.priorityWeek = window.CDC_2026_MACRO_DATA.currentReportWeek;
  }
  initPriorityWeekSelector();

  // Khởi tạo trạng thái nguồn dữ liệu trong modal
  updateUploadStatusBanner();

  console.log(`Đã nạp thành công ${state.odnList.length} ODN SXH, ${state.rawCases.length} ca bệnh và ${state.facilities.length} cơ sở y tế.`);

  // 4. Kiểm tra tự động đồng bộ Google Sheets nếu Quản trị viên đã kích hoạt
  const autoSync = localStorage.getItem("CDC_GSHEET_AUTOSYNC") === "true";
  const gsheetUrl = localStorage.getItem("CDC_GSHEET_URL");
  if (autoSync && gsheetUrl) {
    setTimeout(() => {
      console.log("Đang tự động đồng bộ dữ liệu mới nhất từ Google Sheets...");
      syncFromGoogleSheets(gsheetUrl, true).catch(err => {
        console.warn("Lỗi auto-sync Google Sheets:", err);
      });
    }, 1200);
  }
}

// ============================================================================
// KHỞI TẠO BẢN ĐỒ LEAFLET
// ============================================================================
function initMap() {
  // Tọa độ trung tâm toàn TP Đà Nẵng (mở rộng) hiển thị trọn vẹn 94 Xã/Phường
  const DANANG_CENTER = [15.86, 108.08];
  
  map = L.map("map", {
    center: DANANG_CENTER,
    zoom: 10,
    minZoom: 9,
    maxZoom: 18,
    zoomControl: false
  });

  // Zoom control đặt ở góc dưới bên phải
  L.control.zoom({ position: "bottomright" }).addTo(map);

  // Thước tỉ lệ (Scale)
  L.control.scale({ imperial: false, position: "bottomright" }).addTo(map);

  // CHỈ DÙNG GOOGLE MAPS ĐỂ ĐƠN GIẢN, TRỰC QUAN VÀ CHI TIẾT TIẾNG VIỆT
  baseLayers = {
    google_street: L.tileLayer("https://mt{s}.google.com/vt/lyrs=m&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      attribution: '&copy; Google Maps',
      maxZoom: 20
    }),
    google_hybrid: L.tileLayer("https://mt{s}.google.com/vt/lyrs=y&x={x}&y={y}&z={z}", {
      subdomains: ["0", "1", "2", "3"],
      attribution: '&copy; Google Maps',
      maxZoom: 20
    })
  };

  // Mặc định sử dụng bản đồ Google Maps Đường phố tiếng Việt chi tiết
  baseLayers.google_street.addTo(map);
  baseLayers.google_street.bringToBack();

  // KHỞI TẠO CÁC LAYER GROUP
  layerGroups.districts = L.layerGroup().addTo(map);       // Layer 1
  layerGroups.wardPolygons = L.layerGroup().addTo(map);    // Layer Polygon 94 Xã/Phường (Đỏ / Cam / Xanh lá)
  layerGroups.portalWards = L.layerGroup().addTo(map);     // Layer Portal (chỉ số trên tâm Xã/Phường)
  layerGroups.choropleth = L.layerGroup();                 // Layer 5
  layerGroups.bufferZone = L.layerGroup().addTo(map);      // Layer 3 (Vùng đệm 200m)
  layerGroups.tcmMarkers = L.layerGroup().addTo(map);      // Lớp Tay chân miệng (TCM)
  
  // Layer ODN: MarkerCluster cho Ổ dịch nhỏ SXH (Mặc định hiển thị cho TYT, UBND & Admin)
  layerGroups.odnMarkers = L.markerClusterGroup({
    chunkedLoading: true,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    maxClusterRadius: 38,
    iconCreateFunction: function(cluster) {
      const count = cluster.getChildCount();
      let bg = "#f97316";
      if (count >= 15) bg = "#ef4444";
      else if (count >= 5) bg = "#ea580c";
      return new L.DivIcon({
        html: `<div style="background:${bg}; color:#fff; border:2px solid #fff; border-radius:9999px; width:34px; height:34px; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:11px; box-shadow:0 2px 10px ${bg}99;">${count}</div>`,
        className: 'odn-cluster-icon',
        iconSize: new L.Point(34, 34)
      });
    }
  }).addTo(map);

  // Layer 2: MarkerCluster cho điểm ca bệnh chi tiết (chỉ kích hoạt cho Admin / tài khoản được phân quyền)
  layerGroups.caseMarkers = L.markerClusterGroup({
    chunkedLoading: true,
    spiderfyOnMaxZoom: true,
    showCoverageOnHover: false,
    zoomToBoundsOnClick: true,
    maxClusterRadius: 45,
    iconCreateFunction: function(cluster) {
      const count = cluster.getChildCount();
      let cClass = 'marker-cluster-small';
      if (count > 100) cClass = 'marker-cluster-large';
      else if (count > 20) cClass = 'marker-cluster-medium';
      
      return new L.DivIcon({
        html: `<div><span>${count}</span></div>`,
        className: 'marker-cluster ' + cClass,
        iconSize: new L.Point(40, 40)
      });
    }
  });

  layerGroups.heatmap = L.layerGroup().addTo(map);         // Layer 4
  layerGroups.facilities = L.layerGroup().addTo(map);      // Layer 7
  layerGroups.simulation = L.layerGroup().addTo(map);      // Lớp giả lập

  // Render các lớp tĩnh ban đầu
  renderDistrictsLayer();
  renderFacilitiesLayer();

  // Sự kiện click bản đồ phục vụ Chế độ Giả lập (Simulation Mode)
  map.on("click", onMapClickSimulation);
}

// ============================================================================
// LAYER 1: RANH GIỚI HÀNH CHÍNH QUẬN/HUYỆN (GeoJSON)
// ============================================================================
function renderDistrictsLayer() {
  layerGroups.districts.clearLayers();
  if (!state.districtsGeo) return;

  L.geoJSON(state.districtsGeo, {
    interactive: !window.DANANG_WARDS_GEO,
    style: {
      color: "#06b6d4",
      weight: 1.5,
      opacity: 0.8,
      dashArray: "4, 4",
      fillColor: "#0891b2",
      fillOpacity: 0.04
    },
    onEachFeature: (feature, layer) => {
      const p = feature.properties || {};
      layer.bindTooltip(`<b>${p.name}</b><br>Dân số: ${p.population ? p.population.toLocaleString('vi-VN') : '---'}`, {
        sticky: true,
        direction: "top",
        className: "district-tooltip"
      });
    }
  }).addTo(layerGroups.districts);
}

// ============================================================================
// LAYER 7: MẠNG LƯỚI CƠ SỞ Y TẾ & NGUỒN LỰC CDC
// ============================================================================
function renderFacilitiesLayer() {
  layerGroups.facilities.clearLayers();
  if (!state.facilities || !state.facilities.length) return;

  state.facilities.forEach(fac => {
    let iconColor = "#3b82f6";
    let iconChar = "H";
    let badgeClass = "badge-hospital";

    if (fac.type === "CDC") {
      iconColor = "#ef4444";
      iconChar = "CDC";
      badgeClass = "badge-cdc";
    } else if (fac.type === "TTYT") {
      iconColor = "#10b981";
      iconChar = "TT";
      badgeClass = "badge-ttyt";
    }

    const customIcon = L.divIcon({
      className: "facility-marker-icon",
      html: `
        <div style="
          background: ${iconColor};
          color: #fff;
          width: 28px;
          height: 28px;
          border-radius: 6px;
          display: flex;
          align-items: center;
          justify-content: center;
          font-weight: 700;
          font-size: 11px;
          border: 2px solid #ffffff;
          box-shadow: 0 0 10px ${iconColor};
        ">${iconChar}</div>
      `,
      iconSize: [28, 28],
      iconAnchor: [14, 14]
    });

    const marker = L.marker([fac.lat, fac.lng], { icon: customIcon });
    
    const popupContent = `
      <div class="case-popup">
        <div class="case-popup-header">
          <span class="case-popup-title">${fac.name}</span>
          <span class="badge-disease ${badgeClass}" style="background:${iconColor}22; color:${iconColor}; border:1px solid ${iconColor}66;">${fac.level}</span>
        </div>
        <div class="case-popup-body">
          <div class="case-popup-row">
            <span class="case-popup-label">Địa chỉ:</span>
            <span class="case-popup-val" style="text-align:right; max-width:160px;">${fac.address}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Đường dây nóng:</span>
            <span class="case-popup-val" style="color:#38bdf8;">${fac.hotline}</span>
          </div>
          ${fac.beds ? `
          <div class="case-popup-row">
            <span class="case-popup-label">Quy mô giường bệnh:</span>
            <span class="case-popup-val">${fac.beds} giường</span>
          </div>` : ''}
          <div style="margin-top:0.35rem; font-size:0.7rem; color:#94a3b8; font-style:italic;">
            <i class="fa-solid fa-circle-info"></i> ${fac.role}
          </div>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent);
    layerGroups.facilities.addLayer(marker);
  });
}

// ============================================================================
// LAYER 2, 3, 4: ĐIỂM CA BỆNH, VÙNG ĐỆM 200M SXH & HEATMAP
// ============================================================================
function renderTcmOverlayMarkers(heatPoints) {
  if (!layerGroups.tcmMarkers) return;
  const chkTcm = document.getElementById("chk-layer-tcm");
  const showTcm = !chkTcm || chkTcm.checked;
  if (!showTcm) {
    if (map && map.hasLayer(layerGroups.tcmMarkers)) map.removeLayer(layerGroups.tcmMarkers);
    return;
  }
  if (map && !map.hasLayer(layerGroups.tcmMarkers)) map.addLayer(layerGroups.tcmMarkers);

  const macro = window.CDC_2026_MACRO_DATA;
  const coordsMap = window.WARD_COORDS_MAP || {};
  if (!macro || !Array.isArray(macro.wards)) return;

  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;
  const wardFilter = state.odnFilterWard || "ALL";
  const wk = macro.currentReportWeek || 49;

  macro.wards.forEach(w => {
    if (userScopeWard && userScopeWard !== "ALL" && w.ward !== userScopeWard) return;
    if ((userScopeWard === "ALL" || !userScopeWard) && wardFilter !== "ALL" && w.ward !== wardFilter) return;

    const wt = w.w_tcm || [];
    const last1w = wt[wk - 1] || 0;
    const last4w = wt.slice(Math.max(0, wk - 4), wk).reduce((a, b) => a + (b || 0), 0);
    if (last4w <= 0) return;

    const baseCoords = coordsMap[w.ward];
    if (!baseCoords) return;
    const lat = baseCoords[0] + 0.0022;
    const lng = baseCoords[1] + 0.0022;
    if (Array.isArray(heatPoints)) {
      heatPoints.push([lat, lng, Math.min(0.85, 0.25 + last4w * 0.06)]);
    }

    const icon = L.divIcon({
      className: "tcm-marker-badge",
      html: `<div style="background:#eab308; color:#0f172a; border:2px solid #fff; border-radius:8px; padding:1px 6px; font-weight:800; font-size:10px; white-space:nowrap; box-shadow:0 2px 6px rgba(0,0,0,0.45);">TCM: ${last4w}</div>`,
      iconSize: [52, 20],
      iconAnchor: [26, 10]
    });
    const m = L.marker([lat, lng], { icon });
    m.bindPopup(`
      <div class="case-popup">
        <div class="case-popup-header">
          <span class="case-popup-title">Lớp Tay Chân Miệng (TCM)</span>
          <span class="badge-disease" style="background:rgba(250,204,21,0.2); color:#ca8a04; border:1px solid #eab308;">Tuần ${wk}</span>
        </div>
        <div class="case-popup-body">
          <div class="case-popup-row"><span class="case-popup-label">Địa bàn:</span><span class="case-popup-val" style="font-weight:700; color:#38bdf8;">${w.ward}</span></div>
          <div class="case-popup-row"><span class="case-popup-label">Tuần ${wk}:</span><span class="case-popup-val"><b>${last1w} ca</b></span></div>
          <div class="case-popup-row"><span class="case-popup-label">4 tuần gần nhất:</span><span class="case-popup-val" style="color:#d97706; font-weight:700;">${last4w} ca</span></div>
          <div class="case-popup-row"><span class="case-popup-label">Tích lũy 2026:</span><span class="case-popup-val">${(w.tcm_cum || 0).toLocaleString("vi-VN")} ca</span></div>
        </div>
      </div>
    `);
    layerGroups.tcmMarkers.addLayer(m);
  });
}

function renderOdnLayersOnMap() {
  const odnList = state.filteredOdnList || [];
  const heatPoints = [];
  const chkSxh = document.getElementById("chk-layer-sxh");
  const showSxh = !chkSxh || chkSxh.checked;
  const chkBuf = document.getElementById("chk-layer-buffer");
  const chkHeat = document.getElementById("chk-layer-heat");

  if (layerGroups.odnMarkers) {
    if (showSxh) {
      if (map && !map.hasLayer(layerGroups.odnMarkers)) map.addLayer(layerGroups.odnMarkers);
    } else if (map && map.hasLayer(layerGroups.odnMarkers)) {
      map.removeLayer(layerGroups.odnMarkers);
    }
  }
  if (layerGroups.caseMarkers && map && map.hasLayer(layerGroups.caseMarkers)) {
    map.removeLayer(layerGroups.caseMarkers);
  }

  const maxBuffers = showSxh ? Math.min(odnList.length, 600) : 0;

  if (showSxh) odnList.forEach((odn, idx) => {
    if (typeof odn.lat !== "number" || typeof odn.lng !== "number" || isNaN(odn.lat) || isNaN(odn.lng)) return;

    const status = odn.status || "PENDING";
    let color = "#ef4444";
    let statusText = "Chưa ghi nhận xử lý";
    let statusBg = "rgba(239,68,68,0.18)";
    if (status === "DONE_2") {
      color = "#10b981";
      statusText = "Đã xử lý đủ 2 lần";
      statusBg = "rgba(16,185,129,0.18)";
    } else if (status === "DONE_1") {
      color = "#f97316";
      statusText = "Đã xử lý lần 1";
      statusBg = "rgba(249,115,22,0.18)";
    }

    const casesNum = odn.cases || 2;
    heatPoints.push([odn.lat, odn.lng, Math.min(1.0, 0.35 + casesNum * 0.14)]);

    const isExact = odn.coordType === "exact";
    const ringStyle = isExact ? "border: 2.5px solid #38bdf8; box-shadow: 0 0 10px rgba(56,189,248,0.8);" : "border: 2px solid #ffffff; box-shadow: 0 2px 6px rgba(0,0,0,0.45);";

    const markerIcon = L.divIcon({
      className: "odn-marker-badge",
      html: `<div style="background:${color}; color:#fff; width:26px; height:26px; border-radius:50%; display:flex; align-items:center; justify-content:center; font-weight:700; font-size:11px; ${ringStyle} position:relative;">${casesNum}${isExact ? '<span style="position:absolute; top:-5px; right:-5px; font-size:10px; line-height:1;">🎯</span>' : ''}</div>`,
      iconSize: [26, 26],
      iconAnchor: [13, 13]
    });

    const marker = L.marker([odn.lat, odn.lng], { icon: markerIcon });

    const xl1Text = (odn.xl1_lq || odn.xl1_hcDate)
      ? `${odn.xl1_lq ? 'LQ: ' + odn.xl1_lq : ''}${odn.xl1_hcDate ? ' • HC: ' + (odn.xl1_hcTime ? odn.xl1_hcTime + ' ' : '') + odn.xl1_hcDate : ''}`
      : '<span style="color:#fca5a5;">Chưa ghi nhận</span>';
    const xl2Text = (odn.xl2_lq || odn.xl2_hcDate)
      ? `${odn.xl2_lq ? 'LQ: ' + odn.xl2_lq : ''}${odn.xl2_hcDate ? ' • HC: ' + (odn.xl2_hcTime ? odn.xl2_hcTime + ' ' : '') + odn.xl2_hcDate : ''}`
      : '<span style="color:#94a3b8;">Chưa cập nhật</span>';

    const gmapHref = odn.gmapUrl || `https://www.google.com/maps/search/?api=1&query=${odn.lat},${odn.lng}`;

    const popupContent = `
      <div class="case-popup odn-popup">
        <div class="case-popup-header">
          <span class="case-popup-title">Ổ dịch SXH #${odn.id} (${odn.week || '2026'})</span>
          <span class="badge-disease" style="background:${statusBg}; color:${color}; border:1px solid ${color}88;">
            ${statusText}
          </span>
        </div>
        <div class="case-popup-body">
          <div class="case-popup-row">
            <span class="case-popup-label">Địa bàn:</span>
            <span class="case-popup-val" style="font-weight:700; color:#38bdf8;">${odn.ward}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Tổ dân phố / KV:</span>
            <span class="case-popup-val" style="font-weight:600; text-align:right; max-width:170px;">${odn.tdp}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Số ca trong ổ:</span>
            <span class="case-popup-val" style="color:#fb923c; font-weight:700;">${casesNum} ca SXH</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Ngày phát hiện:</span>
            <span class="case-popup-val">${odn.detectDate || "---"}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Xử lý Lần 1:</span>
            <span class="case-popup-val" style="text-align:right; max-width:175px; font-size:0.69rem;">${xl1Text}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Xử lý Lần 2:</span>
            <span class="case-popup-val" style="text-align:right; max-width:175px; font-size:0.69rem;">${xl2Text}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Định vị:</span>
            <span class="case-popup-val" style="font-size:0.69rem;">${isExact ? '🎯 Ghim Google Maps chính xác' : '📍 Vị trí theo Tổ dân phố'}</span>
          </div>
          ${odn.note ? `<div style="margin-top:0.25rem; font-size:0.69rem; color:#94a3b8; font-style:italic;">Ghi chú: ${odn.note}</div>` : ''}
          <a class="odn-popup-link-btn" href="${gmapHref}" target="_blank" rel="noopener noreferrer">
            <i class="fa-solid fa-diamond-turn-right"></i> Mở Google Maps chỉ đường thực địa
          </a>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent);
    if (layerGroups.odnMarkers) layerGroups.odnMarkers.addLayer(marker);

    // Vùng khoanh xử lý 200m quanh ổ dịch nhỏ SXH
    if (idx < maxBuffers && layerGroups.bufferZone) {
      const circle = L.circle([odn.lat, odn.lng], {
        radius: 200,
        color: color,
        dashArray: status === "PENDING" ? "6, 4" : "3, 4",
        weight: status === "PENDING" ? 2.0 : 1.3,
        fillColor: color,
        fillOpacity: status === "DONE_2" ? 0.08 : 0.18
      });
      circle.bindTooltip(`<b>${odn.ward} - ${odn.tdp}</b><br>${odn.week || ''} • ${casesNum} ca • ${statusText}<br>Bán kính xử lý ổ dịch 200m`, { sticky: true });
      layerGroups.bufferZone.addLayer(circle);
    }
  });

  if (layerGroups.bufferZone && map) {
    if (showSxh && (!chkBuf || chkBuf.checked)) {
      if (!map.hasLayer(layerGroups.bufferZone)) map.addLayer(layerGroups.bufferZone);
    } else if (map.hasLayer(layerGroups.bufferZone)) {
      map.removeLayer(layerGroups.bufferZone);
    }
  }

  // Lớp Tay chân miệng (TCM) hiển thị song song theo địa bàn khi được bật
  renderTcmOverlayMarkers(heatPoints);

  if (heatPoints.length > 0 && typeof L.heatLayer === "function" && (!chkHeat || chkHeat.checked)) {
    try {
      const mapContainer = map ? map.getContainer() : null;
      if (mapContainer && mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
        const heat = L.heatLayer(heatPoints, {
          radius: 24,
          blur: 18,
          maxZoom: 15,
          gradient: { 0.2: '#06b6d4', 0.4: '#10b981', 0.65: '#facc15', 0.85: '#f97316', 1.0: '#ef4444' }
        });
        layerGroups.heatmap.addLayer(heat);
      }
    } catch (err) {
      console.warn("Lỗi nạp ODN Heatmap layer:", err);
    }
  }
}

function updateEpidemiologyLayers() {
  // 1. Xóa sạch các lớp hiện tại
  if (layerGroups.wardPolygons) layerGroups.wardPolygons.clearLayers();
  if (layerGroups.portalWards) layerGroups.portalWards.clearLayers();
  if (layerGroups.odnMarkers) layerGroups.odnMarkers.clearLayers();
  if (layerGroups.tcmMarkers) layerGroups.tcmMarkers.clearLayers();
  if (layerGroups.caseMarkers) layerGroups.caseMarkers.clearLayers();
  if (layerGroups.bufferZone) layerGroups.bufferZone.clearLayers();
  if (layerGroups.heatmap) layerGroups.heatmap.clearLayers();

  const isAuth = window.authService && window.authService.isAuthenticated();
  const canViewCases = Boolean(isAuth && window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails());
  const mode = canViewCases ? (state.sidebarMapMode || "odn") : "odn";

  // Vẽ lớp bôi màu ranh giới 94 Xã/Phường (Đỏ: 01w | Cam: 02w | Xanh lá: 0 ca SXH từ đầu năm)
  renderWardPolygonsLayer();

  // Luôn vẽ lớp Portal phân vùng ra quân (01w vs 02w) & chỉ số 94 Xã/Phường (phi PII, mở công khai)
  renderPortalOverlayLayer();

  // Mặc định (Khách chưa đăng nhập, TYT, UBND, hoặc Admin ở chế độ ODN): Vẽ lớp ODN SXH & TCM (không có PII cá nhân)
  if (mode !== "cases") {
    renderOdnLayersOnMap();
    return;
  }

  // CHẾ ĐỘ XEM CHI TIẾT CA BỆNH (CHỈ DÀNH CHO ADMIN / TÀI KHOẢN ĐƯỢC PHÂN QUYỀN)
  if (layerGroups.caseMarkers && map) {
    const chkCases = document.getElementById("chk-layer-cases");
    if (!chkCases || chkCases.checked) {
      if (!map.hasLayer(layerGroups.caseMarkers)) map.addLayer(layerGroups.caseMarkers);
    }
  }

  const showSxh = document.getElementById("chk-layer-sxh")?.checked !== false;
  const showTcm = document.getElementById("chk-layer-tcm")?.checked !== false;
  const showOther = document.getElementById("chk-layer-other")?.checked !== false;

  const cases = state.filteredCases.filter(c => {
    if (c.grp === "SXH") return showSxh;
    if (c.grp === "TCM") return showTcm;
    return showOther;
  });
  const heatPoints = [];
  const sxhCases = [];

  // Tạo các circle marker
  cases.forEach(c => {
    const color = DISEASE_COLORS[c.grp] || DISEASE_COLORS.KHAC;
    
    // Thu thập cho Heatmap
    heatPoints.push([c.lat, c.lng, 0.6]);

    // Thu thập riêng cho ca SXH để sinh vùng đệm 200m
    if (c.grp === "SXH") {
      sxhCases.push(c);
    }

    // Điểm ca bệnh (Layer 2)
    const marker = L.circleMarker([c.lat, c.lng], {
      radius: 6,
      fillColor: color,
      color: "#ffffff",
      weight: 1,
      opacity: 0.9,
      fillOpacity: 0.85
    });

    // Popup thông tin ca bệnh (Đã đăng nhập - hiển thị đầy đủ thông tin giám sát)
    const popupContent = `
      <div class="case-popup">
        <div class="case-popup-header">
          <span class="case-popup-title">Ca bệnh #${c.id}</span>
          <span class="badge-disease" style="background:${color}22; color:${color}; border:1px solid ${color}66;">
            ${DISEASE_LABELS[c.grp] || c.d_name}
          </span>
        </div>
        <div class="case-popup-body">
          <div class="case-popup-row">
            <span class="case-popup-label">Chẩn đoán:</span>
            <span class="case-popup-val">${c.d_name}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Phân loại:</span>
            <span class="case-popup-val">${c.type}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Tình trạng:</span>
            <span class="case-popup-val">${c.st}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Ngày khởi phát:</span>
            <span class="case-popup-val">${c.dt || "---"}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Địa bàn:</span>
            <span class="case-popup-val" style="font-weight:600; color:#38bdf8;">${c.w}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Đơn vị tiếp nhận:</span>
            <span class="case-popup-val" style="text-align:right; max-width:140px;">${c.fac || "CDC Đà Nẵng"}</span>
          </div>
          <div class="case-popup-row">
            <span class="case-popup-label">Tọa độ GIS:</span>
            <span class="case-popup-val">${c.lat.toFixed(4)}, ${c.lng.toFixed(4)} ${c.rc ? '🎯' : '📍'}</span>
          </div>
        </div>
      </div>
    `;

    marker.bindPopup(popupContent);
    layerGroups.caseMarkers.addLayer(marker);
  });

  // LAYER 3: TỰ ĐỘNG SINH VÙNG ĐỆM 200M VÀ THUẬT TOÁN PHÁT HIỆN Ổ DỊCH
  renderBufferZonesAndOutbreaks(sxhCases);

  // LAYER 4: HEATMAP DENSITY LAYER
  if (heatPoints.length > 0 && typeof L.heatLayer === "function") {
    try {
      const mapContainer = map ? map.getContainer() : null;
      if (mapContainer && mapContainer.offsetWidth > 0 && mapContainer.offsetHeight > 0) {
        const heat = L.heatLayer(heatPoints, {
          radius: 20,
          blur: 15,
          maxZoom: 15,
          gradient: {
            0.2: '#06b6d4',
            0.4: '#10b981',
            0.6: '#eab308',
            0.8: '#f97316',
            1.0: '#ef4444'
          }
        });
        layerGroups.heatmap.addLayer(heat);
      }
    } catch (err) {
      console.warn("Lỗi an toàn khi nạp Heatmap layer:", err);
    }
  }
}

// ============================================================================
// THUẬT TOÁN PHÁT HIỆN Ổ DỊCH GIAO CẮT VÙNG ĐỆM 200M (SPATIAL OVERLAP ALGORITHM)
// ============================================================================
function renderBufferZonesAndOutbreaks(sxhList) {
  layerGroups.bufferZone.clearLayers();
  if (!sxhList || !sxhList.length) {
    document.getElementById("kpi-alert").innerText = "0";
    return;
  }

  // Giới hạn tính toán trên mẫu hiển thị để đạt 60fps mượt mà
  const maxBuffersToRender = Math.min(sxhList.length, 500);
  const sampleSXH = sxhList.slice(0, maxBuffersToRender);

  // Đánh dấu các ca bệnh có giao nhau trong bán kính 400m (vòng 200m giao nhau)
  const isOverlapping = new Array(sampleSXH.length).fill(false);
  let outbreakClusterCount = 0;

  for (let i = 0; i < sampleSXH.length; i++) {
    for (let j = i + 1; j < sampleSXH.length; j++) {
      const distMeters = calculateDistanceMeters(
        sampleSXH[i].lat, sampleSXH[i].lng,
        sampleSXH[j].lat, sampleSXH[j].lng
      );
      
      // Nếu 2 ca SXH cách nhau <= 400m (tức vùng đệm 200m giao nhau)
      if (distMeters <= 400) {
        isOverlapping[i] = true;
        isOverlapping[j] = true;
      }
    }
  }

  // Đếm số điểm nằm trong vùng giao nhau
  const overlapTotal = isOverlapping.filter(Boolean).length;
  outbreakClusterCount = Math.ceil(overlapTotal / 2);
  document.getElementById("kpi-alert").innerText = outbreakClusterCount.toLocaleString('vi-VN');

  // Vẽ các vòng đệm 200m
  sampleSXH.forEach((c, idx) => {
    const inOutbreak = isOverlapping[idx];
    
    // Nếu giao nhau: Viền đỏ báo động, nếu đứng 1 mình: Vòng cam 200m thông thường
    const strokeColor = inOutbreak ? "#ef4444" : "#f97316";
    const fillColor = inOutbreak ? "#ef4444" : "#f97316";
    const fillOpacity = inOutbreak ? 0.25 : 0.12;

    const bufferCircle = L.circle([c.lat, c.lng], {
      radius: 200, // 200 mét theo quy chuẩn dập dịch SXH Bộ Y tế
      color: strokeColor,
      dashArray: inOutbreak ? "6, 4" : "3, 3",
      weight: inOutbreak ? 2.2 : 1.2,
      fillColor: fillColor,
      fillOpacity: fillOpacity
    });

    const tooltipText = inOutbreak 
      ? `⚠️ <b>CẢNH BÁO Ổ DỊCH SXH GIAO THOA</b><br>Vùng đệm 200m ca #${c.id}<br>Địa bàn: ${c.w}`
      : `Vùng đệm xử lý dịch 200m<br>Ca SXH #${c.id} (${c.w})`;

    bufferCircle.bindTooltip(tooltipText, { sticky: true });
    layerGroups.bufferZone.addLayer(bufferCircle);
  });
}

// Công thức tính khoảng cách Haversine giữa 2 tọa độ (mét)
function calculateDistanceMeters(lat1, lon1, lat2, lon2) {
  const R = 6371e3; // Bán kính trái đất tính bằng mét
  const phi1 = lat1 * Math.PI / 180;
  const phi2 = lat2 * Math.PI / 180;
  const deltaPhi = (lat2 - lat1) * Math.PI / 180;
  const deltaLambda = (lon2 - lon1) * Math.PI / 180;

  const a = Math.sin(deltaPhi / 2) * Math.sin(deltaPhi / 2) +
            Math.cos(phi1) * Math.cos(phi2) *
            Math.sin(deltaLambda / 2) * Math.sin(deltaLambda / 2);
  const c = 2 * Math.atan2(Math.sqrt(a), Math.sqrt(1 - a));

  return R * c;
}

// ============================================================================
// CHẾ ĐỘ GIẢ LẬP: CLICK THÊM CA BỆNH VÀ KIỂM TRA Ổ DỊCH (SIMULATION MODE)
// ============================================================================
function toggleSimulationMode() {
  // Yêu cầu đăng nhập tài khoản y tế mới được dùng tính năng Giả lập ca bệnh
  if (!window.authService || !window.authService.isAuthenticated()) {
    alert("Tính năng Giả lập ca bệnh yêu cầu đăng nhập tài khoản y tế để xác thực danh tính. Vui lòng đăng nhập!");
    if (typeof openLoginModal === "function") openLoginModal();
    return;
  }

  state.isSimulating = !state.isSimulating;
  const btn = document.getElementById("btn-toggle-sim");
  const banner = document.getElementById("sim-banner");

  if (state.isSimulating) {
    btn.classList.add("active");
    banner.classList.add("active");
    banner.classList.remove("danger");
    banner.innerHTML = `
      <i class="fa-solid fa-crosshairs fa-spin" style="color:var(--accent-orange);"></i>
      <span><b>CHẾ ĐỘ GIẢ LẬP ĐANG BẬT:</b> Hãy click một điểm bất kỳ trên bản đồ để thả ca bệnh mới và kiểm tra vùng đệm 200m!</span>
    `;
    map.getContainer().style.cursor = "crosshair";
  } else {
    btn.classList.remove("active");
    banner.classList.remove("active");
    map.getContainer().style.cursor = "";
  }
}

function onMapClickSimulation(e) {
  if (!state.isSimulating) return;

  const lat = e.latlng.lat;
  const lng = e.latlng.lng;

  // Mở modal tạo ca bệnh giả lập
  document.getElementById("sim-lat").value = lat.toFixed(6);
  document.getElementById("sim-lng").value = lng.toFixed(6);
  document.getElementById("modal-sim").classList.add("active");
}

function confirmCreateSimCase() {
  const disease = document.getElementById("sim-disease").value;
  const lat = parseFloat(document.getElementById("sim-lat").value);
  const lng = parseFloat(document.getElementById("sim-lng").value);
  const dateStr = document.getElementById("sim-date").value || new Date().toISOString().substring(0, 10);

  const simId = 999000 + state.simCases.length + 1;
  const newCase = {
    id: simId,
    d_name: DISEASE_LABELS[disease] || "Sốt xuất huyết giả lập",
    grp: disease,
    type: "Giả lập thực địa",
    st: "Theo dõi phản ứng nhanh",
    w: "Vị trí giả lập Đà Nẵng",
    dt: dateStr,
    lat: lat,
    lng: lng,
    gen: "Nam",
    yob: "1995",
    fac: "Đội phản ứng nhanh CDC",
    rc: 1,
    isSim: true
  };

  state.simCases.push(newCase);
  state.rawCases.unshift(newCase);

  // Đóng modal
  document.getElementById("modal-sim").classList.remove("active");

  // Vẽ marker giả lập với vòng sáng đặc biệt
  const color = DISEASE_COLORS[disease] || "#f97316";
  const simMarker = L.marker([lat, lng], {
    icon: L.divIcon({
      className: "sim-marker-pulse",
      html: `
        <div style="
          width: 22px;
          height: 22px;
          background: ${color};
          border: 3px solid #ffffff;
          border-radius: 50%;
          box-shadow: 0 0 15px ${color};
          animation: pulse-dot 1.2s infinite;
        "></div>
      `,
      iconSize: [22, 22],
      iconAnchor: [11, 11]
    })
  }).addTo(layerGroups.simulation);

  simMarker.bindPopup(`
    <div class="case-popup">
      <div class="case-popup-header">
        <span class="case-popup-title">CA BỆNH GIẢ LẬP #${simId}</span>
        <span class="badge-disease badge-sxh">GIẢ LẬP</span>
      </div>
      <div class="case-popup-body">
        <div><b>Bệnh:</b> ${newCase.d_name}</div>
        <div><b>Ngày phát hiện:</b> ${newCase.dt}</div>
        <div><b>Tọa độ:</b> ${lat.toFixed(5)}, ${lng.toFixed(5)}</div>
      </div>
    </div>
  `).openPopup();

  // Kiểm tra tương tác vùng đệm 200m nếu là SXH
  if (disease === "SXH") {
    // Vẽ vùng đệm 200m cho ca này
    const buffer = L.circle([lat, lng], {
      radius: 200,
      color: "#f97316",
      dashArray: "5, 5",
      fillColor: "#f97316",
      fillOpacity: 0.2
    }).addTo(layerGroups.simulation);

    // Quét các ca SXH hiện có trong bán kính 400m
    let hasNearby = false;
    let nearbyCase = null;
    let minDistance = 99999;

    state.rawCases.forEach(c => {
      if (c.id !== simId && c.grp === "SXH") {
        const d = calculateDistanceMeters(lat, lng, c.lat, c.lng);
        if (d <= 400 && d < minDistance) {
          hasNearby = true;
          minDistance = d;
          nearbyCase = c;
        }
      }
    });

    const banner = document.getElementById("sim-banner");
    if (hasNearby && nearbyCase) {
      // Báo động đỏ
      buffer.setStyle({ color: "#ef4444", fillColor: "#ef4444", fillOpacity: 0.35, weight: 3 });
      
      // Vẽ đường kết nối nguy cơ
      L.polyline([[lat, lng], [nearbyCase.lat, nearbyCase.lng]], {
        color: "#ef4444",
        dashArray: "5, 10",
        weight: 2.5
      }).addTo(layerGroups.simulation);

      banner.classList.add("danger");
      banner.innerHTML = `
        <i class="fa-solid fa-triangle-exclamation fa-beat" style="color:#ef4444; font-size:1.2rem;"></i>
        <span><b>BÁO ĐỘNG ĐỎ Ổ DỊCH:</b> Ca giả lập #${simId} giao cắt vùng đệm 200m với ca bệnh #${nearbyCase.id} (${minDistance.toFixed(0)}m)! <b>Kích hoạt quy trình dập dịch khẩn cấp!</b></span>
      `;
    } else {
      banner.classList.remove("danger");
      banner.innerHTML = `
        <i class="fa-solid fa-circle-check" style="color:#10b981;"></i>
        <span>Đã thêm ca bệnh giả lập #${simId}. Vùng đệm 200m an toàn (chưa giao cắt với ca SXH nào khác trong bán kính 400m).</span>
      `;
    }
  }

  // Tái áp dụng bộ lọc để đồng bộ KPI
  applyFilters();
}

// ============================================================================
// BỘ LỌC ĐA TIÊU CHÍ (ADVANCED FILTERING)
// ============================================================================
function applyFilters() {
  const disease = state.activeDisease;
  const diagType = state.activeDiagType;
  const ward = state.activeWard;
  const status = state.activeStatus;
  const month = state.activeMonth;

  // PHÂN QUYỀN ĐỊA BÀN THEO TÀI KHOẢN (RBAC SCOPING)
  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;

  state.filteredCases = state.rawCases.filter(c => {
    // 0. Phân quyền Trạm Y tế: Nếu là Trạm Y tế, CHỈ XEM ca thuộc địa bàn mình quản lý
    if (userScopeWard && userScopeWard !== "ALL") {
      if (c.w !== userScopeWard) return false;
    }

    // 1. Lọc theo bệnh
    if (disease !== "ALL" && c.grp !== disease) return false;
    
    // 2. Lọc theo phân loại chẩn đoán
    if (diagType !== "ALL") {
      if (diagType === "CONFIRMED" && !c.type.includes("Xác định")) return false;
      if (diagType === "SUSPECT" && !c.type.includes("Nghi ngờ")) return false;
    }

    // 3. Lọc theo xã/phường (Đối với Admin hoặc Khách)
    if (userScopeWard === "ALL" || userScopeWard === null) {
      if (ward !== "ALL" && c.w !== ward) return false;
    }

    // 4. Lọc theo tình trạng
    if (status !== "ALL") {
      if (status === "INPATIENT" && !c.st.includes("nội trú")) return false;
      if (status === "OUTPATIENT" && !c.st.includes("ngoại trú")) return false;
      if (status === "DISCHARGED" && !c.st.includes("Ra viện")) return false;
      if (status === "DEATH" && !c.st.includes("Tử vong")) return false;
    }

    // 5. Lọc theo tháng (Time slider)
    if (month !== "ALL") {
      if (!c.dt || !c.dt.startsWith(month)) return false;
    }

    return true;
  });

  // 1. Cập nhật thẻ số liệu KPI
  updateKPICards();

  // 2. Cập nhật biểu đồ phân tích Sidebar
  updateCharts();

  // 3. Điều phối hiển thị View Mode (Guest Dashboard vs Bản đồ GIS)
  updateViewMode();
}

// ============================================================================
// CẬP NHẬT KPI SUMMARY CARDS
// ============================================================================
function updateKPICards() {
  const isAuth = window.authService && window.authService.isAuthenticated();
  const macro = window.CDC_2026_MACRO_DATA;

  // Nếu ở chế độ khách và có dữ liệu chuẩn macro CDC 2026 từ Google Sheet
  if (!isAuth && macro && macro.kpis && !state.isCustomExcelLoaded) {
    const elTotal = document.getElementById("kpi-total");
    const elSxh = document.getElementById("kpi-sxh");
    const elTcm = document.getElementById("kpi-tcm");
    const elSxhSub = document.getElementById("kpi-sxh-sub");
    const elAlert = document.getElementById("kpi-alert");

    if (elTotal) elTotal.innerText = (macro.kpis.totalCases2026 || 19739).toLocaleString('vi-VN');
    if (elSxh) elSxh.innerText = (macro.kpis.sxh?.total2026 || 15020).toLocaleString('vi-VN');
    if (elTcm) elTcm.innerText = (macro.kpis.tcm?.total2026 || 4719).toLocaleString('vi-VN');
    if (elSxhSub) elSxhSub.innerText = `${macro.kpis.sxh?.odnTotal || 859} ổ dịch nhỏ (Tuần 48)`;
    if (elAlert) elAlert.innerText = (macro.kpis.odnSummary?.total || 937).toLocaleString('vi-VN');
    return;
  }

  const cases = state.filteredCases;
  const total = cases.length;

  let sxh = 0;
  let tcm = 0;
  let cum = 0;

  cases.forEach(c => {
    if (c.grp === "SXH") sxh++;
    else if (c.grp === "TCM") tcm++;
    else if (c.grp === "CUM") cum++;
  });

  const elTotal = document.getElementById("kpi-total");
  const elSxh = document.getElementById("kpi-sxh");
  const elTcm = document.getElementById("kpi-tcm");
  const elSxhSub = document.getElementById("kpi-sxh-sub");
  const elAlert = document.getElementById("kpi-alert");

  if (elTotal) elTotal.innerText = total.toLocaleString('vi-VN');
  if (elSxh) elSxh.innerText = sxh.toLocaleString('vi-VN');
  if (elTcm) elTcm.innerText = tcm.toLocaleString('vi-VN');
  
  if (isAuth) {
    if (elSxhSub) elSxhSub.innerText = `${sxh.toLocaleString('vi-VN')} vùng đệm 200m`;
  } else {
    if (elSxhSub) elSxhSub.innerText = `Đăng nhập xem vùng đệm`;
    if (elAlert) elAlert.innerHTML = `<span style="font-size:0.75rem; color:#94a3b8;"><i class="fa-solid fa-lock"></i> Cần đăng nhập</span>`;
  }
}

// ============================================================================
// BIỂU ĐỒ CHART.JS
// ============================================================================
function initCharts() {
  // Chart 1: Cơ cấu bệnh (Doughnut)
  const ctxDisease = document.getElementById("chart-disease");
  if (ctxDisease) {
    state.charts.disease = new Chart(ctxDisease, {
      type: "doughnut",
      data: {
        labels: ["SXH", "TCM", "Cúm", "Lao", "Sởi", "Khác"],
        datasets: [{
          data: [0, 0, 0, 0, 0, 0],
          backgroundColor: [
            DISEASE_COLORS.SXH,
            DISEASE_COLORS.TCM,
            DISEASE_COLORS.CUM,
            DISEASE_COLORS.LAO,
            DISEASE_COLORS.SOI,
            DISEASE_COLORS.KHAC
          ],
          borderWidth: 0
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "right",
            labels: { color: "#94a3b8", font: { size: 10 }, boxWidth: 10 }
          }
        },
        cutout: "65%"
      }
    });
  }

  // Chart 2: Diễn tiến theo tháng (Line/Bar)
  const ctxTrend = document.getElementById("chart-trend");
  if (ctxTrend) {
    state.charts.trend = new Chart(ctxTrend, {
      type: "line",
      data: {
        labels: [],
        datasets: [{
          label: "Số ca mắc",
          data: [],
          borderColor: "#06b6d4",
          backgroundColor: "rgba(6, 182, 212, 0.15)",
          fill: true,
          tension: 0.3,
          pointRadius: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false }
        },
        scales: {
          x: {
            ticks: { color: "#64748b", font: { size: 9 }, maxRotation: 45 },
            grid: { display: false }
          },
          y: {
            ticks: { color: "#64748b", font: { size: 9 } },
            grid: { color: "#1e293b" }
          }
        }
      }
    });
  }
}

function updateCharts() {
  if (isOdnSliderActive()) {
    updateOdnSidebarCharts(state.filteredOdnList);
    return;
  }
  const cases = state.filteredCases;

  // 1. Cơ cấu bệnh
  if (state.charts.disease) {
    state.charts.disease.data.labels = ["SXH", "TCM", "Cúm", "Lao", "Sởi", "Khác"];
    state.charts.disease.data.datasets[0].backgroundColor = [
      DISEASE_COLORS.SXH, DISEASE_COLORS.TCM, DISEASE_COLORS.CUM, DISEASE_COLORS.LAO, DISEASE_COLORS.SOI, DISEASE_COLORS.KHAC
    ];
    const counts = { SXH: 0, TCM: 0, CUM: 0, LAO: 0, SOI: 0, KHAC: 0 };
    cases.forEach(c => {
      if (counts[c.grp] !== undefined) counts[c.grp]++;
      else counts.KHAC++;
    });

    state.charts.disease.data.datasets[0].data = [
      counts.SXH, counts.TCM, counts.CUM, counts.LAO, counts.SOI, counts.KHAC
    ];
    state.charts.disease.update("none");
  }

  // 2. Diễn tiến theo tháng
  if (state.charts.trend) {
    const monthMap = {};
    state.allMonths.forEach(m => monthMap[m] = 0);

    cases.forEach(c => {
      if (c.dt && c.dt.length >= 7) {
        const m = c.dt.substring(0, 7);
        if (monthMap[m] !== undefined) monthMap[m]++;
      }
    });

    state.charts.trend.data.labels = state.allMonths.map(m => m.substring(5) + "/" + m.substring(2, 4));
    state.charts.trend.data.datasets[0].data = state.allMonths.map(m => monthMap[m]);
    state.charts.trend.update("none");
  }
}

// ============================================================================
// DỊCH VỤ ĐỒNG BỘ DỮ LIỆU DỊCH TỄ HỌC 2026 TỪ GOOGLE SHEET (CDC ĐÀ NẴNG)
// ============================================================================
// ============================================================================
// DỮ LIỆU DỰ PHÒNG CDC 2026 (ĐẢM BẢO HOẠT ĐỘNG 100% KỂ CẢ KHI MẤT FILE NGOÀI)
// ============================================================================
if (typeof window.CDC_2026_MACRO_DATA === "undefined" || !window.CDC_2026_MACRO_DATA) {
  try {
    window.CDC_2026_MACRO_DATA = {"sheetId":"1lCHJzAgXeHj13K8avXetNlLKCmyCo_OHLNcPPh_bFRg","currentReportWeek":49,"kpis":{"updatedWeek":"Tuần 49 (30/11/2026 – 06/12/2026)","updatedDate":"2026-12-06","totalCases2026":21883,"totalThisWeek":2144,"totalPopulation":2866101,"totalDeaths":0,"incidenceRatePer100k":763.5,"sxh":{"total2026":17128,"thisWeek":2108,"prevWeek":2078,"weekChange":"Tăng 1%","samePeriod2025":3744,"ratio2025":"Tăng 4,6 lần","odnTotal":950,"odnThisWeek":77,"odnPrevWeek":67,"odnWeekChange":"Tăng 15%","odn2025":177,"odnRatio2025":"Tăng 5,4 lần"},"tcm":{"total2026":4755,"thisWeek":36,"prevWeek":37,"weekChange":"Giảm 3%","samePeriod2025":1982,"ratio2025":"Tăng 2,4 lần","odnTotal":78,"odnThisWeek":0,"odnPrevWeek":1,"odnWeekChange":"Giảm 100%","odn2025":8,"odnRatio2025":"Tăng 9,8 lần"},"odnSummary":{"total":1028,"thisWeek":77}},"weekRanges":[{"week":"T1","num":1,"label":"Tuần 1","from":"29/12/2025","to":"04/01/2026"},{"week":"T2","num":2,"label":"Tuần 2","from":"05/01/2026","to":"11/01/2026"},{"week":"T3","num":3,"label":"Tuần 3","from":"12/01/2026","to":"18/01/2026"},{"week":"T4","num":4,"label":"Tuần 4","from":"19/01/2026","to":"25/01/2026"},{"week":"T5","num":5,"label":"Tuần 5","from":"26/01/2026","to":"01/02/2026"},{"week":"T6","num":6,"label":"Tuần 6","from":"02/02/2026","to":"08/02/2026"},{"week":"T7","num":7,"label":"Tuần 7","from":"09/02/2026","to":"15/02/2026"},{"week":"T8","num":8,"label":"Tuần 8","from":"16/02/2026","to":"22/02/2026"},{"week":"T9","num":9,"label":"Tuần 9","from":"23/02/2026","to":"01/03/2026"},{"week":"T10","num":10,"label":"Tuần 10","from":"02/03/2026","to":"08/03/2026"},{"week":"T11","num":11,"label":"Tuần 11","from":"09/03/2026","to":"15/03/2026"},{"week":"T12","num":12,"label":"Tuần 12","from":"16/03/2026","to":"22/03/2026"},{"week":"T13","num":13,"label":"Tuần 13","from":"23/03/2026","to":"29/03/2026"},{"week":"T14","num":14,"label":"Tuần 14","from":"30/03/2026","to":"05/04/2026"},{"week":"T15","num":15,"label":"Tuần 15","from":"06/04/2026","to":"12/04/2026"},{"week":"T16","num":16,"label":"Tuần 16","from":"13/04/2026","to":"19/04/2026"},{"week":"T17","num":17,"label":"Tuần 17","from":"20/04/2026","to":"26/04/2026"},{"week":"T18","num":18,"label":"Tuần 18","from":"27/04/2026","to":"03/05/2026"},{"week":"T19","num":19,"label":"Tuần 19","from":"04/05/2026","to":"10/05/2026"},{"week":"T20","num":20,"label":"Tuần 20","from":"11/05/2026","to":"17/05/2026"},{"week":"T21","num":21,"label":"Tuần 21","from":"18/05/2026","to":"24/05/2026"},{"week":"T22","num":22,"label":"Tuần 22","from":"25/05/2026","to":"31/05/2026"},{"week":"T23","num":23,"label":"Tuần 23","from":"01/06/2026","to":"07/06/2026"},{"week":"T24","num":24,"label":"Tuần 24","from":"08/06/2026","to":"14/06/2026"},{"week":"T25","num":25,"label":"Tuần 25","from":"15/06/2026","to":"21/06/2026"},{"week":"T26","num":26,"label":"Tuần 26","from":"22/06/2026","to":"28/06/2026"},{"week":"T27","num":27,"label":"Tuần 27","from":"29/06/2026","to":"05/07/2026"},{"week":"T28","num":28,"label":"Tuần 28","from":"06/07/2026","to":"12/07/2026"},{"week":"T29","num":29,"label":"Tuần 29","from":"13/07/2026","to":"19/07/2026"},{"week":"T30","num":30,"label":"Tuần 30","from":"20/07/2026","to":"26/07/2026"},{"week":"T31","num":31,"label":"Tuần 31","from":"27/07/2026","to":"02/08/2026"},{"week":"T32","num":32,"label":"Tuần 32","from":"03/08/2026","to":"09/08/2026"},{"week":"T33","num":33,"label":"Tuần 33","from":"10/08/2026","to":"16/08/2026"},{"week":"T34","num":34,"label":"Tuần 34","from":"17/08/2026","to":"23/08/2026"},{"week":"T35","num":35,"label":"Tuần 35","from":"24/08/2026","to":"30/08/2026"},{"week":"T36","num":36,"label":"Tuần 36","from":"31/08/2026","to":"06/09/2026"},{"week":"T37","num":37,"label":"Tuần 37","from":"07/09/2026","to":"13/09/2026"},{"week":"T38","num":38,"label":"Tuần 38","from":"14/09/2026","to":"20/09/2026"},{"week":"T39","num":39,"label":"Tuần 39","from":"21/09/2026","to":"27/09/2026"},{"week":"T40","num":40,"label":"Tuần 40","from":"28/09/2026","to":"04/10/2026"},{"week":"T41","num":41,"label":"Tuần 41","from":"05/10/2026","to":"11/10/2026"},{"week":"T42","num":42,"label":"Tuần 42","from":"12/10/2026","to":"18/10/2026"},{"week":"T43","num":43,"label":"Tuần 43","from":"19/10/2026","to":"25/10/2026"},{"week":"T44","num":44,"label":"Tuần 44","from":"26/10/2026","to":"01/11/2026"},{"week":"T45","num":45,"label":"Tuần 45","from":"02/11/2026","to":"08/11/2026"},{"week":"T46","num":46,"label":"Tuần 46","from":"09/11/2026","to":"15/11/2026"},{"week":"T47","num":47,"label":"Tuần 47","from":"16/11/2026","to":"22/11/2026"},{"week":"T48","num":48,"label":"Tuần 48","from":"23/11/2026","to":"29/11/2026"},{"week":"T49","num":49,"label":"Tuần 49","from":"30/11/2026","to":"06/12/2026"},{"week":"T50","num":50,"label":"Tuần 50","from":"07/12/2026","to":"13/12/2026"},{"week":"T51","num":51,"label":"Tuần 51","from":"14/12/2026","to":"20/12/2026"},{"week":"T52","num":52,"label":"Tuần 52","from":"21/12/2026","to":"27/12/2026"}],"weeklyTrends":[{"week":"T1","label":"Tuần 1","sxh_2026":72,"sxh_2025":91,"tcm_2026":25,"tcm_2025":20,"odn_sxh_2026":2,"total_2026":97},{"week":"T2","label":"Tuần 2","sxh_2026":94,"sxh_2025":191,"tcm_2026":38,"tcm_2025":50,"odn_sxh_2026":1,"total_2026":132},{"week":"T3","label":"Tuần 3","sxh_2026":108,"sxh_2025":261,"tcm_2026":18,"tcm_2025":77,"odn_sxh_2026":4,"total_2026":126},{"week":"T4","label":"Tuần 4","sxh_2026":80,"sxh_2025":293,"tcm_2026":28,"tcm_2025":90,"odn_sxh_2026":9,"total_2026":108},{"week":"T5","label":"Tuần 5","sxh_2026":79,"sxh_2025":312,"tcm_2026":34,"tcm_2025":100,"odn_sxh_2026":4,"total_2026":113},{"week":"T6","label":"Tuần 6","sxh_2026":86,"sxh_2025":337,"tcm_2026":25,"tcm_2025":115,"odn_sxh_2026":4,"total_2026":111},{"week":"T7","label":"Tuần 7","sxh_2026":49,"sxh_2025":379,"tcm_2026":22,"tcm_2025":157,"odn_sxh_2026":1,"total_2026":71},{"week":"T8","label":"Tuần 8","sxh_2026":14,"sxh_2025":403,"tcm_2026":3,"tcm_2025":176,"odn_sxh_2026":0,"total_2026":17},{"week":"T9","label":"Tuần 9","sxh_2026":46,"sxh_2025":436,"tcm_2026":41,"tcm_2025":197,"odn_sxh_2026":0,"total_2026":87},{"week":"T10","label":"Tuần 10","sxh_2026":37,"sxh_2025":448,"tcm_2026":45,"tcm_2025":214,"odn_sxh_2026":3,"total_2026":82},{"week":"T11","label":"Tuần 11","sxh_2026":33,"sxh_2025":470,"tcm_2026":53,"tcm_2025":237,"odn_sxh_2026":1,"total_2026":86},{"week":"T12","label":"Tuần 12","sxh_2026":46,"sxh_2025":493,"tcm_2026":65,"tcm_2025":270,"odn_sxh_2026":2,"total_2026":111},{"week":"T13","label":"Tuần 13","sxh_2026":46,"sxh_2025":518,"tcm_2026":86,"tcm_2025":312,"odn_sxh_2026":1,"total_2026":132},{"week":"T14","label":"Tuần 14","sxh_2026":36,"sxh_2025":540,"tcm_2026":105,"tcm_2025":362,"odn_sxh_2026":3,"total_2026":141},{"week":"T15","label":"Tuần 15","sxh_2026":36,"sxh_2025":554,"tcm_2026":215,"tcm_2025":415,"odn_sxh_2026":1,"total_2026":251},{"week":"T16","label":"Tuần 16","sxh_2026":33,"sxh_2025":579,"tcm_2026":220,"tcm_2025":495,"odn_sxh_2026":2,"total_2026":253},{"week":"T17","label":"Tuần 17","sxh_2026":43,"sxh_2025":597,"tcm_2026":230,"tcm_2025":552,"odn_sxh_2026":2,"total_2026":273},{"week":"T18","label":"Tuần 18","sxh_2026":28,"sxh_2025":607,"tcm_2026":179,"tcm_2025":584,"odn_sxh_2026":0,"total_2026":207},{"week":"T19","label":"Tuần 19","sxh_2026":34,"sxh_2025":627,"tcm_2026":196,"tcm_2025":641,"odn_sxh_2026":1,"total_2026":230},{"week":"T20","label":"Tuần 20","sxh_2026":35,"sxh_2025":664,"tcm_2026":195,"tcm_2025":713,"odn_sxh_2026":4,"total_2026":230},{"week":"T21","label":"Tuần 21","sxh_2026":43,"sxh_2025":692,"tcm_2026":207,"tcm_2025":776,"odn_sxh_2026":0,"total_2026":250},{"week":"T22","label":"Tuần 22","sxh_2026":41,"sxh_2025":706,"tcm_2026":233,"tcm_2025":838,"odn_sxh_2026":2,"total_2026":274},{"week":"T23","label":"Tuần 23","sxh_2026":37,"sxh_2025":724,"tcm_2026":157,"tcm_2025":903,"odn_sxh_2026":4,"total_2026":194},{"week":"T24","label":"Tuần 24","sxh_2026":58,"sxh_2025":748,"tcm_2026":133,"tcm_2025":953,"odn_sxh_2026":3,"total_2026":191},{"week":"T25","label":"Tuần 25","sxh_2026":74,"sxh_2025":776,"tcm_2026":145,"tcm_2025":1004,"odn_sxh_2026":1,"total_2026":219},{"week":"T26","label":"Tuần 26","sxh_2026":48,"sxh_2025":796,"tcm_2026":121,"tcm_2025":1044,"odn_sxh_2026":1,"total_2026":169},{"week":"T27","label":"Tuần 27","sxh_2026":81,"sxh_2025":820,"tcm_2026":141,"tcm_2025":1065,"odn_sxh_2026":3,"total_2026":222},{"week":"T28","label":"Tuần 28","sxh_2026":61,"sxh_2025":853,"tcm_2026":140,"tcm_2025":1107,"odn_sxh_2026":3,"total_2026":201},{"week":"T29","label":"Tuần 29","sxh_2026":108,"sxh_2025":889,"tcm_2026":137,"tcm_2025":1156,"odn_sxh_2026":8,"total_2026":245},{"week":"T30","label":"Tuần 30","sxh_2026":96,"sxh_2025":930,"tcm_2026":133,"tcm_2025":1180,"odn_sxh_2026":10,"total_2026":229},{"week":"T31","label":"Tuần 31","sxh_2026":158,"sxh_2025":997,"tcm_2026":132,"tcm_2025":1212,"odn_sxh_2026":12,"total_2026":290},{"week":"T32","label":"Tuần 32","sxh_2026":152,"sxh_2025":1051,"tcm_2026":108,"tcm_2025":1255,"odn_sxh_2026":11,"total_2026":260},{"week":"T33","label":"Tuần 33","sxh_2026":159,"sxh_2025":1125,"tcm_2026":121,"tcm_2025":1302,"odn_sxh_2026":10,"total_2026":280},{"week":"T34","label":"Tuần 34","sxh_2026":170,"sxh_2025":1209,"tcm_2026":138,"tcm_2025":1356,"odn_sxh_2026":12,"total_2026":308},{"week":"T35","label":"Tuần 35","sxh_2026":249,"sxh_2025":1305,"tcm_2026":78,"tcm_2025":1399,"odn_sxh_2026":29,"total_2026":327},{"week":"T36","label":"Tuần 36","sxh_2026":249,"sxh_2025":1397,"tcm_2026":41,"tcm_2025":1446,"odn_sxh_2026":22,"total_2026":290},{"week":"T37","label":"Tuần 37","sxh_2026":394,"sxh_2025":1508,"tcm_2026":53,"tcm_2025":1521,"odn_sxh_2026":36,"total_2026":447},{"week":"T38","label":"Tuần 38","sxh_2026":397,"sxh_2025":1619,"tcm_2026":73,"tcm_2025":1583,"odn_sxh_2026":28,"total_2026":470},{"week":"T39","label":"Tuần 39","sxh_2026":351,"sxh_2025":1739,"tcm_2026":68,"tcm_2025":1652,"odn_sxh_2026":24,"total_2026":419},{"week":"T40","label":"Tuần 40","sxh_2026":462,"sxh_2025":1906,"tcm_2026":65,"tcm_2025":1704,"odn_sxh_2026":40,"total_2026":527},{"week":"T41","label":"Tuần 41","sxh_2026":494,"sxh_2025":2138,"tcm_2026":65,"tcm_2025":1750,"odn_sxh_2026":40,"total_2026":559},{"week":"T42","label":"Tuần 42","sxh_2026":706,"sxh_2025":2356,"tcm_2026":69,"tcm_2025":1810,"odn_sxh_2026":69,"total_2026":775},{"week":"T43","label":"Tuần 43","sxh_2026":765,"sxh_2025":2565,"tcm_2026":69,"tcm_2025":1836,"odn_sxh_2026":56,"total_2026":834},{"week":"T44","label":"Tuần 44","sxh_2026":1016,"sxh_2025":2712,"tcm_2026":73,"tcm_2025":1858,"odn_sxh_2026":67,"total_2026":1089},{"week":"T45","label":"Tuần 45","sxh_2026":1394,"sxh_2025":2914,"tcm_2026":63,"tcm_2025":1874,"odn_sxh_2026":89,"total_2026":1457},{"week":"T46","label":"Tuần 46","sxh_2026":1925,"sxh_2025":3145,"tcm_2026":52,"tcm_2025":1893,"odn_sxh_2026":87,"total_2026":1977},{"week":"T47","label":"Tuần 47","sxh_2026":2219,"sxh_2025":3384,"tcm_2026":44,"tcm_2025":1923,"odn_sxh_2026":94,"total_2026":2263},{"week":"T48","label":"Tuần 48","sxh_2026":2078,"sxh_2025":3579,"tcm_2026":37,"tcm_2025":1948,"odn_sxh_2026":67,"total_2026":2115},{"week":"T49","label":"Tuần 49","sxh_2026":2108,"sxh_2025":3744,"tcm_2026":36,"tcm_2025":1982,"odn_sxh_2026":77,"total_2026":2144}],"monthlyTrends2026":[{"month":"Tháng 01","sxh_2026":354,"tcm_2026":109,"sxh_2025":293,"total_2026":463},{"month":"Tháng 02","sxh_2026":228,"tcm_2026":84,"sxh_2025":110,"total_2026":312},{"month":"Tháng 03","sxh_2026":208,"tcm_2026":290,"sxh_2025":115,"total_2026":498},{"month":"Tháng 04","sxh_2026":148,"tcm_2026":770,"sxh_2025":79,"total_2026":918},{"month":"Tháng 05","sxh_2026":140,"tcm_2026":777,"sxh_2025":95,"total_2026":917},{"month":"Tháng 06","sxh_2026":258,"tcm_2026":789,"sxh_2025":104,"total_2026":1047},{"month":"Tháng 07","sxh_2026":346,"tcm_2026":551,"sxh_2025":134,"total_2026":897},{"month":"Tháng 08","sxh_2026":888,"tcm_2026":577,"sxh_2025":375,"total_2026":1465},{"month":"Tháng 09","sxh_2026":1391,"tcm_2026":235,"sxh_2025":434,"total_2026":1626},{"month":"Tháng 10","sxh_2026":3443,"tcm_2026":341,"sxh_2025":973,"total_2026":3784},{"month":"Tháng 11","sxh_2026":7616,"tcm_2026":196,"sxh_2025":867,"total_2026":7812},{"month":"Tháng 12","sxh_2026":2108,"tcm_2026":36,"sxh_2025":165,"total_2026":2144}],"hotspots":{"sxhTopCases":[{"ward":"Phường Ngũ Hành Sơn","cases":295,"rate":1670.9,"district":"Ngũ Hành Sơn","cum":1862},{"ward":"Phường Thanh Khê","cases":120,"rate":451.1,"district":"Thanh Khê","cum":823},{"ward":"Phường An Khê","cases":118,"rate":1069.0,"district":"Thanh Khê","cum":1038},{"ward":"Phường An Hải","cases":114,"rate":717.9,"district":"Sơn Trà","cum":703},{"ward":"Phường Cẩm Lệ","cases":98,"rate":750.6,"district":"Cẩm Lệ","cum":648},{"ward":"Phường Sơn Trà","cases":97,"rate":1061.2,"district":"Sơn Trà","cum":878},{"ward":"Xã Thăng Điền","cases":85,"rate":520.7,"district":"Thăng Bình","cum":182},{"ward":"Phường Hải Châu","cases":72,"rate":382.0,"district":"Hải Châu","cum":413},{"ward":"Xã Thăng Bình","cases":69,"rate":1359.7,"district":"Thăng Bình","cum":641},{"ward":"Phường Điện Bàn Bắc","cases":65,"rate":2024.9,"district":"Điện Bàn","cum":593}],"sxhTopRates":[{"ward":"Phường Điện Bàn Bắc","rate":2024.9,"cases":593,"district":"Điện Bàn","pop":29285},{"ward":"Xã Khâm Đức","rate":1994.5,"cases":187,"district":"Phước Sơn","pop":9376},{"ward":"Phường Ngũ Hành Sơn","rate":1670.9,"cases":1862,"district":"Ngũ Hành Sơn","pop":111434},{"ward":"Xã Thăng Bình","rate":1359.7,"cases":641,"district":"Thăng Bình","pop":47142},{"ward":"Xã Xuân Phú","rate":1281.1,"cases":396,"district":"Quế Sơn","pop":30912},{"ward":"Xã Duy Xuyên","rate":1186.6,"cases":316,"district":"Duy Xuyên","pop":26630},{"ward":"Phường Hội An Tây","rate":1101.2,"cases":451,"district":"Hội An","pop":40955},{"ward":"Phường An Khê","rate":1069.0,"cases":1038,"district":"Thanh Khê","pop":97096},{"ward":"Phường Sơn Trà","rate":1061.2,"cases":878,"district":"Sơn Trà","pop":82733},{"ward":"Phường Điện Bàn Đông","rate":918.2,"cases":681,"district":"Điện Bàn","pop":74167}],"tcmTopCases":[{"ward":"Phường Thanh Khê","cases":4,"rate":142.5,"district":"Thanh Khê"},{"ward":"Phường Ngũ Hành Sơn","cases":4,"rate":255.8,"district":"Ngũ Hành Sơn"},{"ward":"Phường Liên Chiểu","cases":3,"rate":187.5,"district":"Liên Chiểu"},{"ward":"Phường Sơn Trà","cases":2,"rate":201.8,"district":"Sơn Trà"},{"ward":"Xã Tam Xuân","cases":2,"rate":318.9,"district":"Núi Thành"}]},"wards":[{"district":"Hải Châu","ward":"Phường Hải Châu","pop":108108,"sxh_w":72,"sxh_cum":413,"sxh_4w":210,"sxh_rate":382.03,"tcm_w":0,"tcm_cum":133,"tcm_rate":123.03,"odn_w":0,"odn_cum":14,"total_cum":546,"w_sxh":[4,3,7,9,3,10,1,2,2,1,2,5,3,0,1,0,2,1,2,2,1,4,1,1,5,0,1,1,2,4,6,2,4,1,0,5,12,8,2,12,8,11,23,12,17,33,45,60,72,0],"w_tcm":[0,2,0,0,2,0,0,0,1,0,0,5,5,7,8,8,5,6,4,15,5,8,6,2,1,1,3,7,3,5,1,1,0,3,0,2,2,4,1,0,1,2,0,2,4,0,0,1,0,0],"w_odn":[0,0,0,1,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0,0,0,0,0,0,0,1,0,1,1,0,1,2,1,1,0,0]},{"district":"Hải Châu","ward":"Phường Hòa Cường","pop":90751,"sxh_w":0,"sxh_cum":480,"sxh_4w":205,"sxh_rate":528.92,"tcm_w":0,"tcm_cum":166,"tcm_rate":182.92,"odn_w":3,"odn_cum":17,"total_cum":646,"w_sxh":[0,6,7,9,10,6,5,1,3,2,1,3,6,2,2,1,1,0,1,2,3,4,5,0,7,0,7,2,5,0,3,3,3,6,3,1,5,9,8,8,18,18,15,27,47,46,67,92,0,0],"w_tcm":[3,5,1,2,0,2,0,0,1,3,3,4,3,3,5,18,12,8,10,3,6,10,7,2,3,2,10,2,4,5,2,1,1,2,2,1,3,3,3,1,3,0,0,1,0,1,4,1,0,0],"w_odn":[0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,1,1,1,2,1,2,3,1]},{"district":"Thanh Khê","ward":"Phường Thanh Khê","pop":182432,"sxh_w":120,"sxh_cum":823,"sxh_4w":415,"sxh_rate":451.13,"tcm_w":4,"tcm_cum":260,"tcm_rate":142.52,"odn_w":2,"odn_cum":33,"total_cum":1083,"w_sxh":[8,6,9,6,5,11,8,2,6,3,9,3,5,0,2,3,5,4,1,3,2,2,1,3,2,0,0,1,3,3,5,7,7,3,11,12,8,15,18,15,10,26,22,46,87,99,116,80,120,0],"w_tcm":[0,1,3,2,0,0,2,0,1,2,4,7,4,10,14,8,17,9,7,13,13,19,8,4,9,5,7,5,8,11,7,5,7,5,4,2,3,4,3,1,1,4,0,5,3,4,2,3,4,0],"w_odn":[0,1,1,1,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,1,0,1,0,1,1,1,0,0,2,3,1,3,4,4,2,2,2]},{"district":"Thanh Khê","ward":"Phường An Khê","pop":97096,"sxh_w":118,"sxh_cum":1038,"sxh_4w":510,"sxh_rate":1069.05,"tcm_w":0,"tcm_cum":187,"tcm_rate":192.59,"odn_w":10,"odn_cum":91,"total_cum":1225,"w_sxh":[3,10,7,2,4,9,3,0,5,5,1,3,2,0,2,2,1,2,1,3,1,0,6,3,4,3,3,4,6,7,11,17,15,10,14,21,16,20,10,27,41,44,55,47,78,139,150,103,118,0],"w_tcm":[2,2,4,2,9,6,0,1,6,1,4,4,2,4,8,6,7,6,9,10,3,11,4,7,7,6,6,0,1,5,10,1,3,4,2,2,1,1,5,1,1,0,3,1,1,5,3,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,1,0,0,0,0,0,0,2,0,0,0,0,0,1,1,0,3,1,1,2,2,2,2,0,0,10,4,6,3,6,14,8,10,10,0]},{"district":"Sơn Trà","ward":"Phường An Hải","pop":97928,"sxh_w":114,"sxh_cum":703,"sxh_4w":329,"sxh_rate":717.87,"tcm_w":0,"tcm_cum":124,"tcm_rate":126.62,"odn_w":2,"odn_cum":62,"total_cum":827,"w_sxh":[4,6,4,4,5,2,1,1,2,2,0,1,0,1,1,1,3,2,1,2,2,3,3,4,7,2,4,3,4,1,6,6,8,6,8,9,15,22,25,17,20,30,27,35,64,66,76,73,114,0],"w_tcm":[0,2,0,1,3,1,0,0,0,1,1,2,6,7,3,5,4,7,7,6,10,7,12,3,8,0,5,3,1,3,0,2,1,1,2,1,1,1,2,1,2,2,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1,0,0,0,0,0,0,1,0,0,0,1,3,2,2,3,5,9,3,6,5,5,5,5,2,0]},{"district":"Sơn Trà","ward":"Phường Sơn Trà","pop":82733,"sxh_w":97,"sxh_cum":878,"sxh_4w":413,"sxh_rate":1061.25,"tcm_w":2,"tcm_cum":167,"tcm_rate":201.85,"odn_w":3,"odn_cum":60,"total_cum":1045,"w_sxh":[1,1,4,3,3,5,1,0,2,0,0,0,1,0,1,1,0,0,1,0,1,1,1,1,2,1,4,4,3,5,8,10,9,10,13,15,25,34,17,19,26,35,39,76,82,95,128,93,97,0],"w_tcm":[1,0,0,0,1,1,0,0,1,0,1,1,4,3,11,3,11,6,12,5,4,5,11,5,12,7,3,3,4,6,8,3,3,2,3,2,3,4,1,3,0,0,1,3,0,2,2,4,2,0],"w_odn":[0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,1,2,2,3,4,1,2,2,5,5,6,5,5,5,3,3,5]},{"district":"Ngũ Hành Sơn","ward":"Phường Ngũ Hành Sơn","pop":111434,"sxh_w":295,"sxh_cum":1862,"sxh_4w":955,"sxh_rate":1670.94,"tcm_w":4,"tcm_cum":285,"tcm_rate":255.76,"odn_w":7,"odn_cum":110,"total_cum":2147,"w_sxh":[0,4,8,7,4,4,4,2,0,4,1,3,3,4,3,2,2,2,0,0,2,3,3,4,7,0,16,8,12,16,25,18,28,19,42,23,37,61,38,36,46,68,74,116,148,226,230,204,295,0],"w_tcm":[0,3,2,1,2,3,6,2,0,4,7,3,7,8,14,14,16,18,17,14,12,4,7,5,7,0,7,10,5,8,5,4,7,6,5,3,5,5,4,5,4,4,3,5,5,1,1,3,4,0],"w_odn":[0,0,0,2,2,0,1,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,3,0,1,3,3,2,1,0,5,5,5,5,2,3,4,9,2,11,9,8,9,6,7,0]},{"district":"Liên Chiểu","ward":"Phường Hải Vân","pop":54597,"sxh_w":50,"sxh_cum":489,"sxh_4w":223,"sxh_rate":895.65,"tcm_w":0,"tcm_cum":122,"tcm_rate":223.46,"odn_w":2,"odn_cum":28,"total_cum":611,"w_sxh":[3,2,1,1,4,3,2,0,1,2,1,4,2,3,1,1,2,0,0,2,4,2,0,3,0,5,5,1,1,1,2,2,2,4,8,7,16,13,19,13,15,17,32,30,29,49,81,43,50,0],"w_tcm":[2,1,1,1,1,0,0,0,0,0,1,0,1,2,6,9,6,5,5,5,6,11,2,3,0,6,3,1,0,2,4,2,3,5,3,2,1,4,0,3,5,5,1,2,0,1,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,2,0,1,1,1,3,0,1,6,0,4,4,2,0]},{"district":"Liên Chiểu","ward":"Phường Liên Chiểu","pop":82123,"sxh_w":58,"sxh_cum":574,"sxh_4w":268,"sxh_rate":698.95,"tcm_w":3,"tcm_cum":154,"tcm_rate":187.52,"odn_w":5,"odn_cum":35,"total_cum":728,"w_sxh":[3,6,5,2,4,3,1,0,1,2,2,1,2,2,5,2,2,3,2,1,2,0,1,1,0,4,1,1,4,0,3,2,4,4,7,7,11,14,7,10,12,22,40,46,54,91,60,59,58,0],"w_tcm":[2,2,0,1,1,3,0,0,2,2,2,3,4,4,3,8,5,2,2,5,6,10,8,10,0,8,2,4,8,4,3,0,2,3,5,2,0,0,4,2,3,1,0,4,3,3,2,3,3,0],"w_odn":[0,0,1,1,0,0,0,0,0,0,1,0,1,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,1,0,2,0,2,1,1,3,6,1,5,5,3]},{"district":"Liên Chiểu","ward":"Phường Hòa Khánh","pop":131038,"sxh_w":36,"sxh_cum":520,"sxh_4w":204,"sxh_rate":396.83,"tcm_w":0,"tcm_cum":145,"tcm_rate":110.65,"odn_w":2,"odn_cum":42,"total_cum":665,"w_sxh":[2,2,10,3,6,4,6,0,2,1,2,3,2,2,3,1,2,4,4,1,4,1,1,3,0,3,0,3,2,2,3,5,5,3,6,9,17,6,17,14,19,17,28,35,53,60,60,48,36,0],"w_tcm":[3,1,0,0,1,0,1,0,2,5,2,3,0,4,4,6,3,4,6,2,6,8,8,4,0,11,0,3,1,5,5,6,4,9,2,1,2,1,5,2,2,1,3,4,3,2,0,0,0,0],"w_odn":[0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,3,0,0,2,2,0,2,6,6,7,4,2,2,0]},{"district":"Cẩm Lệ","ward":"Phường Cẩm Lệ","pop":86334,"sxh_w":98,"sxh_cum":648,"sxh_4w":348,"sxh_rate":750.57,"tcm_w":0,"tcm_cum":171,"tcm_rate":198.07,"odn_w":0,"odn_cum":37,"total_cum":819,"w_sxh":[8,2,2,5,3,3,2,0,2,3,3,2,1,2,0,2,1,0,1,1,1,4,2,1,4,1,0,3,2,2,4,1,3,12,3,13,10,8,16,24,12,29,35,38,29,67,98,85,98,0],"w_tcm":[1,1,1,5,1,1,0,0,4,0,3,1,6,0,10,17,16,17,11,6,5,11,4,4,2,2,2,3,1,0,3,1,0,8,3,3,1,0,2,7,1,2,1,1,1,0,1,1,0,0],"w_odn":[2,0,0,1,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0,0,1,2,0,1,2,0,4,3,2,3,3,2,2,5,0,0,0]},{"district":"Cẩm Lệ","ward":"Phường Hòa Xuân","pop":97798,"sxh_w":59,"sxh_cum":434,"sxh_4w":198,"sxh_rate":443.77,"tcm_w":0,"tcm_cum":180,"tcm_rate":184.05,"odn_w":3,"odn_cum":32,"total_cum":614,"w_sxh":[5,6,2,2,2,1,0,1,0,0,2,2,2,3,1,1,0,1,2,3,2,0,1,2,1,1,5,1,0,0,4,2,2,1,9,3,0,10,6,18,20,19,22,30,41,45,43,51,59,0],"w_tcm":[1,2,1,2,3,3,2,0,3,3,2,1,7,2,14,17,15,12,15,8,4,6,5,4,2,2,0,3,3,1,2,4,2,1,5,3,0,8,2,2,2,1,2,1,1,1,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,1,1,2,2,3,1,2,3,2,5,3,3,1]},{"district":"Hòa Vang","ward":"Xã Hòa Vang","pop":25492,"sxh_w":13,"sxh_cum":121,"sxh_4w":45,"sxh_rate":474.66,"tcm_w":0,"tcm_cum":50,"tcm_rate":196.14,"odn_w":1,"odn_cum":13,"total_cum":171,"w_sxh":[0,1,1,0,0,0,1,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,1,0,1,0,0,2,0,1,3,3,3,1,8,6,7,5,4,4,4,6,3,4,5,10,14,8,13,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,1,5,3,3,5,1,3,1,2,2,1,0,0,1,0,0,2,4,1,2,0,2,0,1,2,0,1,3,0,2,0,0,1,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,1,0,1,1,1,0,0,0,0,1,1,1,2,1,1,0]},{"district":"Hòa Vang","ward":"Xã Bà Nà","pop":21577,"sxh_w":9,"sxh_cum":95,"sxh_4w":37,"sxh_rate":440.28,"tcm_w":0,"tcm_cum":55,"tcm_rate":254.9,"odn_w":1,"odn_cum":9,"total_cum":150,"w_sxh":[1,0,1,2,0,0,0,0,0,1,0,2,1,2,0,1,0,1,0,1,1,0,0,1,1,0,0,0,2,1,2,0,2,2,1,1,2,0,1,5,6,7,1,3,6,3,14,11,9,0],"w_tcm":[0,2,0,0,0,0,0,0,0,0,0,0,1,2,1,3,3,2,2,2,3,4,1,0,1,2,2,2,0,1,3,0,3,1,0,0,1,0,2,1,1,3,0,2,1,0,2,1,0,0],"w_odn":[0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,0,0,0,1,0,0,2,1,0]},{"district":"Hòa Vang","ward":"Xã Hòa Tiến","pop":38721,"sxh_w":16,"sxh_cum":203,"sxh_4w":69,"sxh_rate":524.26,"tcm_w":0,"tcm_cum":63,"tcm_rate":162.7,"odn_w":1,"odn_cum":31,"total_cum":266,"w_sxh":[0,1,1,1,0,0,1,1,0,1,0,1,0,1,0,1,0,0,0,0,0,0,1,0,0,1,1,1,0,2,1,3,6,5,11,8,3,3,9,14,15,13,7,13,8,19,16,18,16,0],"w_tcm":[1,0,0,1,0,0,0,0,0,0,0,1,1,2,6,5,5,3,5,2,3,3,0,1,3,0,0,2,2,2,1,0,2,1,0,0,0,0,1,2,2,1,0,1,1,3,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,1,3,0,0,3,1,2,1,2,2,2,6,2,2,1,1]},{"district":"Núi Thành","ward":"Xã Núi Thành","pop":59512,"sxh_w":28,"sxh_cum":137,"sxh_4w":62,"sxh_rate":230.21,"tcm_w":0,"tcm_cum":73,"tcm_rate":122.66,"odn_w":3,"odn_cum":7,"total_cum":210,"w_sxh":[0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,2,3,2,5,3,1,1,1,3,0,0,1,5,6,0,11,3,13,10,9,16,9,28,0],"w_tcm":[1,0,0,0,0,0,0,0,0,0,0,1,0,0,5,4,1,2,1,1,3,7,0,3,2,2,0,0,0,4,1,1,3,4,0,0,0,2,5,4,0,6,2,4,4,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0,1,0,3,0]},{"district":"Núi Thành","ward":"Xã Tam Mỹ","pop":15440,"sxh_w":2,"sxh_cum":22,"sxh_4w":8,"sxh_rate":142.49,"tcm_w":1,"tcm_cum":15,"tcm_rate":97.15,"odn_w":0,"odn_cum":0,"total_cum":37,"w_sxh":[0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,1,1,1,0,0,0,0,0,0,0,0,3,1,2,1,2,4,0,2,0],"w_tcm":[0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,1,0,0,1,2,2,0,0,2,0,1,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Núi Thành","ward":"Xã Tam Anh","pop":25798,"sxh_w":8,"sxh_cum":62,"sxh_4w":26,"sxh_rate":240.33,"tcm_w":1,"tcm_cum":68,"tcm_rate":263.59,"odn_w":0,"odn_cum":3,"total_cum":130,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,2,2,0,0,1,1,0,0,5,0,0,1,3,0,0,1,1,0,0,0,2,3,1,3,2,0,2,4,3,9,6,8,0],"w_tcm":[0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,1,2,4,2,4,4,2,4,1,1,4,5,1,6,3,2,9,4,0,0,0,0,3,0,0,0,0,2,0,1,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0]},{"district":"Núi Thành","ward":"Xã Đức Phú","pop":8266,"sxh_w":0,"sxh_cum":4,"sxh_4w":1,"sxh_rate":48.39,"tcm_w":0,"tcm_cum":10,"tcm_rate":120.98,"odn_w":0,"odn_cum":0,"total_cum":14,"w_sxh":[0,1,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,1,1,0,2,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Núi Thành","ward":"Xã Tam Xuân","pop":36690,"sxh_w":28,"sxh_cum":72,"sxh_4w":44,"sxh_rate":196.24,"tcm_w":2,"tcm_cum":117,"tcm_rate":318.89,"odn_w":1,"odn_cum":3,"total_cum":189,"w_sxh":[0,3,2,0,0,1,0,0,0,0,2,0,0,1,1,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,1,4,3,2,5,5,6,5,28,0],"w_tcm":[0,0,1,0,0,0,0,0,2,3,0,2,1,1,2,1,2,8,2,8,10,12,5,5,3,4,6,5,4,4,2,7,4,5,2,0,0,0,0,0,0,1,1,2,0,0,0,0,2,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,1,3]},{"district":"Núi Thành","ward":"Xã Tam Hải","pop":6994,"sxh_w":1,"sxh_cum":10,"sxh_4w":3,"sxh_rate":142.98,"tcm_w":0,"tcm_cum":2,"tcm_rate":28.6,"odn_w":0,"odn_cum":0,"total_cum":12,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,2,0,0,0,0,1,2,1,0,1,1,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Tam Kỳ","ward":"Phường Tam Kỳ","pop":32650,"sxh_w":2,"sxh_cum":42,"sxh_4w":14,"sxh_rate":128.64,"tcm_w":0,"tcm_cum":89,"tcm_rate":272.59,"odn_w":0,"odn_cum":6,"total_cum":131,"w_sxh":[0,0,2,1,1,2,1,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,1,0,0,1,1,0,1,2,0,0,2,0,3,0,0,1,1,1,0,1,2,0,1,3,4,5,2,0],"w_tcm":[1,0,0,0,1,0,0,0,1,0,1,2,3,0,3,0,0,0,3,1,2,9,1,3,11,8,5,3,10,6,1,1,2,3,1,0,2,2,0,0,1,0,0,1,0,1,0,0,0,0],"w_odn":[0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,1,0,0,0,0,2,0,0,0]},{"district":"Tam Kỳ","ward":"Phường Quảng Phú","pop":38855,"sxh_w":11,"sxh_cum":71,"sxh_4w":39,"sxh_rate":182.73,"tcm_w":0,"tcm_cum":63,"tcm_rate":162.14,"odn_w":0,"odn_cum":3,"total_cum":134,"w_sxh":[1,0,0,0,0,2,0,0,0,0,0,0,0,0,4,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,0,1,2,2,2,1,3,1,0,2,0,2,5,4,12,12,11,0],"w_tcm":[0,0,1,1,0,0,0,0,0,0,1,0,1,0,0,0,3,2,4,3,5,5,1,0,0,0,1,2,2,3,7,2,6,3,1,0,2,3,1,2,0,0,0,0,1,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0]},{"district":"Tam Kỳ","ward":"Phường Hương Trà","pop":31067,"sxh_w":14,"sxh_cum":51,"sxh_4w":33,"sxh_rate":164.16,"tcm_w":0,"tcm_cum":56,"tcm_rate":180.26,"odn_w":3,"odn_cum":5,"total_cum":107,"w_sxh":[0,0,0,0,0,1,1,0,0,1,1,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,1,0,1,0,2,3,3,3,7,9,14,0],"w_tcm":[0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,3,4,1,1,2,2,3,2,0,12,1,2,3,7,3,2,2,0,1,0,0,0,0,0,0,0,0,0,1,0,0,2,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,3,0]},{"district":"Tam Kỳ","ward":"Phường Bàn Thạch","pop":24490,"sxh_w":35,"sxh_cum":190,"sxh_4w":115,"sxh_rate":775.83,"tcm_w":0,"tcm_cum":97,"tcm_rate":396.08,"odn_w":1,"odn_cum":5,"total_cum":287,"w_sxh":[0,2,0,1,0,0,0,0,1,0,1,0,0,0,1,0,0,0,1,0,0,0,0,3,1,0,2,0,0,0,0,0,2,3,2,2,1,2,1,4,3,8,6,11,17,21,34,25,35,0],"w_tcm":[0,1,0,0,0,0,0,0,4,3,0,1,0,0,2,1,3,3,6,5,4,8,4,3,5,8,2,4,4,3,5,3,3,4,0,2,0,0,1,1,0,1,0,0,2,0,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,1,0,0,0,1,0,1,0]},{"district":"Phú Ninh","ward":"Xã Tây Hồ","pop":28893,"sxh_w":8,"sxh_cum":107,"sxh_4w":48,"sxh_rate":370.33,"tcm_w":0,"tcm_cum":83,"tcm_rate":287.27,"odn_w":0,"odn_cum":3,"total_cum":190,"w_sxh":[0,1,2,0,1,1,1,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,1,0,0,2,0,1,3,8,2,6,1,10,4,8,3,11,14,15,8,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,3,1,2,4,3,2,3,1,3,5,5,0,0,1,4,7,3,3,3,1,3,9,10,0,0,1,0,1,1,1,3,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,1,0,0,0]},{"district":"Phú Ninh","ward":"Xã Chiên Đàn","pop":28119,"sxh_w":11,"sxh_cum":147,"sxh_4w":63,"sxh_rate":522.78,"tcm_w":0,"tcm_cum":81,"tcm_rate":288.06,"odn_w":0,"odn_cum":4,"total_cum":228,"w_sxh":[0,1,0,0,0,0,0,0,0,0,0,1,0,0,2,0,0,0,0,0,0,0,1,0,1,0,0,0,0,1,2,0,1,0,0,0,0,0,0,2,4,8,10,40,10,22,20,10,11,0],"w_tcm":[0,0,0,0,0,0,0,0,0,1,0,0,0,0,8,2,2,3,0,0,0,0,4,0,9,0,5,6,7,3,6,3,2,4,2,3,0,2,1,0,6,0,0,1,0,0,0,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,1,0,0,1,0,0]},{"district":"Phú Ninh","ward":"Xã Phú Ninh","pop":23097,"sxh_w":4,"sxh_cum":32,"sxh_4w":16,"sxh_rate":138.55,"tcm_w":1,"tcm_cum":39,"tcm_rate":168.85,"odn_w":1,"odn_cum":1,"total_cum":71,"w_sxh":[0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,2,2,2,2,4,2,5,5,4,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,0,0,2,0,0,1,0,1,1,3,3,0,2,2,2,0,7,0,1,1,1,1,0,2,0,1,3,1,0,0,0,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0]},{"district":"Tiên Phước","ward":"Xã Lãnh Ngọc","pop":12153,"sxh_w":0,"sxh_cum":11,"sxh_4w":0,"sxh_rate":90.51,"tcm_w":0,"tcm_cum":24,"tcm_rate":197.48,"odn_w":0,"odn_cum":0,"total_cum":35,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,3,1,1,1,0,0,0,0,0,0,1],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,1,0,1,0,2,2,1,0,0,0,0,0,2,0,0,0,0,0,0,0,0,1,0,1,5,3,0,1,1,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Tiên Phước","ward":"Xã Tiên Phước","pop":22672,"sxh_w":5,"sxh_cum":31,"sxh_4w":14,"sxh_rate":136.73,"tcm_w":1,"tcm_cum":60,"tcm_rate":264.64,"odn_w":1,"odn_cum":2,"total_cum":91,"w_sxh":[0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,1,3,0,1,2,3,0,1,3,3,3,5,0],"w_tcm":[0,0,0,0,1,0,0,0,0,0,0,0,1,1,8,4,4,1,0,2,0,4,1,0,0,3,2,1,2,0,0,2,5,5,0,0,0,0,2,2,1,0,3,1,2,1,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0]},{"district":"Tiên Phước","ward":"Xã Thạnh Bình","pop":19765,"sxh_w":4,"sxh_cum":43,"sxh_4w":14,"sxh_rate":217.56,"tcm_w":0,"tcm_cum":86,"tcm_rate":435.11,"odn_w":0,"odn_cum":2,"total_cum":129,"w_sxh":[0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,6,3,3,2,2,1,4,2,1,0,6,4,4,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,2,0,2,1,5,8,8,1,2,0,4,3,5,3,2,2,3,5,2,1,1,0,1,2,2,2,5,3,3,2,2,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,0]},{"district":"Tiên Phước","ward":"Xã Sơn Cẩm Hà","pop":13784,"sxh_w":0,"sxh_cum":20,"sxh_4w":11,"sxh_rate":145.1,"tcm_w":0,"tcm_cum":15,"tcm_rate":108.82,"odn_w":0,"odn_cum":1,"total_cum":35,"w_sxh":[1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,1,0,0,3,0,1,0,0,0,5,2,4,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,1,3,2,0,0,0,1,1,0,1,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,2,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0]},{"district":"Bắc Trà My","ward":"Xã Trà Liên","pop":5779,"sxh_w":0,"sxh_cum":5,"sxh_4w":1,"sxh_rate":86.52,"tcm_w":0,"tcm_cum":10,"tcm_rate":173.04,"odn_w":0,"odn_cum":0,"total_cum":15,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,1,1,0,0,0,0,1,0,0],"w_tcm":[0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0,0,1,0,0,0,0,0,0,2,0,0,0,0,0,0,0,3,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Bắc Trà My","ward":"Xã Trà Giáp","pop":5305,"sxh_w":0,"sxh_cum":2,"sxh_4w":1,"sxh_rate":37.7,"tcm_w":0,"tcm_cum":9,"tcm_rate":169.65,"odn_w":0,"odn_cum":0,"total_cum":11,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,3,0,2,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Bắc Trà My","ward":"Xã Trà Tân","pop":5472,"sxh_w":0,"sxh_cum":5,"sxh_4w":0,"sxh_rate":91.37,"tcm_w":0,"tcm_cum":8,"tcm_rate":146.2,"odn_w":0,"odn_cum":0,"total_cum":13,"w_sxh":[1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,3,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,4,2,0,1,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Bắc Trà My","ward":"Xã Trà Đốc","pop":9246,"sxh_w":0,"sxh_cum":8,"sxh_4w":2,"sxh_rate":86.52,"tcm_w":0,"tcm_cum":14,"tcm_rate":151.42,"odn_w":0,"odn_cum":0,"total_cum":22,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,2,1,0,0,0,2,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,1,2,1,2,1,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Bắc Trà My","ward":"Xã Trà My","pop":17269,"sxh_w":4,"sxh_cum":19,"sxh_4w":7,"sxh_rate":110.02,"tcm_w":2,"tcm_cum":31,"tcm_rate":179.51,"odn_w":0,"odn_cum":2,"total_cum":50,"w_sxh":[0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,1,5,0,1,0,0,0,0,0,3,4,0],"w_tcm":[0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,2,1,0,2,1,2,0,2,2,0,0,2,4,0,0,0,1,0,1,0,1,0,0,0,0,1,0,0,0,1,3,1,2,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Trà My","ward":"Xã Nam Trà My","pop":7976,"sxh_w":0,"sxh_cum":6,"sxh_4w":3,"sxh_rate":75.23,"tcm_w":0,"tcm_cum":6,"tcm_rate":75.23,"odn_w":0,"odn_cum":0,"total_cum":12,"w_sxh":[0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,1,1,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,0,1,0,1,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Trà My","ward":"Xã Trà Tập","pop":7420,"sxh_w":0,"sxh_cum":3,"sxh_4w":2,"sxh_rate":40.43,"tcm_w":0,"tcm_cum":4,"tcm_rate":53.91,"odn_w":0,"odn_cum":0,"total_cum":7,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Trà My","ward":"Xã Trà Vân","pop":4648,"sxh_w":0,"sxh_cum":1,"sxh_4w":0,"sxh_rate":21.51,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":1,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Trà My","ward":"Xã Trà Linh","pop":6697,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":0,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Trà My","ward":"Xã Trà Leng","pop":5950,"sxh_w":0,"sxh_cum":11,"sxh_4w":0,"sxh_rate":184.87,"tcm_w":0,"tcm_cum":3,"tcm_rate":50.42,"odn_w":0,"odn_cum":0,"total_cum":14,"w_sxh":[0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,1,0,2,1,0,0,1,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Thăng Bình","ward":"Xã Thăng Bình","pop":47142,"sxh_w":69,"sxh_cum":641,"sxh_4w":348,"sxh_rate":1359.72,"tcm_w":0,"tcm_cum":60,"tcm_rate":127.28,"odn_w":5,"odn_cum":31,"total_cum":701,"w_sxh":[6,3,2,3,5,2,2,0,1,1,3,1,2,1,0,0,3,0,1,1,0,0,0,1,3,0,1,1,2,3,12,13,7,6,12,14,13,12,5,9,15,19,29,22,57,90,83,106,69,0],"w_tcm":[0,1,0,1,0,0,0,0,1,1,0,0,0,2,1,1,2,0,4,3,6,3,0,7,2,0,4,2,1,0,2,2,0,4,0,1,3,1,0,0,2,1,0,0,0,0,1,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,1,1,0,1,0,0,2,1,2,3,0,6,2,2,3,5,0]},{"district":"Thăng Bình","ward":"Xã Thăng An","pop":42206,"sxh_w":41,"sxh_cum":249,"sxh_4w":167,"sxh_rate":589.96,"tcm_w":1,"tcm_cum":92,"tcm_rate":217.98,"odn_w":1,"odn_cum":6,"total_cum":341,"w_sxh":[4,6,3,1,1,2,1,0,0,0,0,0,0,1,0,0,0,0,1,2,2,1,0,3,4,0,2,0,0,1,1,1,0,1,0,1,2,0,1,0,3,2,5,6,24,29,48,49,41,0],"w_tcm":[0,1,0,0,0,1,0,0,1,1,0,1,0,1,8,8,5,0,6,5,6,5,0,9,7,0,6,5,0,0,0,1,3,0,1,0,0,2,0,0,1,1,0,0,3,2,1,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,0,2,0,1,0]},{"district":"Thăng Bình","ward":"Xã Thăng Trường","pop":22202,"sxh_w":37,"sxh_cum":158,"sxh_4w":122,"sxh_rate":711.65,"tcm_w":0,"tcm_cum":64,"tcm_rate":288.26,"odn_w":2,"odn_cum":11,"total_cum":222,"w_sxh":[0,0,0,1,1,2,0,0,1,0,0,0,1,1,0,0,0,0,0,0,0,0,0,2,0,0,0,0,1,0,1,0,0,0,0,0,0,3,0,2,3,9,4,1,3,17,26,42,37,0],"w_tcm":[0,0,0,0,0,1,1,0,1,2,3,4,0,1,1,2,2,0,3,6,3,5,0,2,0,0,5,4,1,2,0,3,1,1,1,0,1,0,0,0,1,0,1,4,1,0,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,2,1,0,0,3,2,0,2,1]},{"district":"Thăng Bình","ward":"Xã Thăng Điền","pop":34950,"sxh_w":85,"sxh_cum":182,"sxh_4w":133,"sxh_rate":520.74,"tcm_w":1,"tcm_cum":83,"tcm_rate":237.48,"odn_w":3,"odn_cum":10,"total_cum":265,"w_sxh":[3,4,1,2,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,2,1,0,2,0,0,0,1,1,1,1,0,0,2,1,2,0,4,1,3,5,10,23,25,0,85,0],"w_tcm":[1,0,0,0,0,1,0,0,2,1,2,1,0,2,4,3,2,0,2,5,7,3,0,7,2,0,7,2,1,1,3,3,2,6,6,1,0,2,0,0,1,0,1,0,1,0,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,3,0,2,0,3,0]},{"district":"Thăng Bình","ward":"Xã Thăng Phú","pop":12618,"sxh_w":14,"sxh_cum":89,"sxh_4w":46,"sxh_rate":705.34,"tcm_w":0,"tcm_cum":24,"tcm_rate":190.2,"odn_w":0,"odn_cum":7,"total_cum":113,"w_sxh":[0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0,1,2,4,1,1,2,2,1,1,2,4,18,7,11,14,14,0],"w_tcm":[0,1,0,0,0,0,0,0,1,0,0,0,0,1,0,1,0,0,0,3,2,1,0,2,0,0,1,2,0,0,0,2,1,1,1,1,0,1,1,0,0,0,0,1,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,1,1,1,2,0,0]},{"district":"Thăng Bình","ward":"Xã Đồng Dương","pop":19248,"sxh_w":7,"sxh_cum":121,"sxh_4w":23,"sxh_rate":628.64,"tcm_w":0,"tcm_cum":30,"tcm_rate":155.86,"odn_w":0,"odn_cum":3,"total_cum":151,"w_sxh":[1,0,0,2,3,0,1,0,6,0,0,1,3,1,0,2,1,0,3,1,1,0,0,5,3,0,3,0,4,5,7,7,5,7,5,7,5,0,1,2,1,2,0,2,1,3,3,10,7,0],"w_tcm":[0,0,0,1,0,0,2,0,0,0,1,1,1,0,0,2,1,0,0,2,2,1,0,2,1,0,3,2,0,0,1,1,1,1,0,0,0,0,0,1,0,1,1,0,1,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0]},{"district":"Quế Sơn","ward":"Xã Quế Sơn Trung","pop":26246,"sxh_w":6,"sxh_cum":57,"sxh_4w":33,"sxh_rate":217.18,"tcm_w":0,"tcm_cum":21,"tcm_rate":80.01,"odn_w":3,"odn_cum":6,"total_cum":78,"w_sxh":[0,0,1,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,2,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,3,1,1,0,5,7,8,10,9,6,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,2,1,2,2,0,2,1,1,0,0,0,0,0,0,1,0,0,0,0,1,2,3,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,2,0,3,0]},{"district":"Quế Sơn","ward":"Xã Quế Sơn","pop":26389,"sxh_w":8,"sxh_cum":51,"sxh_4w":15,"sxh_rate":193.26,"tcm_w":0,"tcm_cum":19,"tcm_rate":72.0,"odn_w":0,"odn_cum":3,"total_cum":70,"w_sxh":[0,0,0,0,0,0,0,0,1,0,0,0,1,1,0,2,0,0,0,0,0,0,0,0,0,2,0,1,0,0,0,3,0,4,0,2,1,1,0,4,1,4,4,2,2,1,4,2,8,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,1,0,1,0,0,0,0,0,2,0,1,1,2,0,0,0,1,0,1,1,1,0,4,1,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,0,0,0,0,0,0,0,1,0,0,0,0]},{"district":"Quế Sơn","ward":"Xã Xuân Phú","pop":30912,"sxh_w":56,"sxh_cum":396,"sxh_4w":203,"sxh_rate":1281.06,"tcm_w":1,"tcm_cum":26,"tcm_rate":84.11,"odn_w":0,"odn_cum":17,"total_cum":422,"w_sxh":[0,0,0,1,0,1,0,0,0,0,0,1,0,0,0,0,1,0,0,1,2,0,0,2,0,5,0,1,2,2,2,0,2,1,4,0,11,9,14,13,11,19,25,34,29,36,62,49,56,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,1,0,0,0,0,2,0,0,0,2,6,2,0,0,0,0,0,0,1,1,0,0,2,0,1,0,0,2,0,0,1,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,0,0,0,0,1,1,2,0,0,2,1,0,2,1,3,2,0,0]},{"district":"Nông Sơn","ward":"Xã Nông Sơn","pop":17069,"sxh_w":16,"sxh_cum":45,"sxh_4w":33,"sxh_rate":263.64,"tcm_w":0,"tcm_cum":16,"tcm_rate":93.74,"odn_w":1,"odn_cum":3,"total_cum":61,"w_sxh":[0,0,0,1,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,3,0,0,4,2,6,9,16,0],"w_tcm":[0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,1,0,0,5,1,0,0,1,0,0,4,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0]},{"district":"Nông Sơn","ward":"Xã Quế Phước","pop":10332,"sxh_w":1,"sxh_cum":5,"sxh_4w":2,"sxh_rate":48.39,"tcm_w":2,"tcm_cum":25,"tcm_rate":241.97,"odn_w":0,"odn_cum":0,"total_cum":30,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,1,0,1,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,8,2,0,0,0,0,0,0,3,0,0,0,0,0,0,0,1,0,0,0,1,0,0,0,0,0,0,0,0,4,0,2,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Duy Xuyên","ward":"Xã Duy Nghĩa","pop":26533,"sxh_w":17,"sxh_cum":130,"sxh_4w":42,"sxh_rate":489.96,"tcm_w":0,"tcm_cum":33,"tcm_rate":124.37,"odn_w":1,"odn_cum":10,"total_cum":163,"w_sxh":[0,0,1,0,0,0,0,0,0,2,0,1,0,0,0,0,3,0,0,0,1,0,0,0,0,0,0,1,0,4,0,0,0,0,0,0,2,3,3,4,8,22,0,9,24,4,21,0,17,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,3,2,0,0,2,0,2,0,0,0,0,0,0,2,4,2,2,0,0,2,1,0,1,2,2,1,1,0,3,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,1,1,2,0,0,1,0,1,1,1,0]},{"district":"Duy Xuyên","ward":"Xã Nam Phước","pop":48325,"sxh_w":17,"sxh_cum":143,"sxh_4w":53,"sxh_rate":295.91,"tcm_w":0,"tcm_cum":47,"tcm_rate":97.26,"odn_w":0,"odn_cum":9,"total_cum":190,"w_sxh":[0,1,0,1,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,5,3,5,5,7,8,8,7,9,8,5,14,17,11,8,17,0],"w_tcm":[0,2,0,0,0,0,0,0,0,1,2,0,2,0,3,1,2,2,1,2,1,2,0,2,5,0,0,3,0,2,1,0,0,2,0,0,2,0,3,0,0,1,3,0,0,0,1,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,2,1,0,0,1,0,2,0,1,0,0,0]},{"district":"Duy Xuyên","ward":"Xã Duy Xuyên","pop":26630,"sxh_w":0,"sxh_cum":316,"sxh_4w":116,"sxh_rate":1186.63,"tcm_w":0,"tcm_cum":14,"tcm_rate":52.57,"odn_w":0,"odn_cum":18,"total_cum":330,"w_sxh":[0,0,0,0,0,0,0,0,0,1,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,6,6,7,14,11,12,7,22,24,27,20,40,37,22,57,0,0],"w_tcm":[0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,0,0,0,1,0,0,0,0,0,0,0,0,1,0,0,1,1,0,0,1,2,0,1,0,0,0,1,0,0,0,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,1,0,0,1,5,2,3,3,1,0,0,0,0]},{"district":"Duy Xuyên","ward":"Xã Thu Bồn","pop":29780,"sxh_w":23,"sxh_cum":195,"sxh_4w":86,"sxh_rate":654.8,"tcm_w":1,"tcm_cum":35,"tcm_rate":117.53,"odn_w":2,"odn_cum":4,"total_cum":230,"w_sxh":[0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,2,3,2,0,2,2,7,0,2,7,0,8,7,1,0,2,3,1,3,0,5,6,4,3,5,1,6,9,7,10,22,20,21,23,0],"w_tcm":[0,1,0,0,0,0,0,0,0,1,0,0,1,1,1,1,2,1,0,2,0,1,0,1,1,0,3,3,0,0,1,1,3,0,0,2,2,0,0,0,0,2,0,0,0,0,0,3,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,2,0]},{"district":"Điện Bàn","ward":"Phường Điện Bàn","pop":36875,"sxh_w":43,"sxh_cum":317,"sxh_4w":165,"sxh_rate":859.66,"tcm_w":2,"tcm_cum":81,"tcm_rate":219.66,"odn_w":1,"odn_cum":13,"total_cum":398,"w_sxh":[0,1,4,0,1,1,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,1,1,0,2,5,2,7,1,9,7,5,13,12,22,5,25,26,49,40,33,43,0],"w_tcm":[2,0,1,0,0,0,0,0,0,0,1,0,1,1,6,6,2,1,4,8,12,1,0,0,3,2,1,4,4,2,2,0,2,3,0,1,0,2,0,0,1,0,1,1,1,0,1,2,2,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0,2,1,1,0,2,1,1,1,1,1,1]},{"district":"Điện Bàn","ward":"Phường Điện Bàn Đông","pop":74167,"sxh_w":0,"sxh_cum":681,"sxh_4w":364,"sxh_rate":918.2,"tcm_w":0,"tcm_cum":180,"tcm_rate":242.7,"odn_w":0,"odn_cum":22,"total_cum":861,"w_sxh":[2,1,2,1,1,0,0,0,0,1,0,0,1,2,0,0,3,1,0,0,1,0,1,0,1,2,5,1,3,1,1,4,4,0,0,10,26,17,10,29,19,23,35,37,72,89,149,126,0,0],"w_tcm":[2,1,1,0,5,0,0,0,0,4,3,7,5,8,11,6,13,8,15,8,16,0,5,0,2,8,4,6,4,6,7,1,4,0,0,0,5,2,1,0,0,0,6,0,4,2,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,1,0,0,0,2,3,0,0,3,0,1,5,3,0,2,0,0,0,0]},{"district":"Điện Bàn","ward":"Phường An Thắng","pop":31290,"sxh_w":48,"sxh_cum":257,"sxh_4w":149,"sxh_rate":821.35,"tcm_w":1,"tcm_cum":68,"tcm_rate":217.32,"odn_w":0,"odn_cum":4,"total_cum":325,"w_sxh":[0,0,1,1,1,1,1,0,2,0,0,0,0,0,0,1,0,0,1,0,0,1,0,1,0,0,0,1,0,1,3,2,5,3,2,1,5,5,3,3,3,5,12,20,23,37,30,34,48,0],"w_tcm":[0,1,0,0,0,0,1,0,0,0,0,0,2,2,3,5,3,4,1,3,5,1,4,3,1,0,4,3,3,3,1,1,1,0,2,0,1,0,1,1,0,1,2,2,2,0,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,1,0,0,1,0,0,0,0]},{"district":"Điện Bàn","ward":"Phường Điện Bàn Bắc","pop":29285,"sxh_w":65,"sxh_cum":593,"sxh_4w":270,"sxh_rate":2024.93,"tcm_w":1,"tcm_cum":84,"tcm_rate":286.84,"odn_w":2,"odn_cum":27,"total_cum":677,"w_sxh":[2,0,2,2,0,2,0,0,0,0,1,0,0,0,1,0,1,0,2,2,1,0,0,7,3,1,0,2,1,1,5,5,7,6,8,13,27,16,16,36,21,31,24,37,40,65,54,86,65,45],"w_tcm":[1,1,0,3,0,1,1,0,0,0,0,3,3,3,7,6,5,2,2,6,3,0,9,2,3,0,0,3,2,2,2,1,1,1,2,0,0,0,0,1,0,0,3,2,0,1,1,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,3,0,5,2,0,2,2,2,3,1,3,1,2,0]},{"district":"Điện Bàn","ward":"Xã Điện Bàn Tây","pop":44473,"sxh_w":31,"sxh_cum":315,"sxh_4w":126,"sxh_rate":708.29,"tcm_w":0,"tcm_cum":60,"tcm_rate":134.91,"odn_w":1,"odn_cum":8,"total_cum":375,"w_sxh":[0,2,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,1,0,0,1,2,12,2,4,7,1,5,12,5,12,13,6,9,7,17,22,21,25,38,35,22,31,0],"w_tcm":[0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,2,4,1,2,0,1,5,2,4,1,0,1,2,6,1,3,3,3,1,1,0,0,2,0,2,0,1,2,1,1,5,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,1,0,1,0,0,0,0,2,0,1,0,0,0,1,0]},{"district":"Điện Bàn","ward":"Xã Gò Nổi","pop":24902,"sxh_w":14,"sxh_cum":72,"sxh_4w":46,"sxh_rate":289.13,"tcm_w":0,"tcm_cum":32,"tcm_rate":128.5,"odn_w":0,"odn_cum":0,"total_cum":104,"w_sxh":[0,3,0,2,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,0,1,0,1,2,0,2,2,5,2,4,14,14,14,18],"w_tcm":[0,0,0,0,1,0,2,0,1,0,0,0,1,0,1,0,0,1,0,0,0,0,5,4,0,0,0,0,0,0,6,2,1,1,1,0,1,1,1,1,0,0,0,0,0,1,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Hội An","ward":"Phường Hội An","pop":31364,"sxh_w":35,"sxh_cum":233,"sxh_4w":140,"sxh_rate":742.89,"tcm_w":2,"tcm_cum":45,"tcm_rate":143.48,"odn_w":0,"odn_cum":14,"total_cum":278,"w_sxh":[0,0,2,0,0,1,2,0,0,0,0,2,2,0,0,0,1,1,0,1,0,0,0,0,0,0,0,0,0,1,1,1,0,1,0,3,3,4,4,4,7,5,11,19,17,26,44,35,35,0],"w_tcm":[1,0,1,0,0,0,0,0,0,0,1,2,1,1,2,3,1,0,0,2,1,1,2,1,0,0,2,0,1,2,1,2,2,3,3,0,0,2,2,0,1,0,1,0,1,0,0,0,2,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,1,2,3,1,2,2,1,0,0]},{"district":"Hội An","ward":"Phường Hội An Đông","pop":29160,"sxh_w":16,"sxh_cum":162,"sxh_4w":102,"sxh_rate":555.56,"tcm_w":0,"tcm_cum":59,"tcm_rate":202.33,"odn_w":0,"odn_cum":6,"total_cum":221,"w_sxh":[0,0,2,1,2,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,2,0,0,0,0,1,0,0,0,0,0,0,0,1,1,6,8,7,10,16,25,37,24,16,0],"w_tcm":[0,0,0,1,1,0,0,0,1,0,4,1,0,3,2,8,1,1,2,0,1,1,2,2,0,3,1,1,1,0,5,3,2,1,1,0,0,0,0,2,2,0,1,1,3,0,1,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,2,2,0,0,0]},{"district":"Hội An","ward":"Phường Hội An Tây","pop":40955,"sxh_w":43,"sxh_cum":451,"sxh_4w":249,"sxh_rate":1101.21,"tcm_w":1,"tcm_cum":79,"tcm_rate":192.89,"odn_w":1,"odn_cum":12,"total_cum":530,"w_sxh":[0,4,4,1,1,2,0,0,2,0,0,2,0,1,0,0,1,0,0,0,1,1,1,1,2,0,1,1,1,4,4,3,0,1,3,0,2,3,7,12,13,24,27,31,41,74,42,90,43,0],"w_tcm":[0,1,0,0,0,0,2,0,1,0,1,0,4,9,5,4,6,4,2,2,4,2,2,0,5,0,2,4,4,1,0,1,2,0,1,0,2,2,2,0,1,1,0,1,0,0,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,0,2,1,1,0,0,0,4,1,0,1,0]},{"district":"Hội An","ward":"Xã Tân Hiệp","pop":1976,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":3,"tcm_rate":151.82,"odn_w":0,"odn_cum":0,"total_cum":3,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đại Lộc","ward":"Xã Đại Lộc","pop":53650,"sxh_w":40,"sxh_cum":261,"sxh_4w":145,"sxh_rate":486.49,"tcm_w":1,"tcm_cum":44,"tcm_rate":82.01,"odn_w":2,"odn_cum":19,"total_cum":305,"w_sxh":[3,0,0,0,0,1,0,0,0,0,0,0,0,2,0,0,0,0,0,1,1,0,0,0,0,0,1,1,2,0,0,0,1,5,10,2,11,4,3,3,9,8,15,15,18,38,29,38,40,0],"w_tcm":[0,0,0,0,1,0,0,0,1,2,0,0,1,1,0,2,4,2,2,0,0,0,2,0,2,3,3,1,3,3,0,2,0,0,1,0,0,1,0,0,0,3,0,0,0,2,0,1,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,2,0,0,0,0,0,1,2,1,2,3,0,1,3,2,0]},{"district":"Đại Lộc","ward":"Xã Hà Nha","pop":30615,"sxh_w":16,"sxh_cum":89,"sxh_4w":46,"sxh_rate":290.71,"tcm_w":0,"tcm_cum":11,"tcm_rate":35.93,"odn_w":0,"odn_cum":1,"total_cum":100,"w_sxh":[1,0,1,0,0,1,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,1,0,1,3,3,5,3,1,3,1,1,4,9,9,5,16,16,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,0,0,0,1,0,0,3,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,0,1,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đại Lộc","ward":"Xã Thượng Đức","pop":17518,"sxh_w":1,"sxh_cum":26,"sxh_4w":14,"sxh_rate":148.42,"tcm_w":0,"tcm_cum":12,"tcm_rate":68.5,"odn_w":0,"odn_cum":3,"total_cum":38,"w_sxh":[0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,3,0,3,0,3,5,5,3,1,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,2,0,0,0,1,0,2,0,0,1,0,0,0,0,0,0,0,2,0,0,0,0,0,0,0,0,1,0,0,0,0,2,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,0,1,0,0,0]},{"district":"Đại Lộc","ward":"Xã Vu Gia","pop":22033,"sxh_w":5,"sxh_cum":51,"sxh_4w":24,"sxh_rate":231.47,"tcm_w":1,"tcm_cum":18,"tcm_rate":81.7,"odn_w":0,"odn_cum":3,"total_cum":69,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,2,0,0,0,0,1,0,0,0,1,2,3,1,3,3,1,1,3,5,3,13,3,5,0],"w_tcm":[0,0,0,0,0,1,0,0,2,0,0,0,2,3,1,0,0,0,1,1,0,0,0,0,1,1,0,0,0,0,0,1,0,2,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,2,0,0,0,0,0,0]},{"district":"Đại Lộc","ward":"Xã Phú Thuận","pop":22309,"sxh_w":13,"sxh_cum":71,"sxh_4w":37,"sxh_rate":318.26,"tcm_w":0,"tcm_cum":17,"tcm_rate":76.2,"odn_w":0,"odn_cum":2,"total_cum":88,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,3,1,3,2,3,3,1,2,0,1,2,2,3,6,7,10,7,13,4],"w_tcm":[0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,0,1,0,1,0,1,0,2,0,0,2,0,0,1,1,0,1,0,0,0,0,0,0,0,0,0,0,3,1,0,0,0,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0]},{"district":"Nam Giang","ward":"Xã Thạnh Mỹ","pop":8309,"sxh_w":3,"sxh_cum":55,"sxh_4w":8,"sxh_rate":661.93,"tcm_w":0,"tcm_cum":1,"tcm_rate":12.04,"odn_w":0,"odn_cum":6,"total_cum":56,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,3,0,2,2,0,1,3,7,5,5,6,2,3,1,2,2,3,2,1,2,3,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,1,2,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Giang","ward":"Xã Bến Giằng","pop":7716,"sxh_w":10,"sxh_cum":41,"sxh_4w":17,"sxh_rate":531.36,"tcm_w":0,"tcm_cum":2,"tcm_rate":25.92,"odn_w":0,"odn_cum":3,"total_cum":43,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,7,1,2,0,0,0,0,0,2,1,3,2,0,0,4,2,0,0,0,7,10,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Giang","ward":"Xã Nam Giang","pop":4816,"sxh_w":0,"sxh_cum":1,"sxh_4w":0,"sxh_rate":20.76,"tcm_w":0,"tcm_cum":2,"tcm_rate":41.53,"odn_w":0,"odn_cum":0,"total_cum":3,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Giang","ward":"Xã Đắc Pring","pop":2665,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":1,"tcm_rate":37.52,"odn_w":0,"odn_cum":0,"total_cum":1,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Giang","ward":"Xã La Dêê","pop":2343,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":7,"tcm_rate":298.76,"odn_w":0,"odn_cum":0,"total_cum":7,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,1,3,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Nam Giang","ward":"Xã La Êê","pop":2095,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":1,"tcm_rate":47.73,"odn_w":0,"odn_cum":0,"total_cum":1,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đông Giang","ward":"Xã Sông Vàng","pop":5812,"sxh_w":0,"sxh_cum":4,"sxh_4w":4,"sxh_rate":68.82,"tcm_w":0,"tcm_cum":6,"tcm_rate":103.23,"odn_w":0,"odn_cum":0,"total_cum":10,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,2,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,0,2,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đông Giang","ward":"Xã Sông Kôn","pop":7425,"sxh_w":0,"sxh_cum":1,"sxh_4w":1,"sxh_rate":13.47,"tcm_w":0,"tcm_cum":4,"tcm_rate":53.87,"odn_w":0,"odn_cum":1,"total_cum":5,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đông Giang","ward":"Xã Đông Giang","pop":9008,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":1,"tcm_rate":11.1,"odn_w":0,"odn_cum":0,"total_cum":1,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Đông Giang","ward":"Xã Bến Hiên","pop":4151,"sxh_w":1,"sxh_cum":2,"sxh_4w":2,"sxh_rate":48.18,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":2,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Tây Giang","ward":"Xã Avương","pop":4986,"sxh_w":0,"sxh_cum":1,"sxh_4w":0,"sxh_rate":20.06,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":1,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Tây Giang","ward":"Xã Tây Giang","pop":9029,"sxh_w":0,"sxh_cum":6,"sxh_4w":0,"sxh_rate":66.45,"tcm_w":0,"tcm_cum":2,"tcm_rate":22.15,"odn_w":0,"odn_cum":0,"total_cum":8,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,2,1,1,1,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Tây Giang","ward":"Xã Hùng Sơn","pop":8124,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":0,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Hiệp Đức","ward":"Xã Hiệp Đức","pop":12751,"sxh_w":3,"sxh_cum":46,"sxh_4w":14,"sxh_rate":360.76,"tcm_w":0,"tcm_cum":6,"tcm_rate":47.06,"odn_w":0,"odn_cum":2,"total_cum":52,"w_sxh":[3,0,0,0,2,0,0,1,0,1,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,4,1,1,0,0,1,0,0,3,1,0,0,0,5,0,2,6,3,5,3,3,0],"w_tcm":[0,1,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0]},{"district":"Hiệp Đức","ward":"Xã Việt An","pop":19660,"sxh_w":0,"sxh_cum":21,"sxh_4w":7,"sxh_rate":106.82,"tcm_w":0,"tcm_cum":9,"tcm_rate":45.78,"odn_w":0,"odn_cum":0,"total_cum":30,"w_sxh":[1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,1,0,0,1,1,4,1,0,1,0,1,0,0,1,2,3,2,0,1],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0,0,1,0,0,0,1,1,0,0,0,0,0,0,1,3,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Hiệp Đức","ward":"Xã Phước Trà","pop":5933,"sxh_w":0,"sxh_cum":3,"sxh_4w":1,"sxh_rate":50.56,"tcm_w":0,"tcm_cum":1,"tcm_rate":16.85,"odn_w":0,"odn_cum":0,"total_cum":4,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,1,1,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Phước Sơn","ward":"Xã Khâm Đức","pop":9376,"sxh_w":4,"sxh_cum":187,"sxh_4w":19,"sxh_rate":1994.45,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":5,"total_cum":187,"w_sxh":[1,3,2,0,0,0,0,0,0,1,0,0,0,1,3,2,2,2,3,1,2,3,2,0,3,3,0,4,11,7,6,3,5,8,10,6,13,5,3,10,11,4,3,7,18,5,5,5,4,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,1,0,0,0,0,0,0,0,2,0,0,1,0,0]},{"district":"Phước Sơn","ward":"Xã Phước Năng","pop":6511,"sxh_w":0,"sxh_cum":8,"sxh_4w":2,"sxh_rate":122.87,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":8,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,2,0,1,2,0,0,0,0,0,1,0,0,0,0,2,0,0,0,1],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Phước Sơn","ward":"Xã Phước Chánh","pop":3916,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":0,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Phước Sơn","ward":"Xã Phước Thành","pop":4047,"sxh_w":0,"sxh_cum":0,"sxh_4w":0,"sxh_rate":0.0,"tcm_w":0,"tcm_cum":0,"tcm_rate":0.0,"odn_w":0,"odn_cum":0,"total_cum":0,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]},{"district":"Phước Sơn","ward":"Xã Phước Hiệp","pop":4105,"sxh_w":0,"sxh_cum":2,"sxh_4w":0,"sxh_rate":48.72,"tcm_w":0,"tcm_cum":5,"tcm_rate":121.8,"odn_w":0,"odn_cum":0,"total_cum":7,"w_sxh":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0],"w_tcm":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,1,1,0,0,0,0,0,0,0,1,0,0,0,1,1,0,0,0,0,0],"w_odn":[0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0,0]}]};
  } catch (e) {
    console.warn("Không thể nạp macro fallback:", e);
  }
}
const cdcMacroService = {
  sheetId: "1lCHJzAgXeHj13K8avXetNlLKCmyCo_OHLNcPPh_bFRg",
  isSyncing: false,
  lastSyncTime: null,

  getData() {
    return window.CDC_2026_MACRO_DATA || null;
  },

  async fetchGvizSheet(queryParam) {
    const url = `https://docs.google.com/spreadsheets/d/${this.sheetId}/gviz/tq?tqx=out:json&${queryParam}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP Status: " + res.status);
    const text = await res.text();
    return JSON.parse(text.replace(/^[^{]*\(/, "").replace(/\);?\s*$/, ""));
  },

  async syncLive(isManual = false) {
    if (this.isSyncing) return;
    this.isSyncing = true;
    const btnText = document.getElementById("cdc-btn-sync-text");
    const syncIcon = document.getElementById("cdc-sync-icon");
    const statusLabel = document.getElementById("cdc-sync-status-label");

    if (btnText) btnText.innerText = "Đang cập nhật...";
    if (syncIcon) syncIcon.classList.add("fa-spin");
    if (statusLabel) statusLabel.innerText = "Đang kết nối cơ sở dữ liệu báo cáo CDC Đà Nẵng...";

    try {
      const [tblRes, sxhRes, odnNumRes, tcmRes, graphRes] = await Promise.allSettled([
        this.fetchGvizSheet("sheet=Table%202026"),
        this.fetchGvizSheet("sheet=Ca%20SXH"),
        this.fetchGvizSheet("sheet=S%E1%BB%91%20ODN%20SXH"),
        this.fetchGvizSheet("sheet=Ca%20TCM"),
        this.fetchGvizSheet("sheet=graph")
      ]);

      let updatedAny = false;
      if (tblRes.status === "fulfilled" && tblRes.value?.table?.rows?.length > 5) {
        this.parseAndUpdateTable2026(tblRes.value.table.rows);
        updatedAny = true;
      }
      if (sxhRes.status === "fulfilled" && sxhRes.value?.table?.rows?.length > 20) {
        this.parseWardMatrixSheet(sxhRes.value.table.rows, "w_sxh");
        updatedAny = true;
      }
      if (odnNumRes.status === "fulfilled" && odnNumRes.value?.table?.rows?.length > 20) {
        this.parseWardMatrixSheet(odnNumRes.value.table.rows, "w_odn");
        updatedAny = true;
      }
      if (tcmRes.status === "fulfilled" && tcmRes.value?.table?.rows?.length > 20) {
        this.parseWardMatrixSheet(tcmRes.value.table.rows, "w_tcm");
        updatedAny = true;
      }
      if (graphRes.status === "fulfilled" && graphRes.value?.table?.rows?.length > 10) {
        this.parseAndUpdateGraphSheet(graphRes.value.table.rows);
        updatedAny = true;
      }

      // Đồng bộ song song sheet ODN SXH & 3 nguồn báo cáo mở rộng (9 bệnh, SXHD nặng, Xét nghiệm)
      syncOdnFromGoogleSheet(false).catch(() => {});
      const reportsUpdated = await syncReportsFromGoogleSheets().catch(() => false);
      if (reportsUpdated) updatedAny = true;

      if (updatedAny) {
        const prevSnap = this.lastPollSnapshot || this.getRealtimeSnapshot();
        this.recalculateMacroFromWards();
        const macro = window.CDC_2026_MACRO_DATA;
        const repWk = macro?.currentReportWeek || 50;
        const ongoingWk = (typeof detectOngoingDataWeek === "function") ? detectOngoingDataWeek(macro) : repWk;
        if (macro) macro.ongoingWeek = ongoingWk;
        if (typeof initPriorityWeekSelector === "function") initPriorityWeekSelector();
        if (typeof initInfectiousWeekSelector === "function") initInfectiousWeekSelector();
        const currSnap = this.getRealtimeSnapshot();
        this.lastPollSnapshot = currSnap;
        this.lastPollDelta = this.computeDelta(prevSnap, currSnap);
        this.lastSyncTime = new Date();
        const timeStr = this.lastSyncTime.toLocaleTimeString("vi-VN", { hour: "2-digit", minute: "2-digit" });
        const kpis = macro?.kpis;
        const wkNum = repWk;
        if (statusLabel) {
          const baseTxt = `Kỳ BC: Tuần ${wkNum} (${(kpis?.totalCases2026 || 26122).toLocaleString("vi-VN")} ca • ${(kpis?.sxh?.odnTotal || 1100).toLocaleString("vi-VN")} ODN SXH)`;
          const ongoingTxt = ongoingWk > wkNum
            ? ` • Tuần mới T${ongoingWk} đang cập nhật${currSnap.ongoingWeek === ongoingWk && currSnap.ongoingTotal > 0 ? ` (${currSnap.ongoingTotal.toLocaleString("vi-VN")} ca)` : ""}`
            : "";
          statusLabel.innerText = `${baseTxt}${ongoingTxt} • Lúc ${timeStr}`;
        }
        if (isManual && typeof showNotification === "function") {
          const notifMsg = ongoingWk > wkNum
            ? `Đã đồng bộ Kỳ BC Tuần ${wkNum} & dữ liệu mới Tuần ${ongoingWk} (đang cập nhật)!`
            : `Đã cập nhật thành công số liệu dịch tễ Tuần ${wkNum} & Ổ dịch nhỏ SXH mới nhất!`;
          showNotification(notifMsg, "success");
        }
        updateGuestDashboard();
        window.dispatchEvent(new CustomEvent("cdc:data-updated", {
          detail: { source: "macro", snapshot: currSnap, delta: this.lastPollDelta, timestamp: this.lastSyncTime }
        }));
      }
    } catch (err) {
      console.warn("Lỗi cập nhật dữ liệu trực tuyến CDC:", err);
      const fallbackWk = window.CDC_2026_MACRO_DATA?.currentReportWeek || 50;
      if (statusLabel) {
        statusLabel.innerText = `Dữ liệu CDC 2026 (Tuần ${fallbackWk}) • Sẵn sàng chế độ lưu trữ`;
      }
      if (isManual && typeof showNotification === "function") {
        showNotification(`Đang sử dụng số liệu chuẩn lưu trữ từ báo cáo Tuần ${fallbackWk} gần nhất.`, "info");
      }
    } finally {
      this.isSyncing = false;
      if (btnText) btnText.innerText = "Cập nhật dữ liệu mới nhất";
      if (syncIcon) syncIcon.classList.remove("fa-spin");
    }
  },

  parseWardMatrixSheet(rows, targetField) {
    const macro = window.CDC_2026_MACRO_DATA;
    if (!macro || !Array.isArray(macro.wards)) return;
    const wardLookup = {};
    macro.wards.forEach(w => { wardLookup[w.ward.toLowerCase()] = w; });

    // Tìm chỉ số cột T1..T50 theo dòng tiêu đề nếu có, mặc định T1 ở cột index 2 (cột C)
    let colIndices = null;
    for (let idx = 0; idx < Math.min(6, rows.length); idx++) {
      const cells = rows[idx].c || [];
      const labels = cells.map(cell => cell && cell.v ? String(cell.v).trim().toUpperCase() : "");
      if (labels.some(l => l === "T1") && labels.some(l => l === "T10")) {
        colIndices = {};
        for (let w = 1; w <= 52; w++) {
          const found = labels.indexOf("T" + w);
          if (found !== -1) colIndices[w - 1] = found;
        }
        break;
      }
    }

    const seen = new Set();
    for (let rIdx = 0; rIdx < rows.length; rIdx++) {
      const r = rows[rIdx];
      if (!r.c) continue;
      const col0 = r.c[0] && r.c[0].v ? String(r.c[0].v).trim().toLowerCase() : "";
      if (col0 === "tổng số" || col0 === "tổng" || col0 === "ttyt khu vực") {
        // Dừng ngay khi gặp dòng Tổng số kết thúc bảng tuần (tránh đọc nhầm bảng phụ bên dưới)
        if (seen.size > 20) break;
        continue;
      }
      if (!r.c[1] || !r.c[1].v) continue;
      const wName = String(r.c[1].v).replace(/\s+/g, " ").trim().toLowerCase();
      if (seen.has(wName)) continue;
      const targetWard = wardLookup[wName];
      if (!targetWard) continue;
      seen.add(wName);

      const maxWeeks = colIndices ? Math.max(52, ...Object.keys(colIndices).map(k => parseInt(k, 10) + 1)) : 52;
      const arr = Array(maxWeeks).fill(0);
      for (let i = 0; i < maxWeeks; i++) {
        const cPos = colIndices ? colIndices[i] : (i + 2);
        if (cPos === undefined) continue;
        const cell = r.c[cPos];
        const v = (cell && typeof cell.v === "number") ? Math.round(cell.v) : 0;
        arr[i] = v;
      }
      targetWard[targetField] = arr;
    }
  },

  recalculateMacroFromWards() {
    const macro = window.CDC_2026_MACRO_DATA;
    if (!macro || !Array.isArray(macro.wards)) return;
    const wk = macro.currentReportWeek || 50;
    macro.wards.forEach(w => {
      const ws = w.w_sxh || [];
      const wt = w.w_tcm || [];
      const wo = w.w_odn || [];
      w.sxh_w = ws[wk - 1] || 0;
      w.sxh_cum = ws.slice(0, wk).reduce((a, b) => a + (b || 0), 0);
      w.sxh_4w = ws.slice(Math.max(0, wk - 4), wk).reduce((a, b) => a + (b || 0), 0);
      w.sxh_rate = w.pop > 0 ? Number(((w.sxh_cum / w.pop) * 100000).toFixed(2)) : 0;
      w.tcm_w = wt[wk - 1] || 0;
      w.tcm_cum = wt.slice(0, wk).reduce((a, b) => a + (b || 0), 0);
      w.tcm_rate = w.pop > 0 ? Number(((w.tcm_cum / w.pop) * 100000).toFixed(2)) : 0;
      w.odn_w = wo[wk - 1] || 0;
      w.odn_cum = wo.slice(0, wk).reduce((a, b) => a + (b || 0), 0);
      w.total_cum = w.sxh_cum + w.tcm_cum;
    });

    // Cập nhật Top 10 Điểm nóng theo tuần hiện tại
    macro.hotspots = macro.hotspots || {};
    macro.hotspots.sxhTopCases = macro.wards.slice()
      .sort((a, b) => (b.sxh_w || 0) - (a.sxh_w || 0) || (b.sxh_cum || 0) - (a.sxh_cum || 0))
      .slice(0, 10)
      .map(w => ({ ward: w.ward, cases: w.sxh_w || 0, rate: Math.round((w.sxh_rate || 0) * 10) / 10, district: w.district, cum: w.sxh_cum || 0 }));
    macro.hotspots.sxhTopRates = macro.wards.slice()
      .sort((a, b) => (b.sxh_rate || 0) - (a.sxh_rate || 0))
      .slice(0, 10)
      .map(w => ({ ward: w.ward, rate: Math.round((w.sxh_rate || 0) * 10) / 10, cases: w.sxh_cum || 0, district: w.district, pop: w.pop || 0 }));
  },

  parseAndUpdateTable2026(rows) {
    if (!window.CDC_2026_MACRO_DATA) return;
    const macro = window.CDC_2026_MACRO_DATA;
    const kpis = macro.kpis || {};

    // Phát hiện tự động Tuần báo cáo mới nhất từ hàng đầu tiên của Table 2026 (VD: "T50" -> 50)
    const r0 = rows[0]?.c || [];
    for (const colIdx of [3, 7]) {
      const rawWk = r0[colIdx] ? String(r0[colIdx].f ?? r0[colIdx].v ?? "").trim() : "";
      const mWk = rawWk.match(/^T?(\d{1,2})$/i);
      if (mWk) {
        const wkNum = parseInt(mWk[1], 10);
        if (wkNum >= 1 && wkNum <= 53) {
          const prevWk = macro.currentReportWeek || 49;
          macro.currentReportWeek = wkNum;
          kpis.updatedWeek = `Tuần ${wkNum}`;
          if (!state.priorityWeek || state.priorityWeek === prevWk || state.priorityWeek === 49) {
            state.priorityWeek = wkNum;
          }
          if (!state.infectiousWeek || state.infectiousWeek === prevWk || state.infectiousWeek === 49) {
            state.infectiousWeek = wkNum;
          }
          if (typeof initPriorityWeekSelector === "function") {
            initPriorityWeekSelector();
          }
          if (typeof initInfectiousWeekSelector === "function") {
            initInfectiousWeekSelector();
          }
          break;
        }
      }
    }

    const parseNum = (val) => {
      if (typeof val === "number") return val;
      if (!val) return 0;
      const clean = String(val).replace(/\./g, "").replace(/,/g, ".").trim();
      return parseFloat(clean) || 0;
    };

    // Row 2: Ca SXH, Row 3: ODN SXH, Row 4: Ca TCM, Row 5: ODN TCM
    const rowSxh = rows.find(r => r.c && r.c[1] && String(r.c[1].v).trim() === "Ca SXH");
    const rowOdnSxh = rows.find(r => r.c && r.c[1] && String(r.c[1].v).trim() === "ODN SXH");
    const rowTcm = rows.find(r => r.c && r.c[1] && String(r.c[1].v).trim() === "Ca TCM");
    const rowOdnTcm = rows.find(r => r.c && r.c[1] && String(r.c[1].v).trim() === "ODN TCM");

    if (rowSxh && rowSxh.c) {
      if (rowSxh.c[2]) kpis.sxh.prevWeek = parseNum(rowSxh.c[2].v);
      if (rowSxh.c[3]) kpis.sxh.thisWeek = parseNum(rowSxh.c[3].v);
      if (rowSxh.c[4]) kpis.sxh.weekChange = String(rowSxh.c[4].v).trim();
      if (rowSxh.c[5]) kpis.sxh.total2026 = parseNum(rowSxh.c[5].v);
      if (rowSxh.c[6]) kpis.sxh.samePeriod2025 = parseNum(rowSxh.c[6].v);
      if (rowSxh.c[7]) kpis.sxh.ratio2025 = String(rowSxh.c[7].v).trim();
    }

    if (rowOdnSxh && rowOdnSxh.c) {
      if (rowOdnSxh.c[2]) kpis.sxh.odnPrevWeek = parseNum(rowOdnSxh.c[2].v);
      if (rowOdnSxh.c[3]) kpis.sxh.odnThisWeek = parseNum(rowOdnSxh.c[3].v);
      if (rowOdnSxh.c[4]) kpis.sxh.odnWeekChange = String(rowOdnSxh.c[4].v).trim();
      if (rowOdnSxh.c[5]) kpis.sxh.odnTotal = parseNum(rowOdnSxh.c[5].v);
      if (rowOdnSxh.c[6]) kpis.sxh.odn2025 = parseNum(rowOdnSxh.c[6].v);
      if (rowOdnSxh.c[7]) kpis.sxh.odnRatio2025 = String(rowOdnSxh.c[7].v).trim();
    }

    if (rowTcm && rowTcm.c) {
      if (rowTcm.c[2]) kpis.tcm.prevWeek = parseNum(rowTcm.c[2].v);
      if (rowTcm.c[3]) kpis.tcm.thisWeek = parseNum(rowTcm.c[3].v);
      if (rowTcm.c[4]) kpis.tcm.weekChange = String(rowTcm.c[4].v).trim();
      if (rowTcm.c[5]) kpis.tcm.total2026 = parseNum(rowTcm.c[5].v);
      if (rowTcm.c[6]) kpis.tcm.samePeriod2025 = parseNum(rowTcm.c[6].v);
      if (rowTcm.c[7]) kpis.tcm.ratio2025 = String(rowTcm.c[7].v).trim();
    }

    if (rowOdnTcm && rowOdnTcm.c) {
      if (rowOdnTcm.c[2]) kpis.tcm.odnPrevWeek = parseNum(rowOdnTcm.c[2].v);
      if (rowOdnTcm.c[3]) kpis.tcm.odnThisWeek = parseNum(rowOdnTcm.c[3].v);
      if (rowOdnTcm.c[4]) kpis.tcm.odnWeekChange = String(rowOdnTcm.c[4].v).trim();
      if (rowOdnTcm.c[5]) kpis.tcm.odnTotal = parseNum(rowOdnTcm.c[5].v);
      if (rowOdnTcm.c[6]) kpis.tcm.odn2025 = parseNum(rowOdnTcm.c[6].v);
      if (rowOdnTcm.c[7]) kpis.tcm.odnRatio2025 = String(rowOdnTcm.c[7].v).trim();
    }

    kpis.totalCases2026 = (kpis.sxh.total2026 || 0) + (kpis.tcm.total2026 || 0);
    kpis.totalThisWeek = (kpis.sxh.thisWeek || 0) + (kpis.tcm.thisWeek || 0);
    kpis.totalDeaths = Math.max(kpis.totalDeaths || 0, 2);
    kpis.odnSummary = {
      total: (kpis.sxh.odnTotal || 0) + (kpis.tcm.odnTotal || 0),
      thisWeek: (kpis.sxh.odnThisWeek || 0) + (kpis.tcm.odnThisWeek || 0)
    };
    if (kpis.totalPopulation > 0) {
      kpis.incidenceRatePer100k = Number(((kpis.totalCases2026 / kpis.totalPopulation) * 100000).toFixed(1));
    }
  },

  parseAndUpdateGraphSheet(rows) {
    const macro = window.CDC_2026_MACRO_DATA;
    if (!macro || !Array.isArray(rows)) return;

    const parseNum = (val) => {
      if (typeof val === "number") return Math.round(val);
      if (!val) return 0;
      const clean = String(val).replace(/\./g, "").replace(/,/g, ".").trim();
      return Math.round(parseFloat(clean) || 0);
    };

    const parseNullableNum = (val) => {
      if (typeof val === "number") return Math.round(val);
      if (val === null || val === undefined || String(val).trim() === "") return null;
      const clean = String(val).replace(/\./g, "").replace(/,/g, ".").trim();
      const n = parseFloat(clean);
      return isNaN(n) ? null : Math.round(n);
    };

    let inSxhBlock = false;
    let avg2020_2025 = macro.annualSxhFetp?.avg2020_2025 || 4945;
    const yearsMap = {};
    const weeklySeries = {};

    for (let i = 0; i < rows.length; i++) {
      const c = rows[i].c || [];
      const colW = c[22] ? String(c[22].f ?? c[22].v ?? "").trim() : "";
      if (/^Ca\s*mắc\s*SXH/i.test(colW)) {
        inSxhBlock = true;
        continue;
      }
      if (inSxhBlock && (/Tỉnh cũ/i.test(colW) || /^Ca\s*mắc\s*TCM/i.test(colW))) {
        break;
      }
      const colV = c[21] ? String(c[21].f ?? c[21].v ?? "").trim() : "";
      if (inSxhBlock && /Tỉnh\s*cũ/i.test(colV)) break;
      if (!inSxhBlock || !colW) continue;

      let val = c[75] ? parseNum(c[75].f ?? c[75].v) : 0;
      const wkArr = [];
      let wkSum = 0;
      for (let colIdx = 23; colIdx <= 74; colIdx++) {
        const cell = c[colIdx];
        const v = cell ? parseNullableNum(cell.f ?? cell.v) : null;
        wkArr.push(v);
        if (typeof v === "number") wkSum += v;
      }
      if (!val) val = wkSum;

      if (/TB\s*giai\s*đoạn\s*2020-2025/i.test(colW) && val > 0) {
        avg2020_2025 = val;
      } else {
        const m = colW.match(/Năm\s*(20\d{2})/i);
        if (m && val > 0) {
          const yr = parseInt(m[1], 10);
          yearsMap[yr] = val;
          weeklySeries["y" + yr] = wkArr;
        }
      }
    }

    const yrKeys = Object.keys(yearsMap).map(Number).sort((a, b) => a - b);
    if (yrKeys.length >= 5) {
      macro.annualSxhFetp = {
        sourceNote: "Dịch tễ học SXH (Theo HD chương trình dịch tễ học thực địa VN) FETP",
        avg2020_2025,
        years: yrKeys.map(y => ({ year: y, cases: yearsMap[y] }))
      };
    }

    if (weeklySeries.y2026 && weeklySeries.y2022 && weeklySeries.y2019) {
      const threshold = [];
      for (let i = 0; i < 52; i++) {
        const vals = [2020, 2021, 2023, 2024, 2025].map(y => Number((weeklySeries["y" + y] && weeklySeries["y" + y][i]) || 0));
        const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
        const variance = vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (vals.length - 1);
        threshold.push(Math.round(mean + 2 * Math.sqrt(variance)));
      }
      macro.sxhEpiCurve = {
        ...weeklySeries,
        thresholdMean2SD: threshold
      };
    }
  },

  getRealtimeSnapshot() {
    const macro = window.CDC_2026_MACRO_DATA || {};
    const kpis = macro.kpis || {};
    const wards = Array.isArray(macro.wards) ? macro.wards : [];
    const reportWk = macro.currentReportWeek || 49;

    // Xác định tuần đang diễn tiến mới nhất (vd: Tuần 50 đang cập nhật realtime trên Google Sheet)
    let ongoingWeekNum = reportWk;
    let ongoingSxh = 0;
    let ongoingTcm = 0;
    let ongoingOdn = 0;
    const wardUpdates = [];

    for (let idx = 51; idx >= reportWk; idx--) {
      let sSum = 0;
      let tSum = 0;
      let oSum = 0;
      wards.forEach(w => {
        sSum += (w.w_sxh && w.w_sxh[idx]) ? w.w_sxh[idx] : 0;
        tSum += (w.w_tcm && w.w_tcm[idx]) ? w.w_tcm[idx] : 0;
        oSum += (w.w_odn && w.w_odn[idx]) ? w.w_odn[idx] : 0;
      });
      if (sSum + tSum + oSum > 0) {
        ongoingWeekNum = idx + 1;
        ongoingSxh = sSum;
        ongoingTcm = tSum;
        ongoingOdn = oSum;
        break;
      }
    }

    if (ongoingWeekNum === reportWk) {
      ongoingSxh = kpis.sxh?.thisWeek || 0;
      ongoingTcm = kpis.tcm?.thisWeek || 0;
      ongoingOdn = kpis.sxh?.odnThisWeek || 0;
    }

    wards.forEach(w => {
      const ws = (w.w_sxh && w.w_sxh[ongoingWeekNum - 1]) || 0;
      const wt = (w.w_tcm && w.w_tcm[ongoingWeekNum - 1]) || 0;
      const wo = (w.w_odn && w.w_odn[ongoingWeekNum - 1]) || 0;
      const prevSxh = ongoingWeekNum > 1 && w.w_sxh ? (w.w_sxh[ongoingWeekNum - 2] || 0) : 0;
      if (ws + wt + wo > 0) {
        wardUpdates.push({
          ward: w.ward,
          district: w.district,
          sxh: ws,
          tcm: wt,
          odn: wo,
          total: ws + wt,
          prevSxh,
          deltaSxh: ws - prevSxh
        });
      }
    });
    wardUpdates.sort((a, b) => b.total - a.total || b.odn - a.odn);

    const odnList = window.state?.odnList || window.ODN_SXH_DATA || [];
    const odnPending = odnList.filter(o => o.status === "PENDING").length;
    const odnDone1 = odnList.filter(o => o.status === "DONE_1").length;
    const odnDone2 = odnList.filter(o => o.status === "DONE_2").length;

    return {
      reportWeek: reportWk,
      ongoingWeek: ongoingWeekNum,
      totalCases2026: kpis.totalCases2026 || 0,
      sxhTotal: kpis.sxh?.total2026 || 0,
      sxhThisWeek: kpis.sxh?.thisWeek || 0,
      sxhPrevWeek: kpis.sxh?.prevWeek || 0,
      sxhOdnTotal: kpis.sxh?.odnTotal || 0,
      sxhOdnThisWeek: kpis.sxh?.odnThisWeek || 0,
      tcmTotal: kpis.tcm?.total2026 || 0,
      tcmThisWeek: kpis.tcm?.thisWeek || 0,
      tcmPrevWeek: kpis.tcm?.prevWeek || 0,
      ongoingSxh,
      ongoingTcm,
      ongoingOdn,
      ongoingTotal: ongoingSxh + ongoingTcm,
      odnListCount: odnList.length,
      odnPending,
      odnDone1,
      odnDone2,
      wardUpdates,
      capturedAt: new Date().toISOString()
    };
  },

  computeDelta(prev, curr) {
    if (!prev || !curr) return { hasChange: false, isSpike: false, reasons: [] };
    const dTotal = (curr.totalCases2026 || 0) - (prev.totalCases2026 || 0);
    const dSxhOngoing = (curr.ongoingSxh || 0) - (prev.ongoingSxh || 0);
    const dTcmOngoing = (curr.ongoingTcm || 0) - (prev.ongoingTcm || 0);
    const dOdnList = (curr.odnListCount || 0) - (prev.odnListCount || 0);
    const dOdnTotal = (curr.sxhOdnTotal || 0) - (prev.sxhOdnTotal || 0);

    const reasons = [];
    if (dTotal > 0) reasons.push(`+${dTotal} ca tích lũy 2026`);
    if (dSxhOngoing > 0) reasons.push(`+${dSxhOngoing} ca SXH tuần ${curr.ongoingWeek}`);
    if (dTcmOngoing > 0) reasons.push(`+${dTcmOngoing} ca TCM tuần ${curr.ongoingWeek}`);
    if (dOdnList > 0 || dOdnTotal > 0) reasons.push(`+${Math.max(dOdnList, dOdnTotal)} Ổ dịch nhỏ SXH mới`);

    const hasChange = reasons.length > 0;
    const isSpike = dTotal >= 5 || dSxhOngoing >= 5 || dTcmOngoing >= 3 || dOdnList >= 1 || dOdnTotal >= 1;
    return {
      hasChange,
      isSpike,
      dTotal,
      dSxhOngoing,
      dTcmOngoing,
      dOdn: Math.max(dOdnList, dOdnTotal),
      reasons
    };
  }
};
window.cdcMacroService = cdcMacroService;
window.triggerCdcLiveSync = function(isManual) {
  return cdcMacroService.syncLive(isManual);
};

// ============================================================================
// BIỂU ĐỒ & BÁO CÁO DÀNH CHO GIAO DIỆN KHÁCH (GUEST OVERVIEW DASHBOARD)
// ============================================================================
function initGuestCharts() {
  state.guestTrendMode = state.guestTrendMode || "week";

  // Destroy cleanly if re-initialized so Chart.js never throws "Canvas is already in use"
  ["guest-chart-trend", "guest-chart-disease", "guest-chart-districts"].forEach(cid => {
    const el = document.getElementById(cid);
    const existing = el && typeof Chart !== "undefined" && Chart.getChart ? Chart.getChart(el) : null;
    if (existing) existing.destroy();
  });

  // Chart 1: Đường cong dịch tễ SXH 52 tuần (Chỉ SXH: Năm 2026, TB 5 năm 2020-2025 trừ 2022 + 2*SD, Năm 2022, Năm 2019)
  const ctxGuestTrend = document.getElementById("guest-chart-trend");
  if (ctxGuestTrend) {
    state.guestCharts.trend = new Chart(ctxGuestTrend, {
      type: "line",
      data: {
        labels: [],
        datasets: [
          {
            type: "line",
            label: "SXH Năm 2026",
            data: [],
            borderColor: "#f97316",
            backgroundColor: "rgba(249, 115, 22, 0.14)",
            borderWidth: 3,
            pointRadius: 2.5,
            pointHoverRadius: 5,
            tension: 0.28,
            fill: true,
            order: 1
          },
          {
            type: "line",
            label: "Ngưỡng TB 5 năm (2020–2025, trừ 2022) + 2×SD",
            data: [],
            borderColor: "#a855f7",
            backgroundColor: "rgba(168, 85, 247, 0.08)",
            borderWidth: 2.4,
            borderDash: [6, 4],
            pointRadius: 0,
            pointHoverRadius: 4,
            tension: 0.28,
            fill: false,
            order: 2
          },
          {
            type: "line",
            label: "SXH Năm 2022",
            data: [],
            borderColor: "#ef4444",
            backgroundColor: "transparent",
            borderWidth: 2,
            pointRadius: 1.2,
            pointHoverRadius: 4,
            tension: 0.28,
            fill: false,
            order: 3
          },
          {
            type: "line",
            label: "SXH Năm 2019",
            data: [],
            borderColor: "#38bdf8",
            backgroundColor: "transparent",
            borderWidth: 2,
            pointRadius: 1.2,
            pointHoverRadius: 4,
            tension: 0.28,
            fill: false,
            order: 4
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        plugins: {
          legend: {
            display: false
          },
          tooltip: {
            mode: "index",
            intersect: false,
            callbacks: {
              label: function(context) {
                if (context.parsed.y === null || context.parsed.y === undefined) return "";
                return ` ${context.dataset.label}: ${Math.round(context.parsed.y).toLocaleString("vi-VN")} ca`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: "#94a3b8", font: { size: 10 }, maxRotation: 45 },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            ticks: { color: "#94a3b8", font: { size: 10 } },
            grid: { color: "rgba(51, 65, 85, 0.35)" }
          }
        }
      }
    });
  }

  // Chart 2: Biểu đồ SXH theo năm (Sheet graph - Theo HD chương trình dịch tễ học thực địa VN FETP)
  const ctxGuestDisease = document.getElementById("guest-chart-disease");
  if (ctxGuestDisease) {
    const fetp = window.CDC_2026_MACRO_DATA?.annualSxhFetp || {
      avg2020_2025: 4945,
      years: [
        { year: 2016, cases: 8576 }, { year: 2017, cases: 7135 }, { year: 2018, cases: 9722 },
        { year: 2019, cases: 20219 }, { year: 2020, cases: 5106 }, { year: 2021, cases: 2697 },
        { year: 2022, cases: 33955 }, { year: 2023, cases: 7141 }, { year: 2024, cases: 5435 },
        { year: 2025, cases: 4176 }, { year: 2026, cases: 19365 }
      ]
    };
    const yrLabels = fetp.years.map(y => String(y.year));
    const yrValues = fetp.years.map(y => y.cases);
    const avgArr = fetp.years.map(() => fetp.avg2020_2025 || 4945);
    const barColors = fetp.years.map(y => {
      if (y.year === 2026) return "rgba(249, 115, 22, 0.92)";
      if (y.cases >= 20000) return "rgba(239, 68, 68, 0.8)";
      return "rgba(56, 189, 248, 0.72)";
    });

    state.guestCharts.disease = new Chart(ctxGuestDisease, {
      type: "bar",
      data: {
        labels: yrLabels,
        datasets: [
          {
            type: "bar",
            label: "Ca mắc SXH theo năm",
            data: yrValues,
            backgroundColor: barColors,
            borderRadius: 5,
            order: 2
          },
          {
            type: "line",
            label: `TB giai đoạn 2020–2025 (${(fetp.avg2020_2025 || 4945).toLocaleString("vi-VN")})`,
            data: avgArr,
            borderColor: "#facc15",
            borderWidth: 2,
            borderDash: [6, 4],
            pointRadius: 0,
            fill: false,
            order: 1
          }
        ]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: {
          padding: { top: 14, right: 12, left: 4, bottom: 2 }
        },
        plugins: {
          legend: {
            position: "bottom",
            labels: { color: "#cbd5e1", boxWidth: 12, padding: 10, font: { size: 11 } }
          },
          tooltip: {
            callbacks: {
              label: function(context) {
                const val = context.parsed.y || 0;
                return ` ${context.dataset.label}: ${val.toLocaleString("vi-VN")} ca`;
              }
            }
          }
        },
        scales: {
          x: {
            ticks: { color: "#94a3b8", font: { size: 10, weight: "600" }, autoSkip: false, maxRotation: 35, minRotation: 0 },
            grid: { display: false }
          },
          y: {
            beginAtZero: true,
            grace: "12%",
            ticks: { color: "#94a3b8", font: { size: 10 } },
            grid: { color: "rgba(51, 65, 85, 0.35)" }
          }
        }
      }
    });
  }

  // Chart 3: So sánh ca bệnh theo Địa bàn (Horizontal Stacked Bar Chart)
  const ctxGuestDistricts = document.getElementById("guest-chart-districts");
  if (ctxGuestDistricts) {
    state.guestCharts.districts = new Chart(ctxGuestDistricts, {
      type: "bar",
      data: {
        labels: [],
        datasets: [
          {
            label: "Sốt xuất huyết Dengue",
            data: [],
            backgroundColor: "rgba(249, 115, 22, 0.85)",
            borderRadius: 3
          },
          {
            label: "Tay chân miệng",
            data: [],
            backgroundColor: "rgba(250, 204, 21, 0.85)",
            borderRadius: 3
          },
          {
            label: "Bệnh khác",
            data: [],
            backgroundColor: "rgba(168, 85, 247, 0.85)",
            borderRadius: 3
          }
        ]
      },
      options: {
        indexAxis: "y",
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: "top",
            labels: { color: "#cbd5e1", boxWidth: 12, font: { size: 11 } }
          },
          tooltip: {
            mode: "index",
            intersect: false,
            callbacks: {
              label: function(context) {
                return ` ${context.dataset.label}: ${context.parsed.x.toLocaleString('vi-VN')} ca`;
              }
            }
          }
        },
        scales: {
          x: {
            stacked: true,
            ticks: { color: "#94a3b8", font: { size: 10 } },
            grid: { color: "rgba(51, 65, 85, 0.35)" }
          },
          y: {
            stacked: true,
            ticks: { color: "#f8fafc", font: { size: 10, weight: "500" } },
            grid: { display: false }
          }
        }
      }
    });
  }
}

// Tự động trích xuất và tính toán 12 tháng từ dữ liệu vĩ mô CDC (có cơ chế dự phòng fail-safe)
function getMonthlyTrendsData(macro) {
  if (macro && Array.isArray(macro.monthlyTrends2026) && macro.monthlyTrends2026.length === 12) {
    return macro.monthlyTrends2026;
  }
  const wt = (macro && macro.weeklyTrends) ? macro.weeklyTrends : [];
  const monthRanges = [
    { label: "Tháng 1", weeks: [1, 2, 3, 4] },
    { label: "Tháng 2", weeks: [5, 6, 7, 8] },
    { label: "Tháng 3", weeks: [9, 10, 11, 12, 13] },
    { label: "Tháng 4", weeks: [14, 15, 16, 17] },
    { label: "Tháng 5", weeks: [18, 19, 20, 21] },
    { label: "Tháng 6", weeks: [22, 23, 24, 25, 26] },
    { label: "Tháng 7", weeks: [27, 28, 29, 30] },
    { label: "Tháng 8", weeks: [31, 32, 33, 34, 35] },
    { label: "Tháng 9", weeks: [36, 37, 38, 39] },
    { label: "Tháng 10", weeks: [40, 41, 42, 43, 44] },
    { label: "Tháng 11", weeks: [45, 46, 47, 48] },
    { label: "Tháng 12", weeks: [49, 50, 51, 52] }
  ];
  let prev2025 = 0;
  return monthRanges.map(mr => {
    const wItems = mr.weeks.map(w => wt[w - 1]).filter(Boolean);
    const sxh = wItems.reduce((acc, cur) => acc + (cur.sxh_2026 || 0), 0);
    const tcm = wItems.reduce((acc, cur) => acc + (cur.tcm_2026 || 0), 0);
    const lastItem = wItems[wItems.length - 1];
    const cum2025 = lastItem ? (lastItem.sxh_2025 || 0) : 0;
    const sxh2025 = Math.max(0, cum2025 - prev2025);
    if (cum2025 > 0) prev2025 = cum2025;
    return {
      month: mr.label,
      sxh_2026: sxh,
      tcm_2026: tcm,
      sxh_2025: sxh2025,
      total_2026: sxh + tcm
    };
  });
}

// Chuyển đổi chế độ xem Đường cong Dịch tễ (52 tuần vs Theo Tháng)
window.setGuestTrendMode = function(mode) {
  state.guestTrendMode = mode || "week";
  const btnWeek = document.getElementById("btn-trend-week");
  const btnMonth = document.getElementById("btn-trend-month");
  if (btnWeek) btnWeek.classList.toggle("active", state.guestTrendMode === "week");
  if (btnMonth) btnMonth.classList.toggle("active", state.guestTrendMode === "month");

  const titleEl = document.getElementById("guest-trend-title");
  const tagEl = document.getElementById("guest-trend-tag");
  const subEl = document.getElementById("guest-trend-subtitle");

  if (state.guestTrendMode === "week") {
    const macro = window.CDC_2026_MACRO_DATA;
    const maxWk = macro?.currentReportWeek || 50;
    const ongoingWk = macro?.ongoingWeek || maxWk;
    if (titleEl) titleEl.innerText = "Đường Cong Dịch Tễ SXH Năm 2026 vs Ngưỡng Cảnh Báo, Năm 2022 & 2019";
    if (tagEl) tagEl.innerHTML = '<i class="fa-solid fa-chart-line" style="color:#f97316;"></i> ĐƯỜNG CONG DỊCH TỄ SXH (52 TUẦN DỊCH TỄ)';
    if (subEl) {
      subEl.innerText = ongoingWk > maxWk
        ? `Theo dõi riêng ca mắc SXH qua 52 tuần dịch tễ (Kỳ BC Tuần 1–Tuần ${maxWk} • Tuần ${ongoingWk} đang cập nhật)`
        : `Theo dõi riêng ca mắc SXH qua 52 tuần dịch tễ (Tuần 1 đến Tuần ${maxWk})`;
    }
  } else {
    if (titleEl) titleEl.innerText = "Đường Cong Dịch Tễ SXH Theo Tháng (2026 vs Ngưỡng Cảnh Báo, 2022 & 2019)";
    if (tagEl) tagEl.innerHTML = '<i class="fa-solid fa-calendar-days" style="color:#0ea5e9;"></i> DIỄN BIẾN SXH THEO 12 THÁNG';
    if (subEl) subEl.innerText = "So sánh tổng ca SXH theo tháng: Năm 2026, Ngưỡng TB 5 năm (2020–2025 trừ 2022) + 2×SD, Năm 2022 & 2019";
  }
  updateGuestTrendChart(state.guestTrendMode);
};

function computeSxhThresholdCurve(curve) {
  if (curve.thresholdMean2SD && curve.thresholdMean2SD.length === 52) {
    return curve.thresholdMean2SD;
  }
  const threshold = [];
  for (let i = 0; i < 52; i++) {
    const vals = [2020, 2021, 2023, 2024, 2025].map(y => Number((curve["y" + y] && curve["y" + y][i]) || 0));
    const mean = vals.reduce((a, b) => a + b, 0) / vals.length;
    const variance = vals.reduce((a, b) => a + Math.pow(b - mean, 2), 0) / (vals.length - 1);
    threshold.push(Math.round(mean + 2 * Math.sqrt(variance)));
  }
  return threshold;
}

function getMonthIndexFromWeek(weekIdx, ranges) {
  const rg = ranges && ranges[weekIdx];
  if (rg && rg.to) {
    const parts = rg.to.split("/");
    const m = parseInt(parts[1], 10);
    if (m >= 1 && m <= 12) return m - 1;
  }
  return Math.min(11, Math.floor((weekIdx * 12) / 52));
}

function updateGuestTrendChart(mode = "week") {
  if (!state.guestCharts || !state.guestCharts.trend) {
    initGuestCharts();
    if (!state.guestCharts || !state.guestCharts.trend) return;
  }
  const macro = window.CDC_2026_MACRO_DATA;
  const chart = state.guestCharts.trend;
  const curve = macro?.sxhEpiCurve;

  if (curve && Array.isArray(curve.y2026)) {
    const threshold = computeSxhThresholdCurve(curve);
    const wk = macro.currentReportWeek || 50;

    if (mode === "week") {
      const labels = [];
      for (let w = 1; w <= 52; w++) labels.push("Tuần " + w);
      chart.data.labels = labels;
      chart.data.datasets[0].data = curve.y2026.map((v, idx) => (idx < wk ? v : null));
      chart.data.datasets[1].data = threshold;
      chart.data.datasets[2].data = curve.y2022 || [];
      chart.data.datasets[3].data = curve.y2019 || [];
      chart.update();
      return;
    }

    const mLabels = [];
    for (let m = 1; m <= 12; m++) mLabels.push("Tháng " + m);
    const agg26 = Array(12).fill(0);
    const aggHas26 = Array(12).fill(false);
    const aggThresh = Array(12).fill(0);
    const agg22 = Array(12).fill(0);
    const agg19 = Array(12).fill(0);

    for (let i = 0; i < 52; i++) {
      const mIdx = getMonthIndexFromWeek(i, macro.weekRanges);
      if (i < wk && curve.y2026[i] !== null && curve.y2026[i] !== undefined) {
        agg26[mIdx] += Number(curve.y2026[i]) || 0;
        aggHas26[mIdx] = true;
      }
      aggThresh[mIdx] += Number(threshold[i]) || 0;
      agg22[mIdx] += Number((curve.y2022 && curve.y2022[i]) || 0);
      agg19[mIdx] += Number((curve.y2019 && curve.y2019[i]) || 0);
    }

    chart.data.labels = mLabels;
    chart.data.datasets[0].data = agg26.map((v, idx) => aggHas26[idx] ? v : null);
    chart.data.datasets[1].data = aggThresh;
    chart.data.datasets[2].data = agg22;
    chart.data.datasets[3].data = agg19;
    chart.update();
    return;
  }

  // Fallback khi nạp Excel tùy biến
  if (mode === "week") {
    const weekSXH = Array(52).fill(0);
    const labels = [];
    for (let w = 1; w <= 52; w++) labels.push("Tuần " + w);
    state.rawCases.forEach(c => {
      if (c.dt && c.grp === "SXH") {
        const d = new Date(c.dt);
        if (!isNaN(d.getTime())) {
          const startOfYear = new Date(d.getFullYear(), 0, 1);
          const wNum = Math.min(52, Math.max(1, Math.ceil((((d - startOfYear) / 86400000) + startOfYear.getDay() + 1) / 7)));
          weekSXH[wNum - 1]++;
        }
      }
    });
    chart.data.labels = labels;
    chart.data.datasets[0].data = weekSXH;
    chart.data.datasets[1].data = labels.map(() => null);
    chart.data.datasets[2].data = labels.map(() => null);
    chart.data.datasets[3].data = labels.map(() => null);
    chart.update();
  } else {
    const months = ["Tháng 1", "Tháng 2", "Tháng 3", "Tháng 4", "Tháng 5", "Tháng 6", "Tháng 7", "Tháng 8", "Tháng 9", "Tháng 10", "Tháng 11", "Tháng 12"];
    const mArr = Array(12).fill(0);
    state.rawCases.forEach(c => {
      if (c.dt && c.dt.length >= 7 && c.grp === "SXH") {
        const mNum = parseInt(c.dt.substring(5, 7), 10);
        if (mNum >= 1 && mNum <= 12) mArr[mNum - 1]++;
      }
    });
    chart.data.labels = months;
    chart.data.datasets[0].data = mArr;
    chart.data.datasets[1].data = months.map(() => null);
    chart.data.datasets[2].data = months.map(() => null);
    chart.data.datasets[3].data = months.map(() => null);
    chart.update();
  }
}


// ============================================================================
// ĐỒNG BỘ & XỬ LÝ DỮ LIỆU Ổ DỊCH NHỎ SXH (SHEET ODN SXH - GID 794980720)
// ============================================================================
function extractCoordsFromGoogleMapUrl(urlStr) {
  if (!urlStr) return null;
  const clean = String(urlStr).trim();
  const cache = window.ODN_GMAPS_COORDS_CACHE || {};
  if (cache[clean]) {
    return { lat: cache[clean][0], lng: cache[clean][1], coordType: "exact" };
  }
  const m3d = clean.match(/!3d(-?\d+\.\d+)!4d(-?\d+\.\d+)/);
  if (m3d) return { lat: parseFloat(m3d[1]), lng: parseFloat(m3d[2]), coordType: "exact" };
  const mat = clean.match(/@(-?\d+\.\d+),(-?\d+\.\d+)/);
  if (mat) return { lat: parseFloat(mat[1]), lng: parseFloat(mat[2]), coordType: "exact" };
  const mq = clean.match(/(?:search\/|q=)(-?\d+\.\d+),[\s+]*(-?\d+\.\d+)/);
  if (mq) return { lat: parseFloat(mq[1]), lng: parseFloat(mq[2]), coordType: "exact" };
  return null;
}

function normalizeOdnWard(rawWard) {
  const s = String(rawWard || "").replace(/\s+/g, " ").trim();
  if (!s) return "";
  const list = window.DANANG_WARDS_LIST || [];
  const lower = s.toLowerCase();
  const exact = list.find(w => w.toLowerCase() === lower);
  if (exact) return exact;
  const stripped = lower.replace(/^(phường|xã|đặc khu|p\.|x\.)\s*/, "").trim();
  const partial = list.find(w => w.toLowerCase().replace(/^(phường|xã|đặc khu)\s*/, "").trim() === stripped);
  return partial || (s.charAt(0).toUpperCase() + s.slice(1));
}

function deterministicTdpLatLng(ward, tdp, idx = 0) {
  const coordsMap = window.WARD_COORDS_MAP || {};
  const base = coordsMap[ward] || [16.0544, 108.2022];
  const seed = (ward + "::" + (tdp || "default")).toLowerCase();
  let h1 = 0, h2 = 0;
  for (let i = 0; i < seed.length; i++) {
    h1 = ((h1 << 5) - h1 + seed.charCodeAt(i)) | 0;
    h2 = ((h2 << 7) - h2 + seed.charCodeAt(i)) | 0;
  }
  const dlat = ((Math.abs(h1) % 1000) / 1000 - 0.5) * 0.012 + ((idx % 7) - 3) * 0.00025;
  const dlng = ((Math.abs(h2) % 1000) / 1000 - 0.5) * 0.012 + (((idx * 3) % 7) - 3) * 0.00025;
  return { lat: Number((base[0] + dlat).toFixed(6)), lng: Number((base[1] + dlng).toFixed(6)), coordType: "approx" };
}

function formatGvizCellVal(cell) {
  if (!cell) return "";
  if (cell.f) return String(cell.f).trim();
  if (typeof cell.v === "string" && cell.v.startsWith("Date(")) {
    const m = cell.v.match(/Date\((\d+),(\d+),(\d+)/);
    if (m) return `${m[3].padStart(2, "0")}/${String(Number(m[2]) + 1).padStart(2, "0")}/${m[1]}`;
  }
  return cell.v !== null && cell.v !== undefined ? String(cell.v).trim() : "";
}

async function syncOdnFromGoogleSheet(isManual = false) {
  const icon = document.getElementById("sidebar-odn-sync-icon");
  if (icon) icon.classList.add("fa-spin");
  try {
    const sheetId = (window.ODN_SXH_DATA && window.ODN_SXH_DATA.sheetId) || "1lCHJzAgXeHj13K8avXetNlLKCmyCo_OHLNcPPh_bFRg";
    const gid = (window.ODN_SXH_DATA && window.ODN_SXH_DATA.gid) || "794980720";
    const url = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&gid=${gid}`;
    const res = await fetch(url);
    if (!res.ok) throw new Error("HTTP " + res.status);
    const text = await res.text();
    const json = JSON.parse(text.replace(/^[^{]*\(/, "").replace(/\);?\s*$/, ""));
    if (!json || !json.table || !Array.isArray(json.table.rows)) {
      throw new Error("Không đọc được bảng ODN SXH");
    }

    const parsed = [];
    json.table.rows.forEach((row, idx) => {
      const c = row.c || [];
      const wkRaw = formatGvizCellVal(c[1]);
      const wardRaw = formatGvizCellVal(c[3]);
      if (!wkRaw && !wardRaw) return;
      const ward = normalizeOdnWard(wardRaw);
      if (!ward) return;

      const wkMatch = wkRaw.toUpperCase().match(/T(\d+)/);
      const weekNum = wkMatch ? parseInt(wkMatch[1], 10) : 0;
      const week = weekNum > 0 ? ("T" + weekNum) : wkRaw.toUpperCase();

      const tdp = formatGvizCellVal(c[4]) || "Chưa ghi rõ tổ dân phố";
      const casesRaw = c[5] ? c[5].v : 2;
      const casesNum = (typeof casesRaw === "number" && casesRaw > 0) ? Math.round(casesRaw) : (parseInt(String(casesRaw), 10) || 2);
      const detectDate = formatGvizCellVal(c[6]);
      const xl1_lq = formatGvizCellVal(c[7]);
      const xl1_hcTime = formatGvizCellVal(c[8]);
      const xl1_hcDate = formatGvizCellVal(c[9]);
      const xl2_lq = formatGvizCellVal(c[10]);
      const xl2_hcTime = formatGvizCellVal(c[11]);
      const xl2_hcDate = formatGvizCellVal(c[12]);

      const rawUrl = formatGvizCellVal(c[13]);
      const gmapUrl = (rawUrl && rawUrl.includes("http")) ? rawUrl : "";
      const note = formatGvizCellVal(c[14]);

      let status = "PENDING";
      if (xl2_lq || xl2_hcDate) status = "DONE_2";
      else if (xl1_lq || xl1_hcDate || xl1_hcTime) status = "DONE_1";

      // Tận dụng tọa độ chính xác đã resolve từ static cache nếu khớp row tương ứng
      let coords = extractCoordsFromGoogleMapUrl(gmapUrl);
      if (!coords && window.ODN_SXH_DATA && Array.isArray(window.ODN_SXH_DATA.records)) {
        const existingExact = window.ODN_SXH_DATA.records.find(ex =>
          ex.coordType === "exact" && ex.ward === ward && ex.tdp === tdp && ex.week === week
        );
        if (existingExact) {
          coords = { lat: existingExact.lat, lng: existingExact.lng, coordType: "exact" };
        }
      }
      if (!coords) {
        coords = deterministicTdpLatLng(ward, tdp, parsed.length);
      }

      parsed.push({
        id: `ODN-${String(idx + 1).padStart(4, "0")}`,
        month: (c[0] && typeof c[0].v === "number") ? Math.round(c[0].v) : Math.max(1, Math.min(12, Math.floor((Math.max(1, weekNum) - 1) / 4) + 1)),
        week,
        weekNum,
        ttyt: formatGvizCellVal(c[2]),
        ward,
        tdp,
        cases: casesNum > 0 ? casesNum : 2,
        detectDate,
        xl1_lq,
        xl1_hcTime,
        xl1_hcDate,
        xl2_lq,
        xl2_hcTime,
        xl2_hcDate,
        status,
        gmapUrl,
        note,
        lat: coords.lat,
        lng: coords.lng,
        coordType: coords.coordType
      });
    });

    if (parsed.length > 0) {
      state.odnList = parsed;
      refreshOdnWeeksList();
      populateOdnFilters();
      initTimeSliderRange();
      applyOdnFilters();
      if (isManual && typeof showNotification === "function") {
        showNotification(`Đã đồng bộ ${parsed.length.toLocaleString("vi-VN")} Ổ dịch nhỏ SXH mới nhất từ Google Sheet!`, "success");
      }
      window.dispatchEvent(new CustomEvent("cdc:data-updated", {
        detail: { source: "odn", count: parsed.length, timestamp: new Date() }
      }));
    }
  } catch (err) {
    console.warn("Lỗi đồng bộ ODN SXH:", err);
    if (isManual && typeof showNotification === "function") {
      showNotification("Đang hiển thị danh sách ODN SXH lưu trữ mới nhất trong hệ thống.", "info");
    }
  } finally {
    if (icon) icon.classList.remove("fa-spin");
  }
}
window.syncOdnFromGoogleSheet = syncOdnFromGoogleSheet;

function refreshOdnWeeksList() {
  const wkNums = new Set();
  (state.odnList || []).forEach(o => {
    if (o.weekNum && o.weekNum > 0) wkNums.add(o.weekNum);
  });
  state.odnAllWeeks = Array.from(wkNums).sort((a, b) => a - b).map(n => "T" + n);
}

function populateOdnFilters() {
  const wkSelect = document.getElementById("odn-filter-week");
  const wardSelect = document.getElementById("odn-filter-ward");
  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;

  if (wkSelect) {
    const ranges = (window.CDC_2026_MACRO_DATA && window.CDC_2026_MACRO_DATA.weekRanges) || [];
    const wkCounts = {};
    (state.odnList || []).forEach(o => {
      if (userScopeWard && userScopeWard !== "ALL" && o.ward !== userScopeWard) return;
      if (o.week) wkCounts[o.week] = (wkCounts[o.week] || 0) + 1;
    });
    const curVal = state.odnFilterWeek || "ALL";
    wkSelect.innerHTML = '<option value="ALL">Tất cả các tuần (Năm 2026)</option>';
    state.odnAllWeeks.slice().reverse().forEach(wk => {
      const n = parseInt(wk.replace("T", ""), 10);
      const rg = ranges.find(r => r.num === n);
      const dateTxt = (rg && rg.from && rg.to) ? ` (${rg.from.substring(0,5)} - ${rg.to.substring(0,5)})` : "";
      const cnt = wkCounts[wk] || 0;
      const opt = document.createElement("option");
      opt.value = wk;
      opt.innerText = `Tuần ${n}${dateTxt} • ${cnt} ODN`;
      if (curVal === wk) opt.selected = true;
      wkSelect.appendChild(opt);
    });
  }

  if (wardSelect) {
    const counts = {};
    (state.odnList || []).forEach(o => {
      if (o.ward) counts[o.ward] = (counts[o.ward] || 0) + 1;
    });

    if (userScopeWard && userScopeWard !== "ALL") {
      wardSelect.disabled = true;
      const cnt = counts[userScopeWard] || 0;
      wardSelect.innerHTML = `<option value="${userScopeWard}">📍 ${userScopeWard} (${cnt} ODN)</option>`;
      state.odnFilterWard = userScopeWard;
    } else {
      wardSelect.disabled = false;
      const curWard = state.odnFilterWard || "ALL";
      wardSelect.innerHTML = '<option value="ALL">Tất cả Xã/Phường (Toàn TP)</option>';
      Object.entries(counts).sort((a, b) => b[1] - a[1]).forEach(([w, cnt]) => {
        const opt = document.createElement("option");
        opt.value = w;
        opt.innerText = `${w} (${cnt} ODN)`;
        if (curWard === w) opt.selected = true;
        wardSelect.appendChild(opt);
      });
    }
  }
}

function applyOdnFilters() {
  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;
  const wk = state.odnFilterWeek || "ALL";
  const ward = state.odnFilterWard || "ALL";
  const st = state.odnFilterStatus || "ALL";
  const coord = state.odnFilterCoord || "ALL";

  state.filteredOdnList = (state.odnList || []).filter(o => {
    if (userScopeWard && userScopeWard !== "ALL" && o.ward !== userScopeWard) return false;
    if ((userScopeWard === "ALL" || !userScopeWard) && ward !== "ALL" && o.ward !== ward) return false;
    if (wk !== "ALL" && o.week !== wk) return false;
    if (st !== "ALL" && o.status !== st) return false;
    if (coord !== "ALL" && o.coordType !== coord) return false;
    return true;
  });

  // Cập nhật 4 thẻ KPI ODN trên Sidebar
  const list = state.filteredOdnList;
  let done2 = 0, done1 = 0, pending = 0, exactCnt = 0;
  list.forEach(o => {
    if (o.status === "DONE_2") done2++;
    else if (o.status === "DONE_1") done1++;
    else pending++;
    if (o.coordType === "exact") exactCnt++;
  });

  const elTot = document.getElementById("odn-kpi-total");
  const elD2 = document.getElementById("odn-kpi-done2");
  const elD1 = document.getElementById("odn-kpi-done1");
  const elPen = document.getElementById("odn-kpi-pending");
  const elSub = document.getElementById("odn-kpi-sub");
  if (elTot) elTot.innerText = list.length.toLocaleString("vi-VN");
  if (elD2) elD2.innerText = done2.toLocaleString("vi-VN");
  if (elD1) elD1.innerText = done1.toLocaleString("vi-VN");
  if (elPen) elPen.innerText = pending.toLocaleString("vi-VN");
  if (elSub) elSub.innerText = exactCnt > 0 ? `🎯 ${exactCnt} ghim Maps • TDP` : "Theo tổ dân phố";

  const canViewCases = window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails();
  if (!canViewCases || state.sidebarMapMode !== "cases") {
    updateOdnSidebarCharts(list);
    if (map && document.getElementById("map")?.style.display !== "none") {
      updateEpidemiologyLayers();
    }
  }
}

function updateOdnSidebarCharts(list) {
  let done2 = 0, done1 = 0, pending = 0;
  const wkMap = {};
  (state.odnAllWeeks || []).forEach(w => wkMap[w] = 0);

  (list || []).forEach(o => {
    if (o.status === "DONE_2") done2++;
    else if (o.status === "DONE_1") done1++;
    else pending++;
    if (o.week && wkMap[o.week] !== undefined) wkMap[o.week]++;
  });

  if (state.charts && state.charts.disease) {
    state.charts.disease.data.labels = ["Chưa xử lý", "Xử lý lần 1", "Đủ 2 lần"];
    state.charts.disease.data.datasets[0].data = [pending, done1, done2];
    state.charts.disease.data.datasets[0].backgroundColor = ["#ef4444", "#f97316", "#10b981"];
    state.charts.disease.update("none");
  }

  if (state.charts && state.charts.trend) {
    const recentWeeks = (state.odnAllWeeks || []).slice(-16);
    state.charts.trend.data.labels = recentWeeks;
    state.charts.trend.data.datasets[0].label = "Số ODN SXH";
    state.charts.trend.data.datasets[0].data = recentWeeks.map(w => wkMap[w] || 0);
    state.charts.trend.update("none");
  }
}

window.setSidebarMapMode = function(mode) {
  const canViewCases = window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails();
  if (mode === "cases" && !canViewCases) {
    alert("Tài khoản của bạn được phân quyền chế độ Giám sát Ổ dịch nhỏ SXH (ODN). Chi tiết ca bệnh cá nhân chỉ dành cho Admin CDC hoặc tài khoản được cấp quyền!");
    return;
  }
  state.sidebarMapMode = mode === "cases" ? "cases" : "odn";

  const btnOdn = document.getElementById("btn-mapmode-odn");
  const btnCases = document.getElementById("btn-mapmode-cases");
  const secOdn = document.getElementById("sidebar-odn-section");
  const secCases = document.getElementById("sidebar-cases-section");
  const legOdn = document.getElementById("legend-odn-items");
  const legCases = document.getElementById("legend-cases-items");
  const legTitle = document.getElementById("gis-legend-title");
  const c1Title = document.getElementById("sidebar-chart1-title");
  const c2Title = document.getElementById("sidebar-chart2-title");
  const layerItemCases = document.getElementById("layer-item-cases");
  const chkCases = document.getElementById("chk-layer-cases");

  if (btnOdn) btnOdn.classList.toggle("active", state.sidebarMapMode === "odn");
  if (btnCases) btnCases.classList.toggle("active", state.sidebarMapMode === "cases");
  if (secOdn) secOdn.style.display = state.sidebarMapMode === "odn" ? "block" : "none";
  if (secCases) secCases.style.display = state.sidebarMapMode === "cases" ? "block" : "none";
  if (legOdn) legOdn.style.display = state.sidebarMapMode === "odn" ? "block" : "none";
  if (legCases) legCases.style.display = state.sidebarMapMode === "cases" ? "block" : "none";
  if (legTitle) legTitle.innerText = state.sidebarMapMode === "odn" ? "Chú giải Ổ dịch nhỏ SXH" : "Chú giải Chi tiết Ca bệnh";
  if (c1Title) c1Title.innerText = state.sidebarMapMode === "odn" ? "TRẠNG THÁI XỬ LÝ ODN SXH" : "CƠ CẤU BỆNH TẬT";
  if (c2Title) c2Title.innerText = state.sidebarMapMode === "odn" ? "DIỄN TIẾN ODN THEO TUẦN" : "DIỄN TIẾN THEO THÁNG";
  if (layerItemCases) layerItemCases.style.display = canViewCases ? "flex" : "none";
  if (chkCases) chkCases.checked = (state.sidebarMapMode === "cases");

  initTimeSliderRange();
  if (state.sidebarMapMode === "odn") {
    applyOdnFilters();
  } else {
    applyFilters();
  }
};

// ============================================================================
// ĐỊA BÀN TRỌNG ĐIỂM THEO TUẦN (MỤC I.3) & CHIẾN DỊCH DIỆT LĂNG QUĂNG (MỤC VI)
// ============================================================================
function detectOngoingDataWeek(macro) {
  const baseWk = Number(macro?.currentReportWeek) || 50;
  let maxWk = baseWk;
  const wards = Array.isArray(macro?.wards) ? macro.wards : [];
  for (let idx = 51; idx >= baseWk; idx--) {
    let sum = 0;
    for (let j = 0; j < wards.length; j++) {
      const w = wards[j];
      sum += (w.w_sxh?.[idx] || 0) + (w.w_tcm?.[idx] || 0) + (w.w_odn?.[idx] || 0);
      if (sum > 0) break;
    }
    if (sum > 0) {
      maxWk = Math.max(maxWk, idx + 1);
      break;
    }
  }
  const d9 = window.CDC_REPORTS_2026_DATA?.weeklyDiseases9 || [];
  for (let idx = 51; idx >= baseWk; idx--) {
    if (d9.some(item => (item.weekly2026?.[idx] || 0) > 0)) {
      maxWk = Math.max(maxWk, idx + 1);
      break;
    }
  }
  return Math.max(1, Math.min(52, maxWk));
}

function getLatestPriorityWeek() {
  const macro = window.CDC_2026_MACRO_DATA;
  return detectOngoingDataWeek(macro);
}

function updatePriorityLatestButtonState() {
  const btn = document.getElementById("btn-priority-latest");
  if (!btn) return;
  const macro = window.CDC_2026_MACRO_DATA;
  const reportWk = Number(macro?.currentReportWeek) || 50;
  const latestWk = getLatestPriorityWeek();
  btn.innerText = latestWk > reportWk ? `Tuần mới (T${latestWk})` : `Mới nhất (T${latestWk})`;
  btn.title = latestWk > reportWk
    ? `Chuyển tới Tuần ${latestWk} (tuần mới đang cập nhật)`
    : `Quay về Tuần ${latestWk} báo cáo mới nhất`;
  btn.classList.toggle("active", Number(state.priorityWeek || reportWk) === latestWk);
}

function initPriorityWeekSelector() {
  const select = document.getElementById("priority-week-select");
  const macro = window.CDC_2026_MACRO_DATA;
  if (!select || !macro) return;

  const ranges = macro.weekRanges || [];
  const reportWk = Number(macro.currentReportWeek) || 50;
  const latestWk = getLatestPriorityWeek();
  const arrLen = (macro.wards && macro.wards[0] && macro.wards[0].w_sxh) ? macro.wards[0].w_sxh.length : latestWk;
  const maxWk = Math.min(52, Math.max(latestWk, arrLen));
  const targetWk = Math.max(1, Math.min(maxWk, Number(state.priorityWeek) || reportWk));

  select.innerHTML = "";
  for (let w = maxWk; w >= 1; w--) {
    const rg = ranges.find(r => r.num === w);
    const dtText = (rg && rg.from && rg.to) ? ` (${rg.from.substring(0,5)} - ${rg.to.substring(0,5)})` : "";
    const opt = document.createElement("option");
    opt.value = String(w);
    const tag = w > reportWk
      ? " • Tuần mới (đang cập nhật)"
      : (w === reportWk ? " • Kỳ BC gần nhất" : "");
    opt.innerText = `Tuần ${w}${dtText}${tag}`;
    if (w === targetWk) opt.selected = true;
    select.appendChild(opt);
  }
  state.priorityWeek = targetWk;
  select.value = String(targetWk);
  updatePriorityLatestButtonState();
}

window.setPriorityWeek = function(wk) {
  const latestWk = getLatestPriorityWeek();
  const arrLen = (window.CDC_2026_MACRO_DATA?.wards?.[0]?.w_sxh?.length) || latestWk;
  const maxWk = Math.min(52, Math.max(latestWk, arrLen));
  const num = Math.max(1, Math.min(maxWk, parseInt(wk, 10) || latestWk));
  state.priorityWeek = num;
  const select = document.getElementById("priority-week-select");
  if (select) select.value = String(num);
  updatePriorityLatestButtonState();
  renderPriorityWardsTable();
};

window.setPriorityWeekLatest = function() {
  setPriorityWeek(getLatestPriorityWeek());
};

window.stepPriorityWeek = function(delta) {
  setPriorityWeek((state.priorityWeek || getLatestPriorityWeek()) + delta);
};

window.setPrioritySort = function(sortKey) {
  state.prioritySort = sortKey || "odn4w";
  ["cum", "week", "rate", "4w"].forEach(k => {
    const btn = document.getElementById("psort-" + k);
    if (btn) btn.classList.toggle("active", state.prioritySort === k);
  });
  renderPriorityWardsTable();
};

function getPriorityWardsMetrics(weekNum) {
  const macro = window.CDC_2026_MACRO_DATA;
  if (!macro || !Array.isArray(macro.wards)) return [];
  const wk = Math.max(1, parseInt(weekNum, 10) || getLatestPriorityWeek());
  const isOfficialW50 = (wk === 50);

  const list = macro.wards.map(w => {
    const ws = w.w_sxh || [];
    const wt = w.w_tcm || [];
    const wo = w.w_odn || [];
    const inWeek = ws[wk - 1] || 0;
    const cum = ws.length > 0 ? ws.slice(0, wk).reduce((a, b) => a + (b || 0), 0) : (w.sxh_cum || 0);
    const calc4w = ws.length > 0 ? ws.slice(Math.max(0, wk - 4), wk).reduce((a, b) => a + (b || 0), 0) : (w.sxh_4w || 0);
    const rate = w.pop > 0 ? (cum / w.pop) * 100000 : (w.sxh_rate || 0);
    const odnWeek = wo[wk - 1] || 0;
    const odnCum = wo.length > 0 ? wo.slice(0, wk).reduce((a, b) => a + (b || 0), 0) : (w.odn_cum || 0);
    const calcOdn4w = wo.length > 0 ? wo.slice(Math.max(0, wk - 4), wk).reduce((a, b) => a + (b || 0), 0) : (w.odn_4w || 0);
    const tcmWeek = wt[wk - 1] || 0;
    const tcm4w = wt.length > 0 ? wt.slice(Math.max(0, wk - 4), wk).reduce((a, b) => a + (b || 0), 0) : 0;
    const tcmCum = wt.length > 0 ? wt.slice(0, wk).reduce((a, b) => a + (b || 0), 0) : (w.tcm_cum || 0);

    const ref20 = isOfficialW50 ? CANONICAL_HIGH_RISK_20_MAP.get(w.ward) : null;
    const sum4w = ref20 ? Math.max(calc4w, ref20.cases4w) : calc4w;
    const odn4w = ref20 ? Math.max(calcOdn4w, ref20.odn4w) : calcOdn4w;

    return {
      ward: w.ward,
      district: w.district,
      pop: w.pop || 0,
      inWeek,
      cum,
      rate,
      sum4w,
      odnWeek,
      odn4w,
      odnCum,
      tcmWeek,
      tcm4w,
      tcmCum,
      highRiskOrder: ref20 ? ref20.order : 999,
      isPriority20: Boolean(ref20)
    };
  });

  if (isOfficialW50) {
    return list.slice().sort((a, b) => {
      if (a.isPriority20 !== b.isPriority20) return a.isPriority20 ? -1 : 1;
      if (a.isPriority20 && b.isPriority20) return a.highRiskOrder - b.highRiskOrder;
      return b.odn4w - a.odn4w || b.sum4w - a.sum4w || b.cum - a.cum;
    });
  }

  // Tuần khác Tuần 50 (VD: khi Google Sheet sang T51, T52): tự xếp Top 20 theo số ODN 4 tuần & Ca mắc 4 tuần
  const byRisk = list.slice().sort((a, b) => b.odn4w - a.odn4w || b.sum4w - a.sum4w || b.cum - a.cum);
  byRisk.slice(0, 20).forEach((item, i) => {
    item.isPriority20 = true;
    item.highRiskOrder = i;
  });
  return byRisk;
}
window.getPriorityWardsMetrics = getPriorityWardsMetrics;

function renderPriorityWardsTable() {
  const tbody = document.getElementById("priority-wards-tbody");
  const descEl = document.getElementById("priority-week-range-desc");
  const macro = window.CDC_2026_MACRO_DATA;
  if (!tbody || !macro) return;

  const reportWk = Number(macro.currentReportWeek) || 50;
  const wk = state.priorityWeek || reportWk;
  const wkSel = document.getElementById("priority-week-select");
  if (wkSel && wkSel.options.length === 0) initPriorityWeekSelector();
  updatePriorityLatestButtonState();
  const ranges = macro.weekRanges || [];
  const rg = ranges.find(r => r.num === wk);
  const dtStr = (rg && rg.from && rg.to) ? `(${rg.from} – ${rg.to})` : "";
  if (descEl) {
    const modeNote = wk > reportWk
      ? "Tuần mới (đang cập nhật)"
      : (wk === reportWk ? "Kỳ báo cáo gần nhất" : "Theo dõi lịch sử");
    descEl.innerHTML = `Khung thời gian: <b>Tuần ${wk}</b> ${dtStr} • <i>${modeNote}</i> • Top 20 xã/phường nguy cơ cao (diệt lăng quăng <b>01 tuần/lần</b>)`;
  }

  const allMetrics = getPriorityWardsMetrics(wk);
  const top20 = allMetrics.filter(x => x.isPriority20);

  const sortMode = state.prioritySort || "odn4w";
  top20.sort((a, b) => {
    if (sortMode === "week") return b.inWeek - a.inWeek || b.odn4w - a.odn4w;
    if (sortMode === "rate") return b.rate - a.rate || b.odn4w - a.odn4w;
    if (sortMode === "4w") return b.sum4w - a.sum4w || b.odn4w - a.odn4w;
    if (sortMode === "cum") return b.cum - a.cum || b.inWeek - a.inWeek;
    return a.highRiskOrder - b.highRiskOrder || b.odn4w - a.odn4w || b.sum4w - a.sum4w;
  });

  const showAll20 = Boolean(state.expandedLists?.priority20);
  const visibleTop20 = showAll20 ? top20 : top20.slice(0, 6);

  tbody.innerHTML = visibleTop20.map((item, idx) => {
    const safeWard = item.ward.replace(/'/g, "\\'");
    const rankStyle = idx < 3
      ? "background:rgba(239,68,68,0.22); color:#f87171; border:1px solid rgba(239,68,68,0.5);"
      : (idx < 10
          ? "background:rgba(249,115,22,0.18); color:#fb923c; border:1px solid rgba(249,115,22,0.45);"
          : "background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.35);");
    return `
      <tr data-ward="${item.ward}" onclick="focusWardOnHomeGis('${safeWard}', true)" title="Bấm để xem thông số & phóng to ${item.ward} trên Bản đồ GIS">
        <td style="text-align:center;">
          <span style="display:inline-flex; align-items:center; justify-content:center; width:24px; height:24px; border-radius:6px; font-size:0.74rem; font-weight:700; ${rankStyle}">${idx + 1}</span>
        </td>
        <td>
          <div style="font-weight:700; color:var(--text-main);">${item.ward} <i class="fa-solid fa-location-dot" style="font-size:0.66rem; color:#38bdf8; opacity:0.8;"></i></div>
          <div style="font-size:0.68rem; color:var(--text-muted);">Khu vực: ${item.district} • Dân số: ${item.pop.toLocaleString("vi-VN")}</div>
        </td>
        <td style="text-align:right; font-weight:700; color:#fb923c;">${item.inWeek.toLocaleString("vi-VN")}</td>
        <td style="text-align:right; font-weight:700; color:var(--text-main); font-size:0.86rem;">${item.cum.toLocaleString("vi-VN")}</td>
        <td style="text-align:right; font-weight:600; color:${item.rate >= 1000 ? '#ef4444' : '#38bdf8'};">${item.rate.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</td>
        <td style="text-align:right; font-weight:700; color:#d97706;">${item.sum4w.toLocaleString("vi-VN")}</td>
        <td style="text-align:right; font-size:0.76rem;">
          <b style="color:#f43f5e;">${item.odn4w} ODN 4T</b> / <span style="color:var(--text-muted);">${item.odnCum} lũy kế</span>
        </td>
        <td style="text-align:center;">
          <span style="display:inline-flex; align-items:center; gap:0.25rem; padding:0.18rem 0.5rem; border-radius:9999px; background:rgba(239,68,68,0.16); color:#f87171; border:1px solid rgba(239,68,68,0.4); font-size:0.68rem; font-weight:700; white-space:nowrap;">
            <i class="fa-solid fa-triangle-exclamation"></i> Ra quân 01 tuần/lần
          </span>
        </td>
      </tr>
    `;
  }).join("");

  renderListExpandBar("priority-expand-bar", "priority20", visibleTop20.length, top20.length, "xã/phường trọng điểm");
  renderCampaignMucVI(allMetrics);
}

function normalizeVnSearch(str) {
  return String(str || "").toLowerCase().normalize("NFD").replace(/[\u0300-\u036f]/g, "").replace(/đ/g, "d");
}

function renderCampaignMucVI(precomputedMetrics) {
  const box2 = document.getElementById("campaign-list-2w");
  const cnt2 = document.getElementById("campaign-count-2w");
  const wkBadge = document.getElementById("campaign-week-badge");
  if (!box2) return;

  const reportWk = Number(window.CDC_2026_MACRO_DATA?.currentReportWeek) || 50;
  const wk = state.priorityWeek || reportWk;
  const wkSel = document.getElementById("priority-week-select");
  if (wkSel && wkSel.options.length === 0) initPriorityWeekSelector();
  updatePriorityLatestButtonState();
  if (wkBadge) wkBadge.innerText = wk > reportWk ? `Tuần ${wk} • Đang cập nhật` : `Kỳ BC Tuần ${wk}`;

  const metrics = precomputedMetrics || getPriorityWardsMetrics(wk);
  const query = normalizeVnSearch(document.getElementById("campaign-search-input")?.value || "");

  // Chỉ giữ lại Nhóm II (ra quân 02 tuần/lần) và trình bày dạng biểu đồ thanh ngang như Mức Độ Cảnh Báo Nguy Cơ Dịch
  const allGroup2 = metrics.filter(x => !x.isPriority20).slice().sort((a, b) => b.cum - a.cum || b.odnCum - a.odnCum);
  const f2 = query ? allGroup2.filter(x => normalizeVnSearch(x.ward + " " + x.district).includes(query)) : allGroup2;

  if (cnt2) cnt2.innerText = query ? `${f2.length} / ${allGroup2.length} xã/phường` : `${allGroup2.length} xã/phường`;

  const liveMap = state.campaignLiveMap || {};
  const maxCum = allGroup2.length > 0 ? Math.max(...allGroup2.map(m => m.cum || 0), 1) : 1;
  const showAllCamp = Boolean(query || state.expandedLists?.campaign2w);
  const visibleF2 = showAllCamp ? f2 : f2.slice(0, 6);

  box2.innerHTML = visibleF2.length > 0 ? visibleF2.map(item => {
    const live = liveMap[item.ward.toLowerCase()];
    const liveBadge = live ? ` • Đã ra quân: <b>${live.cum || 0}</b> đợt` : "";

    let riskClass = "risk-safe";
    let badgeClass = "badge-safe";
    let badgeText = "Không có ca SXH từ đầu năm";
    let barColor = "#10b981";
    if (item.cum > 0) {
      riskClass = item.cum >= 180 || item.inWeek >= 18 ? "risk-high" : "risk-med";
      badgeClass = item.cum >= 180 || item.inWeek >= 18 ? "badge-high" : "badge-med";
      badgeText = item.cum >= 180 || item.inWeek >= 18 ? "Ưu tiên • Ra quân 02 tuần/lần" : "Ra quân 02 tuần/lần";
      barColor = "#f97316";
    }

    const safeWard = item.ward.replace(/'/g, "\\'");
    const pctBar = Math.min(100, Math.max(8, Math.round(((item.cum || 0) / maxCum) * 100)));
    return `
      <div class="district-risk-card ${riskClass}" data-ward="${item.ward}" onclick="focusWardOnHomeGis('${safeWard}', true)" title="Bấm để xem ${item.ward} trên Bản đồ GIS">
        <div class="d-risk-header" style="display:flex; justify-content:space-between; align-items:center; gap:0.35rem;">
          <div style="display:flex; align-items:center; gap:0.3rem; flex-wrap:wrap;">
            <span class="d-name" style="font-weight:700; font-size:0.82rem;">${item.ward}</span>
            <span style="font-size:0.64rem; padding:0.08rem 0.35rem; border-radius:4px; background:rgba(56,189,248,0.14); color:#38bdf8; border:1px solid rgba(56,189,248,0.28);">${item.district}</span>
          </div>
          <span class="d-badge ${badgeClass}" style="font-size:0.66rem; padding:0.15rem 0.45rem; white-space:nowrap;">${badgeText}</span>
        </div>
        <div class="d-numbers" style="display:flex; justify-content:space-between; font-size:0.74rem; margin-top:0.25rem;">
          <div><b style="font-size:0.86rem;">${item.cum.toLocaleString("vi-VN")}</b> ca SXH tích lũy</div>
          <div class="d-sub" style="font-size:0.7rem;">Tuần ${wk}: <b style="color:#f97316;">${item.inWeek}</b> ca • ODN: <b>${item.odnCum}</b>${liveBadge}</div>
        </div>
        <div class="d-bar" style="height:6px; border-radius:4px; overflow:hidden; margin-top:0.3rem;">
          <div style="width:${pctBar}%; height:100%; background:${barColor}; border-radius:4px;"></div>
        </div>
      </div>
    `;
  }).join("") : '<div style="grid-column:1/-1; font-size:0.75rem; color:var(--text-muted); padding:0.75rem;">Không có địa phương phù hợp từ khóa.</div>';

  renderListExpandBar("campaign-expand-bar", "campaign2w", visibleF2.length, f2.length, "xã/phường ra quân 02 tuần/lần", Boolean(query));
}
window.renderCampaignMucVI = renderCampaignMucVI;

window.toggleCampaignSheetConfig = function() {
  const box = document.getElementById("campaign-sheet-config-box");
  if (!box) return;
  const willShow = box.style.display === "none" || !box.style.display;
  box.style.display = willShow ? "block" : "none";
  if (willShow) {
    const inp = document.getElementById("campaign-sheet-url-input");
    if (inp) inp.value = localStorage.getItem("CDC_CAMPAIGN_GSHEET_URL") || "";
  }
};

window.syncCampaignFromSheetInput = async function() {
  const inp = document.getElementById("campaign-sheet-url-input");
  const statusEl = document.getElementById("campaign-sync-status");
  const url = inp ? inp.value.trim() : "";
  if (!url) {
    alert("Vui lòng dán đường dẫn bảng dữ liệu chiến dịch diệt lăng quăng (Mục VI)!");
    return;
  }
  const idMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
  if (!idMatch) {
    alert("Đường dẫn Google Sheets không hợp lệ!");
    return;
  }
  const sheetId = idMatch[1];
  const gidMatch = url.match(/[#&?]gid=([0-9]+)/);
  const gid = gidMatch ? gidMatch[1] : "0";
  if (statusEl) statusEl.innerText = "Đang tải dữ liệu chiến dịch từ Google Sheet...";

  try {
    const res = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:json&gid=${gid}`);
    const text = await res.text();
    const json = JSON.parse(text.replace(/^[^{]*\(/, "").replace(/\);?\s*$/, ""));
    const map = {};
    (json?.table?.rows || []).forEach(r => {
      const c = r.c || [];
      const wName = formatGvizCellVal(c[1] || c[0]);
      if (!wName) return;
      const norm = normalizeOdnWard(wName).toLowerCase();
      map[norm] = {
        prevWeek: (c[2] && typeof c[2].v === "number") ? c[2].v : 0,
        thisWeek: (c[3] && typeof c[3].v === "number") ? c[3].v : 0,
        cum: (c[4] && typeof c[4].v === "number") ? c[4].v : 0
      };
    });
    state.campaignLiveMap = map;
    localStorage.setItem("CDC_CAMPAIGN_GSHEET_URL", url);
    if (statusEl) statusEl.innerText = `Đã đồng bộ thành công ${Object.keys(map).length} đơn vị từ bảng trực tuyến!`;
    renderCampaignMucVI();
  } catch (err) {
    console.warn("Lỗi đồng bộ Mục VI:", err);
    if (statusEl) statusEl.innerText = "Không thể kết nối trực tiếp; vui lòng kiểm tra quyền chia sẻ công khai của bảng tính.";
  }
};

window.resetCampaignSheetSource = function() {
  localStorage.removeItem("CDC_CAMPAIGN_GSHEET_URL");
  state.campaignLiveMap = null;
  const inp = document.getElementById("campaign-sheet-url-input");
  const statusEl = document.getElementById("campaign-sync-status");
  if (inp) inp.value = "";
  if (statusEl) statusEl.innerText = "Đang đồng bộ tự động từ 20 địa bàn trọng điểm tuần đang chọn";
  renderCampaignMucVI();
};

function updateGuestDashboard() {
  const macro = window.CDC_2026_MACRO_DATA;
  const isAuth = window.authService && window.authService.isAuthenticated();

  // 1. NẾU CÓ DỮ LIỆU CHUẨN CDC 2026 TỪ GOOGLE SHEET VÀ CHƯA NẠP FILE RIÊNG
  if (macro && macro.kpis && !state.isCustomExcelLoaded) {
    const kpis = macro.kpis;
    const elTotal = document.getElementById("guest-kpi-total");
    const elW48Total = document.getElementById("guest-kpi-w48-total");
    const elSxh = document.getElementById("guest-kpi-sxh");
    const elW48Sxh = document.getElementById("guest-kpi-w48-sxh");
    const elTcm = document.getElementById("guest-kpi-tcm");
    const elW48Tcm = document.getElementById("guest-kpi-w48-tcm");
    const elOdn = document.getElementById("guest-kpi-odn");
    const elW48Odn = document.getElementById("guest-kpi-w48-odn");
    const elRate = document.getElementById("guest-kpi-rate");
    const elDeaths = document.getElementById("guest-kpi-deaths");

    const wkNum = macro.currentReportWeek || 50;
    const ongoingWk = (typeof detectOngoingDataWeek === "function") ? detectOngoingDataWeek(macro) : wkNum;
    macro.ongoingWeek = ongoingWk;
    ["guest-kpi-wk-lbl", "guest-kpi-sxh-wk-lbl", "guest-kpi-tcm-wk-lbl", "guest-kpi-odn-wk-lbl"].forEach(id => {
      const el = document.getElementById(id);
      if (el) el.innerText = `Kỳ BC T${wkNum}`;
    });
    const gisSxhWkLbl = document.getElementById("home-gis-sxh-wk-lbl");
    if (gisSxhWkLbl) gisSxhWkLbl.innerText = `SXH Kỳ BC (T${wkNum})`;

    const total26 = kpis.totalCases2026 || 24160;
    const sxh26 = kpis.sxh?.total2026 || 19360;
    const tcm26 = kpis.tcm?.total2026 || 4800;
    const deaths = kpis.totalDeaths !== undefined ? kpis.totalDeaths : 2;
    const deathPct = total26 > 0 ? ((deaths / total26) * 100).toFixed(2).replace(".", ",") : "0,00";

    if (elTotal) elTotal.innerText = total26.toLocaleString("vi-VN");
    if (elW48Total) elW48Total.innerText = (kpis.totalThisWeek || 2278).toLocaleString("vi-VN");
    if (elSxh) elSxh.innerText = sxh26.toLocaleString("vi-VN");
    if (elW48Sxh) elW48Sxh.innerText = (kpis.sxh?.thisWeek || 2239).toLocaleString("vi-VN");
    if (elTcm) elTcm.innerText = tcm26.toLocaleString("vi-VN");
    if (elW48Tcm) elW48Tcm.innerText = (kpis.tcm?.thisWeek || 39).toLocaleString("vi-VN");
    if (elOdn) elOdn.innerText = (kpis.odnSummary?.total || 1105).toLocaleString("vi-VN");
    if (elW48Odn) elW48Odn.innerText = (kpis.odnSummary?.thisWeek || 61).toLocaleString("vi-VN");
    if (elRate) elRate.innerText = (kpis.incidenceRatePer100k || 842.9).toLocaleString("vi-VN");
    if (elDeaths) elDeaths.innerText = `${deaths} ca (${deathPct}%)`;

    const elSxhTrend = document.getElementById("guest-kpi-sxh-trend");
    const elTcmTrend = document.getElementById("guest-kpi-tcm-trend");
    const elOdnTrend = document.getElementById("guest-kpi-odn-trend");
    const elRateSub = document.getElementById("guest-kpi-rate-sub");
    if (elSxhTrend && kpis.sxh?.ratio2025) elSxhTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${kpis.sxh.ratio2025} cùng kỳ 2025 (${kpis.sxh.weekChange || ""})`;
    if (elTcmTrend && kpis.tcm?.ratio2025) elTcmTrend.innerHTML = `<i class="fa-solid fa-arrow-trend-up"></i> ${kpis.tcm.ratio2025} cùng kỳ 2025 (${kpis.tcm.weekChange || ""})`;
    if (elOdnTrend) elOdnTrend.innerHTML = `<i class="fa-solid fa-shield-virus"></i> SXH ${(kpis.sxh?.odnTotal || 1027).toLocaleString("vi-VN")} ổ (${kpis.sxh?.odnRatio2025 || "Tăng 5,5 lần"})`;
    if (elRateSub && kpis.totalPopulation > 0) {
      const sxhR = ((sxh26 / kpis.totalPopulation) * 100000).toFixed(1).replace(".", ",");
      const tcmR = ((tcm26 / kpis.totalPopulation) * 100000).toFixed(1).replace(".", ",");
      elRateSub.innerHTML = `<i class="fa-solid fa-user-check"></i> SXH: ${sxhR} • TCM: ${tcmR} /100k`;
    }

    const trendSub = document.getElementById("guest-trend-subtitle");
    if (trendSub && state.guestTrendMode === "week") {
      trendSub.innerText = ongoingWk > wkNum
        ? `Theo dõi riêng ca mắc SXH qua 52 tuần dịch tễ (Kỳ BC Tuần 1–Tuần ${wkNum} • Tuần ${ongoingWk} đang cập nhật)`
        : `Theo dõi riêng ca mắc SXH qua 52 tuần dịch tễ (Tuần 1 đến Tuần ${wkNum})`;
    }

    // Cập nhật các nhãn Điểm nóng Tuần hiện tại
    const tagHot = document.getElementById("guest-hotspots-tag");
    const col1Hot = document.getElementById("hotspot-col1-title");
    const odnTotNum = document.getElementById("hotspot-odn-total-num");
    const odnTotDesc = document.getElementById("hotspot-odn-total-desc");
    const odnSxhLeg = document.getElementById("hotspot-odn-sxh-leg");
    const tcmHotDesc = document.getElementById("hotspot-tcm-desc");
    if (tagHot) tagHot.innerHTML = `<i class="fa-solid fa-fire-flame-curved" style="color:#ef4444;"></i> GIÁM SÁT TRỌNG ĐIỂM KỲ BC TUẦN ${wkNum}${ongoingWk > wkNum ? ` (ĐANG CẬP NHẬT T${ongoingWk})` : ""} • TOÀN TP &amp; ĐIỂM NÓNG`;
    if (col1Hot) col1Hot.innerText = `Top 5 Xã/Phường Ca Mắc Mới Cao Nhất (Tuần ${wkNum})`;
    if (odnTotNum) odnTotNum.innerText = (kpis.odnSummary?.total || 1105).toLocaleString("vi-VN");
    if (odnTotDesc) odnTotDesc.innerHTML = `ổ dịch (SXH: <b>${(kpis.sxh?.odnTotal || 1027).toLocaleString("vi-VN")}</b>, TCM: <b>${kpis.tcm?.odnTotal || 78}</b>)`;
    if (odnSxhLeg) odnSxhLeg.innerHTML = `<span class="dot-sxh"></span> SXH: ${(kpis.sxh?.odnTotal || 1027).toLocaleString("vi-VN")} ổ (${kpis.sxh?.odnRatio2025 || "Tăng 5,5 lần 2025"})`;
    if (tcmHotDesc) {
      const tcmThis = (kpis.tcm?.thisWeek ?? 43).toLocaleString("vi-VN");
      const tcmChg = kpis.tcm?.weekChange || "";
      let ongoingTcm = 0;
      if (ongoingWk > wkNum && Array.isArray(macro.wards)) {
        ongoingTcm = macro.wards.reduce((s, w) => s + ((w.w_tcm && w.w_tcm[ongoingWk - 1]) || 0), 0);
      }
      tcmHotDesc.innerText = `Kỳ BC Tuần ${wkNum} ghi nhận ${tcmThis} ca TCM${tcmChg ? ` (${tcmChg})` : ""}${ongoingTcm > 0 ? ` • Tuần ${ongoingWk} đang cập nhật: ${ongoingTcm} ca` : " • Tập trung lứa tuổi mầm non"}`;
    }

    // Cập nhật Biểu đồ Đường cong Dịch tễ
    updateGuestTrendChart(state.guestTrendMode || "week");

    // Cập nhật Biểu đồ SXH theo năm (Sheet graph - FETP)
    if (state.guestCharts && state.guestCharts.disease) {
      const fetp = macro.annualSxhFetp;
      if (fetp && Array.isArray(fetp.years) && fetp.years.length > 0) {
        const ch = state.guestCharts.disease;
        ch.data.labels = fetp.years.map(y => String(y.year));
        ch.data.datasets[0].data = fetp.years.map(y => y.cases);
        ch.data.datasets[0].backgroundColor = fetp.years.map(y => {
          if (y.year === 2026) return "rgba(249, 115, 22, 0.92)";
          if (y.cases >= 20000) return "rgba(239, 68, 68, 0.8)";
          return "rgba(56, 189, 248, 0.72)";
        });
        if (ch.data.datasets[1]) {
          ch.data.datasets[1].label = `TB giai đoạn 2020–2025 (${(fetp.avg2020_2025 || 4945).toLocaleString("vi-VN")})`;
          ch.data.datasets[1].data = fetp.years.map(() => fetp.avg2020_2025 || 4945);
        }
        ch.update();
        const avgBadge = document.getElementById("guest-fetp-avg-badge");
        if (avgBadge) avgBadge.innerText = `TB 2020–2025: ${(fetp.avg2020_2025 || 4945).toLocaleString("vi-VN")} ca/năm`;
      }
    }

    // Cập nhật Điểm Nóng Dịch Tễ (Lãnh đạo + Top 5)
    renderGuestHotspots(macro.hotspots);
    renderExecutiveHotspots();

    // Cập nhật Địa bàn trọng điểm theo tuần & Mục VI
    renderPriorityWardsTable();

    // Cập nhật Bảng 9 bệnh (Mục 1), Biểu đồ SXHD nặng (Mục 2) & Xét nghiệm SXH (Mục 3)
    renderInfectiousWeeklySection();
    renderSevereSxhdSection();
    renderLabSxhSection();

    // Cập nhật 15 Khu vực theo dữ liệu 94 Xã/Phường
    updateGuestDistrictsAnalysisFromMacro(macro);

    // Cập nhật Bản đồ GIS công khai cuối Trang chủ & Thông số từng Xã/Phường
    renderHomeGisSection();
    if (window.cdcWatermark) window.cdcWatermark.sync();
    return;
  }

  // 2. FALLBACK CHO TRƯỜNG HỢP NẠP FILE EXCEL TÙY BIẾN
  const cases = (!isAuth) ? state.rawCases : (state.filteredCases || state.rawCases);
  const total = cases.length;

  let sxh = 0;
  let tcm = 0;
  let cum = 0;
  let other = 0;

  cases.forEach(c => {
    if (c.grp === "SXH") sxh++;
    else if (c.grp === "TCM") tcm++;
    else if (c.grp === "CUM") cum++;
    else other++;
  });

  const elTotal = document.getElementById("guest-kpi-total");
  const elSxh = document.getElementById("guest-kpi-sxh");
  const elTcm = document.getElementById("guest-kpi-tcm");
  if (elTotal) elTotal.innerText = total.toLocaleString("vi-VN");
  if (elSxh) elSxh.innerText = sxh.toLocaleString("vi-VN");
  if (elTcm) elTcm.innerText = tcm.toLocaleString("vi-VN");

  updateGuestTrendChart("month");

  if (state.guestCharts && state.guestCharts.disease) {
    state.guestCharts.disease.data.labels = ["Sốt xuất huyết Dengue", "Tay chân miệng (TCM)", "Bệnh khác"];
    state.guestCharts.disease.data.datasets[0].data = [sxh, tcm, other];
    state.guestCharts.disease.update();
  }

  updateGuestDistrictsAnalysis(cases, total);
}

function renderGuestHotspots(hotspots) {
  if (!hotspots) return;
  const listCases = document.getElementById("hotspot-list-cases");
  const listRates = document.getElementById("hotspot-list-rates");

  if (listCases && hotspots.sxhTopCases) {
    listCases.innerHTML = hotspots.sxhTopCases.slice(0, 5).map((item, idx) => `
      <div class="hotspot-item">
        <span class="hotspot-rank rank-${idx + 1}">${idx + 1}</span>
        <div class="hotspot-info">
          <div class="hotspot-name">${item.ward} <span class="hotspot-district">${item.district}</span></div>
          <div class="hotspot-metric"><b style="color:#ef4444;">${item.cases} ca</b> mới • Tỷ lệ: ${item.rate.toLocaleString("vi-VN")} /100k</div>
        </div>
      </div>
    `).join("");
  }

  if (listRates && hotspots.sxhTopRates) {
    listRates.innerHTML = hotspots.sxhTopRates.slice(0, 5).map((item, idx) => `
      <div class="hotspot-item">
        <span class="hotspot-rank rank-${idx + 1}">${idx + 1}</span>
        <div class="hotspot-info">
          <div class="hotspot-name">${item.ward} <span class="hotspot-district">${item.district}</span></div>
          <div class="hotspot-metric"><b style="color:#38bdf8;">${item.rate.toLocaleString("vi-VN")}</b> /100k • ${item.cases} ca tích lũy</div>
        </div>
      </div>
    `).join("");
  }
}

// ============================================================================
// ĐIỂM NÓNG VỀ DỊCH BỆNH THEO KHU VỰC (1 TUẦN / 2 TUẦN / 4 TUẦN) CHO LÃNH ĐẠO
// ============================================================================
function getExecutiveHotspotsData(weeksWindow = 1, diseaseFilter = "ALL") {
  const macro = window.CDC_2026_MACRO_DATA;
  if (!macro || !Array.isArray(macro.wards)) return null;

  const endWk = macro.currentReportWeek || 50;
  const startWk = Math.max(1, endWk - weeksWindow + 1);
  const prevEndWk = startWk - 1;
  const prevStartWk = Math.max(1, prevEndWk - weeksWindow + 1);
  const odnAll = state.odnList || (window.ODN_SXH_DATA?.records) || [];
  const coordsMap = window.WARD_COORDS_MAP || {};

  let prevPeriodFocus = 0;
  let centralCases = 0;
  let expandedCases = 0;
  const regionMap = {};
  (EPIDEMIOLOGY_REGIONS || []).forEach(r => {
    regionMap[r.id] = { id: r.id, name: r.shortName || r.name, type: r.type, sxh: 0, tcm: 0, odn: 0, total: 0, focus: 0 };
  });

  const areas = macro.wards.map(w => {
    const ws = w.w_sxh || [];
    const wt = w.w_tcm || [];
    const wo = w.w_odn || [];

    const sxhCount = ws.slice(startWk - 1, endWk).reduce((a, b) => a + (b || 0), 0);
    const tcmCount = wt.slice(startWk - 1, endWk).reduce((a, b) => a + (b || 0), 0);
    const odnCount = wo.slice(startWk - 1, endWk).reduce((a, b) => a + (b || 0), 0);

    if (prevEndWk >= prevStartWk) {
      const pSxh = ws.slice(prevStartWk - 1, prevEndWk).reduce((a, b) => a + (b || 0), 0);
      const pTcm = wt.slice(prevStartWk - 1, prevEndWk).reduce((a, b) => a + (b || 0), 0);
      prevPeriodFocus += diseaseFilter === "SXH" ? pSxh : (diseaseFilter === "TCM" ? pTcm : (pSxh + pTcm));
    }

    const focusCases = diseaseFilter === "SXH" ? sxhCount : (diseaseFilter === "TCM" ? tcmCount : (sxhCount + tcmCount));

    const regId = mapWardDistrictToRegionId(w.district);
    if (regionMap[regId]) {
      regionMap[regId].sxh += sxhCount;
      regionMap[regId].tcm += tcmCount;
      regionMap[regId].odn += odnCount;
      regionMap[regId].total += (sxhCount + tcmCount);
      regionMap[regId].focus += focusCases;
      if (regionMap[regId].type === "central") centralCases += focusCases;
      else expandedCases += focusCases;
    }

    const clusters = odnAll.filter(o => o.ward === w.ward && o.weekNum >= startWk && o.weekNum <= endWk)
      .sort((a, b) => (b.cases || 2) - (a.cases || 2) || (b.weekNum - a.weekNum));

    const coords = (clusters[0] && clusters[0].lat && clusters[0].lng)
      ? [clusters[0].lat, clusters[0].lng]
      : (coordsMap[w.ward] || [16.0544, 108.2022]);

    return {
      ward: w.ward,
      district: w.district,
      sxhCount,
      tcmCount,
      odnCount,
      focusCases,
      totalCases: sxhCount + tcmCount,
      cumSxh: w.sxh_cum || 0,
      rateSxh: w.sxh_rate || 0,
      clusters,
      lat: coords[0],
      lng: coords[1]
    };
  }).filter(a => a.focusCases > 0 || a.clusters.length > 0);

  areas.sort((a, b) => b.focusCases - a.focusCases || b.clusters.length - a.clusters.length);

  const totalFocus = areas.reduce((s, a) => s + a.focusCases, 0);
  const totalSxh = areas.reduce((s, a) => s + a.sxhCount, 0);
  const totalTcm = areas.reduce((s, a) => s + a.tcmCount, 0);
  const totalOdnInWindow = areas.reduce((s, a) => s + a.odnCount, 0);
  const pendingOdnInWindow = odnAll.filter(o => o.weekNum >= startWk && o.weekNum <= endWk && o.status === "PENDING").length;
  const cityRegions = Object.values(regionMap).sort((a, b) => b.focus - a.focus);

  return {
    startWk,
    endWk,
    weeksWindow,
    diseaseFilter,
    areas,
    totalFocus,
    totalSxh,
    totalTcm,
    prevPeriodFocus,
    centralCases,
    expandedCases,
    totalWardsCount: macro.wards.length,
    activeWardsCount: areas.length,
    totalOdnInWindow,
    pendingOdnInWindow,
    cityRegions
  };
}

window.setExecutiveHotspotWindow = function(weeks) {
  state.execHotspotWeeks = [1, 2, 4].includes(Number(weeks)) ? Number(weeks) : 1;
  [1, 2, 4].forEach(w => {
    const btn = document.getElementById("btn-hotwin-" + w);
    if (btn) btn.classList.toggle("active", state.execHotspotWeeks === w);
  });
  renderExecutiveHotspots();
};

window.setExecutiveHotspotDisease = function(grp) {
  state.execHotspotDisease = ["ALL", "SXH", "TCM"].includes(grp) ? grp : "ALL";
  ["ALL", "SXH", "TCM"].forEach(g => {
    const btn = document.getElementById("btn-hotdis-" + g);
    if (btn) btn.classList.toggle("active", state.execHotspotDisease === g);
  });
  renderExecutiveHotspots();
};

function renderExecutiveHotspots() {
  const sumEl = document.getElementById("executive-hotspot-summary");
  const cityEl = document.getElementById("executive-citywide-overview");
  const gridEl = document.getElementById("executive-hotspot-areas");
  if (!sumEl || !gridEl) return;

  const res = getExecutiveHotspotsData(state.execHotspotWeeks || 1, state.execHotspotDisease || "ALL");
  if (!res) return;

  const winLabel = res.weeksWindow === 1
    ? `tuần vừa qua (Tuần ${res.endWk})`
    : `${res.weeksWindow} tuần gần nhất (Tuần ${res.startWk} – ${res.endWk})`;

  const top3 = res.areas.slice(0, 3);
  const top3Sentence = top3.map(a => `<b>${a.ward}</b> (${a.focusCases.toLocaleString("vi-VN")} ca)`).join(", ");

  sumEl.innerHTML = `
    <div style="display:flex; align-items:flex-start; gap:0.65rem; flex-wrap:wrap; justify-content:space-between;">
      <div style="flex:1; min-width:250px;">
        <div class="exec-summary-heading" style="font-weight:700; font-size:0.84rem; color:var(--text-main); margin-bottom:3px;">
          <i class="fa-solid fa-bullhorn" style="color:#f97316; margin-right:5px;"></i>
          Tóm tắt nhanh cho Lãnh đạo • ${winLabel}
        </div>
        <div style="font-size:0.78rem; line-height:1.5; color:var(--text-muted);">
          Toàn địa bàn ghi nhận <b style="color:#ea580c;">${res.totalSxh.toLocaleString("vi-VN")} ca SXHD</b> và
          <b class="trend-yellow">${res.totalTcm.toLocaleString("vi-VN")} ca TCM</b>.
          Các khu vực tập trung ca mắc cao nhất gồm: ${top3Sentence || "Chưa có điểm nóng đáng kể"}.
          <span style="color:#38bdf8;">(Ấn vào từng khu vực bên dưới để xem chi tiết cụm đường phố / tổ dân phố và định hướng chỉ đạo)</span>
        </div>
      </div>
    </div>
  `;

  if (cityEl) {
    const diff = res.totalFocus - (res.prevPeriodFocus || 0);
    const diffPct = res.prevPeriodFocus > 0 ? Math.round((diff / res.prevPeriodFocus) * 100) : 0;
    const diffHtml = res.prevPeriodFocus > 0
      ? `<span class="${diff >= 0 ? 'trend-red' : 'trend-emerald'}" style="font-weight:700;">${diff >= 0 ? '▲ +' : '▼ '}${diffPct}%</span> so với kỳ trước (${res.prevPeriodFocus.toLocaleString("vi-VN")} ca)`
      : `Kỳ đầu năm báo cáo`;
    const covPct = res.totalWardsCount > 0 ? Math.round((res.activeWardsCount / res.totalWardsCount) * 100) : 0;
    const centPct = res.totalFocus > 0 ? Math.round((res.centralCases / res.totalFocus) * 100) : 0;
    const expPct = 100 - centPct;
    const maxReg = res.cityRegions.length > 0 ? Math.max(...res.cityRegions.map(r => r.focus), 1) : 1;

    cityEl.innerHTML = `
      <div class="citywide-header-row">
        <div>
          <span class="citywide-badge"><i class="fa-solid fa-city"></i> BỨC TRANH TOÀN THÀNH PHỐ ĐÀ NẴNG</span>
          <span class="citywide-sub">Tổng hợp toàn 15 khu vực (${res.totalWardsCount} Xã/Phường) trong ${winLabel}</span>
        </div>
      </div>
      <div class="citywide-metrics-row">
        <div class="citywide-stat-card">
          <div class="cw-stat-lbl">Tổng ca Toàn TP (${res.weeksWindow === 1 ? '1 Tuần' : res.weeksWindow + ' Tuần'})</div>
          <div class="cw-stat-val">${res.totalFocus.toLocaleString("vi-VN")} <small>ca</small></div>
          <div class="cw-stat-sub">${diffHtml}</div>
        </div>
        <div class="citywide-stat-card">
          <div class="cw-stat-lbl">Độ phủ địa bàn có ca</div>
          <div class="cw-stat-val" style="color:#38bdf8;">${res.activeWardsCount}/${res.totalWardsCount} <small>(${covPct}%)</small></div>
          <div class="cw-stat-sub">Xã/Phường ghi nhận ca mới trong kỳ</div>
        </div>
        <div class="citywide-stat-card">
          <div class="cw-stat-lbl">Trung tâm vs Mở rộng</div>
          <div class="cw-stat-val" style="font-size:1.05rem;">${centPct}% TT • ${expPct}% MR</div>
          <div class="cw-split-bar"><span style="width:${centPct}%; background:#f97316;"></span><span style="width:${expPct}%; background:#38bdf8;"></span></div>
          <div class="cw-stat-sub">Trung tâm: ${res.centralCases.toLocaleString("vi-VN")} • Mở rộng: ${res.expandedCases.toLocaleString("vi-VN")} ca</div>
        </div>
        <div class="citywide-stat-card">
          <div class="cw-stat-lbl">Ổ dịch nhỏ (ODN SXH) trong kỳ</div>
          <div class="cw-stat-val" style="color:#f43f5e;">${res.totalOdnInWindow.toLocaleString("vi-VN")} <small>ổ</small></div>
          <div class="cw-stat-sub">${res.pendingOdnInWindow > 0 ? `<b style="color:#ef4444;">${res.pendingOdnInWindow} ổ chưa xử lý</b> cần đôn đốc` : 'Đang giám sát & xử lý kịp thời'}</div>
        </div>
      </div>
      <div class="citywide-regions-wrap">
        <div class="cw-regions-title"><i class="fa-solid fa-bars-progress"></i> Phân bố ca mắc Toàn TP theo 15 Khu vực (${winLabel}):</div>
        <div class="cw-regions-grid">
          ${res.cityRegions.map(r => {
            const pct = Math.min(100, Math.max(4, Math.round((r.focus / maxReg) * 100)));
            const barColor = r.focus >= maxReg * 0.65 ? "#ef4444" : (r.focus >= maxReg * 0.35 ? "#f97316" : "#38bdf8");
            return `
              <div class="cw-reg-item">
                <div class="cw-reg-top">
                  <span class="cw-reg-name">${r.name}</span>
                  <span class="cw-reg-val"><b>${r.focus.toLocaleString("vi-VN")}</b> ca <small>(${r.sxh} SXH, ${r.tcm} TCM)</small></span>
                </div>
                <div class="cw-reg-bar"><div style="width:${pct}%; background:${barColor};"></div></div>
              </div>
            `;
          }).join("")}
        </div>
      </div>
    `;
  }

  const allHotAreas = res.areas.slice(0, 18);
  const showAllHot = Boolean(state.expandedLists?.hotspotsAreas);
  const topAreas = showAllHot ? allHotAreas : allHotAreas.slice(0, 6);
  if (topAreas.length === 0) {
    gridEl.innerHTML = `<div style="grid-column:1/-1; padding:0.75rem; color:var(--text-muted); font-size:0.8rem;">Không ghi nhận điểm nóng mới trong khung thời gian đã chọn.</div>`;
    renderListExpandBar("executive-hotspot-expand-bar", "hotspotsAreas", 0, 0, "khu vực điểm nóng");
    return;
  }

  gridEl.innerHTML = topAreas.map((a, idx) => {
    const levelCls = idx < 3 ? "exec-hot-critical" : (idx < 6 ? "exec-hot-high" : "exec-hot-watch");
    const levelLabel = idx < 3 ? "Báo động đỏ" : (idx < 6 ? "Nguy cơ cao" : "Cần theo dõi");
    const sampleCluster = a.clusters[0];
    const clusterSentence = sampleCluster
      ? `Khu vực <b>${sampleCluster.tdp}</b> có <b>${String(sampleCluster.cases || 2).padStart(2, "0")} ca SXHD</b>`
      : `Ghi nhận rải rác tại <b>${a.ward}</b>`;

    const safeWard = a.ward.replace(/'/g, "\\'");
    return `
      <div class="exec-hotspot-card ${levelCls}" onclick="openExecutiveHotspotDetail('${safeWard}')" role="button" tabindex="0">
        <div class="exec-hc-top">
          <span class="exec-hc-rank">#${idx + 1}</span>
          <div style="flex:1; min-width:0;">
            <div class="exec-hc-ward">${a.ward}</div>
            <div class="exec-hc-dist">Khu vực ${a.district}</div>
          </div>
          <span class="exec-hc-badge">${levelLabel}</span>
        </div>
        <div class="exec-hc-nums">
          <span><b style="color:#ea580c;">${a.sxhCount.toLocaleString("vi-VN")}</b> ca SXH</span>
          <span><b class="trend-yellow">${a.tcmCount.toLocaleString("vi-VN")}</b> ca TCM</span>
          <span><b>${a.odnCount}</b> ODN</span>
        </div>
        <div class="exec-hc-example">
          <i class="fa-solid fa-location-dot" style="color:#ef4444;"></i>
          <span>${clusterSentence} trong ${res.weeksWindow === 1 ? "tuần qua" : (res.weeksWindow + " tuần qua")}.</span>
        </div>
        <div class="exec-hc-cta">Xem chi tiết khu vực &amp; chỉ đạo <i class="fa-solid fa-arrow-right"></i></div>
      </div>
    `;
  }).join("");

  renderListExpandBar("executive-hotspot-expand-bar", "hotspotsAreas", topAreas.length, allHotAreas.length, "khu vực điểm nóng");
}

window.openExecutiveHotspotDetail = function(wardName) {
  const res = getExecutiveHotspotsData(state.execHotspotWeeks || 1, state.execHotspotDisease || "ALL");
  if (!res) return;
  const area = res.areas.find(a => a.ward === wardName);
  if (!area) return;

  state.selectedExecHotspot = area;
  const modal = document.getElementById("modal-executive-hotspot");
  const titleEl = document.getElementById("exec-modal-title");
  const bodyEl = document.getElementById("exec-modal-body");
  if (!modal || !bodyEl) return;

  const winTxt = res.weeksWindow === 1
    ? `tuần vừa qua (Tuần ${res.endWk})`
    : `${res.weeksWindow} tuần qua (Tuần ${res.startWk} – ${res.endWk})`;

  if (titleEl) titleEl.innerText = `Điểm nóng: ${area.ward} (${area.district})`;

  const pendingCnt = area.clusters.filter(c => c.status === "PENDING").length;
  const done1Cnt = area.clusters.filter(c => c.status === "DONE_1").length;

  let clusterItemsHtml = "";
  if (area.clusters.length > 0) {
    clusterItemsHtml = area.clusters.slice(0, 12).map(c => {
      const stTxt = c.status === "PENDING" ? '<span class="exec-st-red">Chưa xử lý</span>'
        : (c.status === "DONE_1" ? '<span class="exec-st-amber">Đã xử lý Lần 1</span>' : '<span class="exec-st-green">Đã xử lý đủ 2 lần</span>');
      return `
        <div class="exec-detail-row">
          <div>
            <b>Khu vực ${c.tdp || "Tổ dân phố thuộc " + area.ward}</b> có
            <b style="color:#fb923c;">${String(c.cases || 2).padStart(2, "0")} ca SXHD</b> trong ${winTxt}
            <div style="font-size:0.72rem; color:var(--text-muted); margin-top:2px;">
              Phát hiện: ${c.detectDate || "Trong kỳ báo cáo"} (${c.week || "2026"}) • ${stTxt}
            </div>
          </div>
        </div>
      `;
    }).join("");
  } else {
    clusterItemsHtml = `<div class="exec-detail-row">Ghi nhận <b>${area.sxhCount} ca SXHD</b> và <b>${area.tcmCount} ca TCM</b> phân bố rải rác trên địa bàn ${area.ward} trong ${winTxt}.</div>`;
  }

  const directiveText = pendingCnt > 0
    ? `Ưu tiên chỉ đạo UBND ${area.ward} và Trạm Y tế xử lý ngay <b>${pendingCnt} ổ dịch nhỏ chưa xử lý</b>; huy động lực lượng ra quân diệt lăng quăng/bọ gậy toàn tổ dân phố có ca mắc.`
    : (area.sxhCount >= 20
      ? `Chỉ đạo UBND ${area.ward} duy trì tổng vệ sinh môi trường hàng tuần tại các khu dân cư đông người, giám sát chặt ${done1Cnt} ổ đang chờ xử lý lần 2.`
      : `Tiếp tục truyền thông người dân lật úp dụng cụ chứa nước, theo dõi sát tình hình ca TCM tại các trường mầm non trên địa bàn.`);

  bodyEl.innerHTML = `
    <div style="display:grid; grid-template-columns:repeat(3, minmax(0,1fr)); gap:0.65rem; margin-bottom:1rem;">
      <div style="padding:0.7rem; border-radius:10px; background:rgba(249,115,22,0.12); border:1px solid rgba(249,115,22,0.35); text-align:center;">
        <div style="font-size:0.7rem; color:var(--text-muted);">Ca SXH (${winTxt})</div>
        <div class="exec-modal-sxh-val" style="font-size:1.35rem; font-weight:800; color:#fb923c;">${area.sxhCount.toLocaleString("vi-VN")}</div>
      </div>
      <div style="padding:0.7rem; border-radius:10px; background:rgba(250,204,21,0.12); border:1px solid rgba(250,204,21,0.35); text-align:center;">
        <div style="font-size:0.7rem; color:var(--text-muted);">Ca TCM (${winTxt})</div>
        <div class="exec-modal-tcm-val trend-yellow" style="font-size:1.35rem; font-weight:800;">${area.tcmCount.toLocaleString("vi-VN")}</div>
      </div>
      <div style="padding:0.7rem; border-radius:10px; background:rgba(239,68,68,0.12); border:1px solid rgba(239,68,68,0.35); text-align:center;">
        <div style="font-size:0.7rem; color:var(--text-muted);">Ổ dịch nhỏ SXH</div>
        <div class="exec-modal-odn-val" style="font-size:1.35rem; font-weight:800; color:#ef4444;">${area.clusters.length || area.odnCount}</div>
      </div>
    </div>

    <div style="font-size:0.8rem; font-weight:700; margin-bottom:0.5rem; color:#38bdf8;">
      <i class="fa-solid fa-map-pin"></i> Các điểm / khu vực ghi nhận ca mắc nổi bật trong ${winTxt}:
    </div>
    <div style="display:flex; flex-direction:column; gap:0.45rem; margin-bottom:1rem;">
      ${clusterItemsHtml}
    </div>

    <div style="padding:0.75rem 0.9rem; border-radius:10px; background:rgba(16,185,129,0.12); border:1px solid rgba(16,185,129,0.35); font-size:0.78rem; line-height:1.5;">
      <div style="font-weight:700; color:#10b981; margin-bottom:2px;">
        <i class="fa-solid fa-clipboard-check"></i> Đề xuất nội dung Lãnh đạo chỉ đạo:
      </div>
      ${directiveText}
    </div>
  `;

  modal.classList.add("active");
};

window.closeExecutiveHotspotModal = function() {
  const modal = document.getElementById("modal-executive-hotspot");
  if (modal) modal.classList.remove("active");
};

window.focusHotspotOnGoogleMap = function() {
  const area = state.selectedExecHotspot;
  closeExecutiveHotspotModal();
  if (!area) return;

  const isAuth = window.authService && window.authService.isAuthenticated();
  if (!isAuth) {
    if (typeof showNotification === "function") {
      showNotification(`Khu vực ${area.ward}: Vui lòng đăng nhập tài khoản TYT/UBND/CDC để mở bản đồ chi tiết Google Maps.`, "info");
    }
    if (typeof openLoginModal === "function") openLoginModal();
    return;
  }

  if (typeof switchMainView === "function") switchMainView("map");
  if (typeof setSidebarMapMode === "function") setSidebarMapMode("odn");
  const wardSel = document.getElementById("odn-filter-ward");
  if (wardSel && (!window.authService?.getUserScopeWard() || window.authService.getUserScopeWard() === "ALL")) {
    wardSel.value = area.ward;
    state.odnFilterWard = area.ward;
    applyOdnFilters();
  }
  setTimeout(() => {
    if (map) {
      map.invalidateSize();
      map.setView([area.lat, area.lng], 14, { animate: true });
    }
  }, 220);
};

// ============================================================================
// DANH MỤC 15 KHU VỰC ĐỊA BÀN TOÀN THÀNH PHỐ & VÙNG MỞ RỘNG (94 TRẠM Y TẾ)
// ============================================================================
const EPIDEMIOLOGY_REGIONS = [
  {
    id: "lienchieu",
    name: "Quận Liên Chiểu",
    shortName: "Liên Chiểu",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["liên chiểu", "hòa khánh", "hòa minh", "hải vân", "hòa hiệp"]
  },
  {
    id: "thanhkhe",
    name: "Quận Thanh Khê",
    shortName: "Thanh Khê",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["thanh khê", "an khê", "tam thuận", "xuân hà", "tân chính", "chính gián", "vĩnh trung", "thạc gián"]
  },
  {
    id: "dienban",
    name: "Thị xã Điện Bàn",
    shortName: "TX. Điện Bàn",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["điện bàn", "gò nổi", "vĩnh điện", "điện ngọc", "điện nam", "điện dương", "điện tiến", "điện hồng", "điện thọ", "điện phước", "điện an", "điện trung", "điện quang", "điện phong", "điện minh", "điện phương"]
  },
  {
    id: "duyxuyen",
    name: "Huyện Duy Xuyên",
    shortName: "H. Duy Xuyên",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["duy xuyên", "nam phước", "duy nghĩa", "thu bồn", "xuân phú", "duy hải", "duy vinh", "duy phước", "duy thành", "duy trung", "duy sơn", "duy trinh", "duy châu", "duy hòa", "duy tân", "duy phú"]
  },
  {
    id: "thangbinh",
    name: "Huyện Thăng Bình",
    shortName: "H. Thăng Bình",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["thăng bình", "thăng an", "thăng điền", "thăng trường", "thăng phú", "an thắng", "đồng dương", "thạnh bình", "hà lam", "bình minh", "bình đào", "bình triều", "bình giang", "bình phục", "bình nguyên", "bình tú", "bình sa", "bình hải", "bình quế", "bình phú", "bình định", "bình quý", "bình chánh", "bình trung", "bình an", "bình nam"]
  },
  {
    id: "tamky_nuithanh",
    name: "TP. Tam Kỳ & Núi Thành",
    shortName: "Tam Kỳ - Núi Thành",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["tam kỳ", "hương trà", "bàn thạch", "chiên đàn", "an mỹ", "an xuân", "an sơn", "hòa hương", "phước hòa", "an phú", "trường xuân", "tân thạnh", "núi thành", "tam xuân", "tam anh", "tam mỹ", "tam hải", "tam quang", "tam nghĩa", "tam hiệp", "tam giang", "tam hòa", "tam tiến", "tây hồ", "quảng phú", "phú ninh"]
  },
  {
    id: "camle",
    name: "Quận Cẩm Lệ",
    shortName: "Cẩm Lệ",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["cẩm lệ", "hòa xuân", "khuê trung", "hòa thọ", "hòa phát", "hòa an"]
  },
  {
    id: "sontra",
    name: "Quận Sơn Trà",
    shortName: "Sơn Trà",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["sơn trà", "an hải", "phước mỹ", "nại hiên đông", "thọ quang", "mân thái"]
  },
  {
    id: "hoian",
    name: "TP. Hội An",
    shortName: "TP. Hội An",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["hội an", "minh an", "cẩm phô", "sơn phong", "thanh hà", "cẩm châu", "cẩm an", "cửa đại", "cẩm hà", "cẩm thanh", "cẩm kim", "tân hiệp", "cù lao chàm"]
  },
  {
    id: "nguhanhson",
    name: "Quận Ngũ Hành Sơn",
    shortName: "Ngũ Hành Sơn",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["ngũ hành sơn", "hòa hải", "hòa quý", "khuê mỹ", "mỹ an"]
  },
  {
    id: "haichau",
    name: "Quận Hải Châu",
    shortName: "Hải Châu",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["hải châu", "hòa cường", "thạch thang", "thuận phước", "thanh bình", "bình hiên", "bình thuận", "nam dương", "phước ninh"]
  },
  {
    id: "hoavang",
    name: "Huyện Hòa Vang",
    shortName: "Hòa Vang",
    type: "central",
    badgeText: "Trung tâm TP",
    kw: ["hòa vang", "hòa tiến", "bà nà", "hòa châu", "hòa phước", "hòa khương", "hòa nhơn", "hòa phong", "hòa sơn", "hòa ninh", "hòa liên", "hòa bắc", "hòa phú"]
  },
  {
    id: "queson",
    name: "Huyện Quế Sơn & Nông Sơn",
    shortName: "Quế Sơn - Nông Sơn",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["quế sơn", "quế phước", "nông sơn", "đông phú", "hương an", "quế xuân", "quế phú", "quế hiệp", "quế thuận", "quế mỹ", "quế châu", "quế phong", "quế long", "quế lộc", "quế trung", "ninh phước", "phước ninh"]
  },
  {
    id: "dailoc",
    name: "Huyện Đại Lộc",
    shortName: "H. Đại Lộc",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["đại lộc", "vu gia", "hà nha", "thượng đức", "ái nghĩa", "đại hiệp", "đại nghĩa", "đại an", "đại hòa", "đại phước", "đại quang", "đại đồng", "đại hồng", "đại phong", "đại tân", "đại thắng", "đại chánh", "đại thạnh", "đại cường", "đại minh", "đại lãnh", "đại hưng", "đại sơn"]
  },
  {
    id: "other_expanded",
    name: "Địa Bàn Miền Núi & Lân Cận",
    shortName: "Miền núi & Khác",
    type: "expanded",
    badgeText: "Mở rộng - Sáp nhập",
    kw: ["tiên phước", "thạnh mỹ", "nam giang", "đông giang", "tây giang", "phước sơn", "hiệp đức", "bắc trà my", "nam trà my", "trà my", "khâm đức", "la dêê", "hoàng sa", "bình chương", "bình sơn", "lãnh ngọc", "phú thuận", "sơn cẩm hà", "bến giằng", "vạn tường", "việt an", "trà đốc", "trà leng"]
  }
];
window.EPIDEMIOLOGY_REGIONS = EPIDEMIOLOGY_REGIONS;

function mapWardDistrictToRegionId(districtStr) {
  const d = (districtStr || "").trim().toLowerCase().replace(/\s+/g, " ");
  if (/hải châu/i.test(d)) return "haichau";
  if (/thanh khê/i.test(d)) return "thanhkhe";
  if (/sơn trà/i.test(d)) return "sontra";
  if (/ngũ hành sơn/i.test(d)) return "nguhanhson";
  if (/liên chiểu/i.test(d)) return "lienchieu";
  if (/cẩm\s*lệ/i.test(d)) return "camle";
  if (/hòa vang/i.test(d)) return "hoavang";
  if (/điện bàn/i.test(d)) return "dienban";
  if (/hội an/i.test(d)) return "hoian";
  if (/duy xuyên/i.test(d)) return "duyxuyen";
  if (/thăng bình/i.test(d)) return "thangbinh";
  if (/tam kỳ|núi thành|phú ninh/i.test(d)) return "tamky_nuithanh";
  if (/quế sơn|nông sơn/i.test(d)) return "queson";
  if (/đại lộc/i.test(d)) return "dailoc";
  return "other_expanded";
}

function updateGuestDistrictsAnalysisFromMacro(macro) {
  const stats = EPIDEMIOLOGY_REGIONS.map(r => ({
    id: r.id,
    name: r.name,
    shortName: r.shortName,
    type: r.type,
    badgeText: r.badgeText,
    sxh: 0,
    tcm: 0,
    cum: 0,
    other: 0,
    total: 0,
    pop: 0
  }));

  const statsMap = {};
  stats.forEach(st => statsMap[st.id] = st);

  const wards = macro.wards || [];
  wards.forEach(w => {
    const regId = mapWardDistrictToRegionId(w.district);
    const target = statsMap[regId] || statsMap["other_expanded"];
    if (target) {
      target.sxh += (w.sxh_cum || 0);
      target.tcm += (w.tcm_cum || 0);
      target.total += (w.total_cum || 0);
      target.pop += (w.pop || 0);
    }
  });

  state.guestRegionStats = stats;
  state.guestTotalCases = macro.kpis?.totalCases2026 || 19739;
  renderGuestDistrictsView();
}

function updateGuestDistrictsAnalysis(cases, total) {
  const stats = EPIDEMIOLOGY_REGIONS.map(r => ({
    id: r.id,
    name: r.name,
    shortName: r.shortName,
    type: r.type,
    badgeText: r.badgeText,
    kw: r.kw,
    sxh: 0,
    tcm: 0,
    cum: 0,
    other: 0,
    total: 0,
    pop: 0
  }));

  const otherRegionIndex = stats.length - 1;

  cases.forEach(c => {
    const w = (c.w || "").toLowerCase();
    let matched = false;
    for (let i = 0; i < stats.length - 1; i++) {
      if (stats[i].kw.some(k => w.includes(k))) {
        stats[i].total++;
        if (c.grp === "SXH") stats[i].sxh++;
        else if (c.grp === "TCM") stats[i].tcm++;
        else if (c.grp === "CUM") stats[i].cum++;
        else stats[i].other++;
        matched = true;
        break;
      }
    }
    if (!matched) {
      stats[otherRegionIndex].total++;
      if (c.grp === "SXH") stats[otherRegionIndex].sxh++;
      else if (c.grp === "TCM") stats[otherRegionIndex].tcm++;
      else if (c.grp === "CUM") stats[otherRegionIndex].cum++;
      else stats[otherRegionIndex].other++;
    }
  });

  state.guestRegionStats = stats;
  state.guestTotalCases = total;
  renderGuestDistrictsView();
}

window.setGuestDistrictFilter = function(filterType) {
  state.guestDistrictFilter = filterType || "all";
  ["all", "central", "expanded"].forEach(t => {
    const btn = document.getElementById("btn-dtab-" + t);
    if (btn) {
      if (t === state.guestDistrictFilter) btn.classList.add("active");
      else btn.classList.remove("active");
    }
  });
  renderGuestDistrictsView();
};

function renderGuestDistrictsView() {
  if (!state.guestRegionStats || state.guestRegionStats.length === 0) return;
  const filter = state.guestDistrictFilter || "all";
  const total = state.guestTotalCases || state.rawCases.length;

  let filtered = state.guestRegionStats.slice();
  if (filter === "central") {
    filtered = filtered.filter(r => r.type === "central");
  } else if (filter === "expanded") {
    filtered = filtered.filter(r => r.type === "expanded");
  }

  // Sắp xếp giảm dần theo tổng ca bệnh
  filtered.sort((a, b) => b.total - a.total);

  // 1. Cập nhật Biểu đồ Thanh ngang Xếp chồng
  if (state.guestCharts && state.guestCharts.districts) {
    state.guestCharts.districts.data.labels = filtered.map(d => d.shortName);
    state.guestCharts.districts.data.datasets[0].data = filtered.map(d => d.sxh);
    state.guestCharts.districts.data.datasets[1].data = filtered.map(d => d.tcm);
    state.guestCharts.districts.data.datasets[2].data = filtered.map(d => d.other || 0);
    state.guestCharts.districts.update("none");
  }

  // 2. Cập nhật Thẻ Cảnh báo Nguy cơ (Heatmap Risk Tiles)
  renderGuestRiskTiles(filtered);

  // 3. Cập nhật Bảng Thống kê Chi tiết
  renderGuestDistrictTable(filtered, total);
}

function renderGuestRiskTiles(stats) {
  const container = document.getElementById("guest-risk-district-grid");
  if (!container) return;

  const maxCases = stats.length > 0 ? Math.max(...stats.map(s => s.total)) : 1;
  const showAllRisk = Boolean(state.expandedLists?.districtsRisk);
  const visibleStats = showAllRisk ? stats : stats.slice(0, 6);

  let html = "";
  visibleStats.forEach(st => {
    let riskClass = "risk-safe";
    let badgeClass = "badge-safe";
    let badgeText = "Kiểm soát tốt";
    let barColor = "#10b981";

    if (st.total >= 2000 || st.sxh >= 1200) {
      riskClass = "risk-high";
      badgeClass = "badge-high";
      badgeText = "Nguy cơ rất cao";
      barColor = "#ef4444";
    } else if (st.total >= 1500 || st.sxh >= 800) {
      riskClass = "risk-high";
      badgeClass = "badge-high";
      badgeText = "Nguy cơ cao";
      barColor = "#f97316";
    } else if (st.total >= 1000 || st.sxh >= 400) {
      riskClass = "risk-med";
      badgeClass = "badge-med";
      badgeText = "Theo dõi chặt";
      barColor = "#eab308";
    }

    const pctBar = Math.min(100, Math.max(12, Math.round((st.total / maxCases) * 100)));
    const rateText = st.pop > 0 ? ((st.total / st.pop) * 100000).toFixed(1) + " /100k" : "";
    const typeBadge = st.type === "central" 
      ? '<span style="font-size:0.65rem; padding:0.1rem 0.35rem; border-radius:4px; background:rgba(56,189,248,0.15); color:#38bdf8; border:1px solid rgba(56,189,248,0.3); margin-left:0.35rem;">Trung tâm</span>'
      : '<span style="font-size:0.65rem; padding:0.1rem 0.35rem; border-radius:4px; background:rgba(168,85,247,0.15); color:#c084fc; border:1px solid rgba(168,85,247,0.3); margin-left:0.35rem;">Mở rộng</span>';

    html += `
      <div class="district-risk-card ${riskClass}">
        <div class="d-risk-header" style="display:flex; justify-content:space-between; align-items:center;">
          <div style="display:flex; align-items:center; gap:0.25rem;">
            <span class="d-name" style="font-weight:600; font-size:0.82rem;">${st.name}</span>
            ${typeBadge}
          </div>
          <span class="d-badge ${badgeClass}" style="font-size:0.68rem; padding:0.15rem 0.45rem;">${badgeText}</span>
        </div>
        <div class="d-numbers" style="display:flex; justify-content:space-between; font-size:0.75rem; margin-top:0.25rem;">
          <div><b style="font-size:0.88rem;">${st.total.toLocaleString('vi-VN')}</b> ca bệnh ${rateText ? `<small style="color:var(--text-dim); margin-left:4px;">(${rateText})</small>` : ''}</div>
          <div class="d-sub" style="font-size:0.7rem;">SXH: <b style="color:var(--accent-orange);">${st.sxh.toLocaleString('vi-VN')}</b> | TCM: <b class="val-tcm" style="color:var(--accent-yellow);">${st.tcm.toLocaleString('vi-VN')}</b></div>
        </div>
        <div class="d-bar" style="height:5px; border-radius:3px; overflow:hidden; margin-top:0.25rem;">
          <div style="width:${pctBar}%; height:100%; background:${barColor}; border-radius:3px;"></div>
        </div>
      </div>
    `;
  });

  container.innerHTML = html;
  renderListExpandBar("risk-grid-expand-bar", "districtsRisk", visibleStats.length, stats.length, "khu vực");
}

function renderGuestDistrictTable(stats, total) {
  const tbody = document.getElementById("guest-districts-table-body");
  if (!tbody) return;

  let totalSxh = 0;
  let totalTcm = 0;
  let totalCum = 0;
  let totalOther = 0;
  let totalFiltered = 0;

  stats.forEach(st => {
    totalSxh += st.sxh;
    totalTcm += st.tcm;
    totalCum += st.cum;
    totalOther += st.other;
    totalFiltered += st.total;
  });

  const showAllTbl = Boolean(state.expandedLists?.districtsTable);
  const visibleStats = showAllTbl ? stats : stats.slice(0, 6);

  let html = "";
  visibleStats.forEach(st => {
    const pct = total > 0 ? ((st.total / total) * 100).toFixed(1) : "0.0";
    let badgeClass = "badge-safe";
    let badgeText = "Kiểm soát tốt";

    if (st.total >= 2000 || st.sxh >= 1200) {
      badgeClass = "badge-danger";
      badgeText = "Nguy cơ rất cao";
    } else if (st.total >= 1500 || st.sxh >= 800) {
      badgeClass = "badge-danger";
      badgeText = "Nguy cơ cao";
    } else if (st.total >= 1000 || st.sxh >= 400) {
      badgeClass = "badge-warning";
      badgeText = "Theo dõi chặt";
    }

    const typeBadge = st.type === "central" 
      ? '<span style="font-size:0.68rem; padding:0.15rem 0.45rem; border-radius:4px; background:rgba(56,189,248,0.15); color:var(--accent-cyan); border:1px solid rgba(56,189,248,0.3); white-space:nowrap;"><i class="fa-solid fa-city"></i> Trung tâm TP</span>'
      : '<span style="font-size:0.68rem; padding:0.15rem 0.45rem; border-radius:4px; background:rgba(168,85,247,0.15); color:var(--accent-purple); border:1px solid rgba(168,85,247,0.3); white-space:nowrap;"><i class="fa-solid fa-map-pin"></i> Mở rộng - Sáp nhập</span>';

    html += `
      <tr>
        <td class="td-district-name" style="font-weight:600;">
          <i class="fa-solid fa-location-dot" style="color:var(--accent-cyan); margin-right:6px;"></i>
          ${st.name}
        </td>
        <td style="text-align:center;">${typeBadge}</td>
        <td class="td-sxh" style="text-align:right; color:var(--accent-orange); font-weight:600;">${st.sxh.toLocaleString('vi-VN')}</td>
        <td class="td-tcm" style="text-align:right; color:var(--accent-yellow); font-weight:600;">${st.tcm.toLocaleString('vi-VN')}</td>
        <td class="td-cum" style="text-align:right; color:var(--accent-cyan);">${(st.cum || 0).toLocaleString('vi-VN')}</td>
        <td class="td-other" style="text-align:right; color:var(--accent-purple);">${(st.other || 0).toLocaleString('vi-VN')}</td>
        <td class="td-total-cases" style="text-align:right; font-weight:700;">${st.total.toLocaleString('vi-VN')}</td>
        <td style="text-align:center;">
          <div style="display:flex; align-items:center; gap:6px; justify-content:center;">
            <div style="width:70px; height:6px; background:var(--border-color); border-radius:3px; overflow:hidden;">
              <div style="width:${Math.min(parseFloat(pct) * 5, 100)}%; height:100%; background:var(--accent-cyan);"></div>
            </div>
            <span style="font-size:0.72rem; color:var(--text-muted); min-width:32px;">${pct}%</span>
          </div>
        </td>
        <td style="text-align:center;">
          <span class="status-badge ${badgeClass}">${badgeText}</span>
        </td>
      </tr>
    `;
  });

  // Hàng tổng kết nếu hiển thị toàn bộ
  const filter = state.guestDistrictFilter || "all";
  if (filter === "all") {
    html += `
      <tr class="table-summary-row" style="font-weight:700;">
        <td style="color:var(--accent-cyan);">
          <i class="fa-solid fa-calculator" style="margin-right:6px;"></i> TỔNG CỘNG TOÀN ĐỊA BÀN
        </td>
        <td style="text-align:center;">
          <span style="font-size:0.68rem; padding:0.15rem 0.45rem; border-radius:4px; background:rgba(56,189,248,0.15); color:var(--accent-cyan); border:1px solid rgba(56,189,248,0.4);">
            15 Khu vực (94 TYT)
          </span>
        </td>
        <td class="sum-sxh" style="text-align:right; color:var(--accent-orange);">${totalSxh.toLocaleString('vi-VN')}</td>
        <td class="sum-tcm" style="text-align:right; color:var(--accent-yellow);">${totalTcm.toLocaleString('vi-VN')}</td>
        <td class="sum-cum" style="text-align:right; color:var(--accent-cyan);">${totalCum.toLocaleString('vi-VN')}</td>
        <td class="sum-other" style="text-align:right; color:var(--accent-purple);">${totalOther.toLocaleString('vi-VN')}</td>
        <td class="sum-total" style="text-align:right; color:var(--accent-cyan); font-size:0.92rem;">${totalFiltered.toLocaleString('vi-VN')}</td>
        <td style="text-align:center; color:var(--accent-cyan);">100.0%</td>
        <td style="text-align:center;">
          <span class="status-badge badge-warning" style="background:rgba(56,189,248,0.15); color:var(--accent-cyan); border-color:rgba(56,189,248,0.4);">
            Toàn hệ thống
          </span>
        </td>
      </tr>
    `;
  }

  tbody.innerHTML = html;
  renderListExpandBar("districts-table-expand-bar", "districtsTable", visibleStats.length, stats.length, "địa bàn");
}

// ============================================================================
// ĐIỀU PHỐI CHẾ ĐỘ HIỂN THỊ: GUEST DASHBOARD VS AUTHENTICATED GIS MAP
// ============================================================================
// ============================================================================
// BẢN ĐỒ GIS TRỰC TUYẾN CÔNG KHAI TRÊN TRANG CHỦ & TƯƠNG TÁC PORTAL
// ============================================================================
function mountGisMapContainer(targetMode) {
  const mapEl = document.getElementById("map");
  const layerControl = document.getElementById("gis-layer-control");
  const mapLegend = document.getElementById("gis-map-legend");
  const timeDock = document.getElementById("gis-time-dock");
  const homeSlot = document.getElementById("home-map-slot");
  const fullContainer = document.querySelector("main.map-container");

  if (!mapEl) return;

  if (targetMode === "home" && homeSlot) {
    if (mapEl.parentElement !== homeSlot) homeSlot.appendChild(mapEl);
    if (layerControl && layerControl.parentElement !== homeSlot) homeSlot.appendChild(layerControl);
    if (mapLegend && mapLegend.parentElement !== homeSlot) homeSlot.appendChild(mapLegend);
    let fsFloat = document.getElementById("btn-home-gis-fullscreen");
    if (!fsFloat) {
      fsFloat = document.createElement("button");
      fsFloat.type = "button";
      fsFloat.id = "btn-home-gis-fullscreen";
      fsFloat.className = "home-map-fs-float";
      fsFloat.title = "Mở rộng Bản đồ GIS toàn màn hình";
      fsFloat.onclick = () => toggleHomeGisFullscreen();
      fsFloat.innerHTML = `<i class="fa-solid fa-expand"></i> <span>Toàn màn hình</span>`;
    }
    if (fsFloat.parentElement !== homeSlot) homeSlot.appendChild(fsFloat);
    fsFloat.style.display = "inline-flex";
    mapEl.style.display = "block";
    if (layerControl) layerControl.style.display = "block";
    if (mapLegend) mapLegend.style.display = "block";
    if (timeDock) timeDock.style.display = "none";
  } else if (fullContainer) {
    const fsFloat = document.getElementById("btn-home-gis-fullscreen");
    if (fsFloat) fsFloat.style.display = "none";
    if (mapEl.parentElement !== fullContainer) fullContainer.appendChild(mapEl);
    if (layerControl && layerControl.parentElement !== fullContainer) fullContainer.appendChild(layerControl);
    if (mapLegend && mapLegend.parentElement !== fullContainer) fullContainer.appendChild(mapLegend);
    if (timeDock && timeDock.parentElement !== fullContainer) fullContainer.appendChild(timeDock);
    mapEl.style.display = "block";
    if (layerControl) layerControl.style.display = "block";
    if (mapLegend) mapLegend.style.display = "block";
  }

  if (map) {
    setTimeout(() => {
      try {
        map.invalidateSize();
      } catch (_) {}
    }, 80);
  }
}
window.mountGisMapContainer = mountGisMapContainer;

window.scrollToHomeGis = function() {
  const guestView = document.getElementById("guest-view");
  const isAuth = window.authService && window.authService.isAuthenticated();
  if (isAuth && guestView && guestView.style.display === "none") {
    switchMainView("dashboard");
  }
  if (state.activeGuestSection !== "all" && state.activeGuestSection !== "sec-gis") {
    setGuestSection("sec-gis");
  }
  const sec = document.getElementById("home-gis-section");
  if (sec) {
    sec.scrollIntoView({ behavior: "smooth", block: "start" });
    setTimeout(() => map && map.invalidateSize(), 200);
  }
};

window.setHomeGisOverlay = function(overlayKey) {
  state.homeGisOverlay = overlayKey || "campaign";
  document.querySelectorAll("#home-gis-overlay-pills .gis-metric-pill").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.overlay === state.homeGisOverlay);
  });
  renderHomeGisWardList();
  renderHomeGisWardDetail();
  updateEpidemiologyLayers();
};

window.setHomeGisListFilter = function(groupKey) {
  state.homeGisListFilter = groupKey || "ALL";
  document.querySelectorAll(".home-gis-group-tabs .hgl-tab").forEach(btn => {
    btn.classList.toggle("active", btn.dataset.group === state.homeGisListFilter);
  });
  renderHomeGisWardList();
};

window.resetHomeGisWard = function() {
  focusWardOnHomeGis("ALL", false);
};

window.focusWardOnHomeGis = function(wardName, shouldScroll = false) {
  const target = wardName || "ALL";
  state.homeGisSelectedWard = target;

  const sel = document.getElementById("home-gis-ward-select");
  if (sel) sel.value = target;

  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;
  if (!userScopeWard || userScopeWard === "ALL") {
    state.odnFilterWard = target;
  }

  if (shouldScroll) {
    if (state.activeGuestSection !== "all" && state.activeGuestSection !== "sec-gis") {
      setGuestSection("sec-gis");
    }
    const sec = document.getElementById("home-gis-section");
    if (sec) sec.scrollIntoView({ behavior: "smooth", block: "start" });
  }

  renderHomeGisWardDetail();
  renderHomeGisWardList();
  applyOdnFilters();
  if (!map) return;

  if (target === "ALL") {
    map.flyTo([15.86, 108.08], 10, { duration: 0.9 });
  } else {
    let flewToPoly = false;
    if (layerGroups.wardPolygons) {
      layerGroups.wardPolygons.eachLayer(grp => {
        if (typeof grp.eachLayer === "function") {
          grp.eachLayer(poly => {
            const w = poly.feature?.properties?.ward || poly.options?.wardName;
            if (w === target && typeof poly.getBounds === "function") {
              const b = poly.getBounds();
              if (b && b.isValid()) {
                map.flyToBounds(b, { padding: [36, 36], maxZoom: 13, duration: 0.9 });
                flewToPoly = true;
              }
            }
          });
        }
      });
    }
    if (!flewToPoly) {
      const coords = (window.WARD_COORDS_MAP || {})[target];
      if (coords && coords.length === 2) {
        map.flyTo(coords, 13, { duration: 1.0 });
      }
    }
    setTimeout(() => {
      if (layerGroups.portalWards) {
        let opened = false;
        layerGroups.portalWards.eachLayer(l => {
          if (l.options && l.options.wardName === target && typeof l.openPopup === "function") {
            l.openPopup();
            opened = true;
          }
        });
        if (!opened && layerGroups.wardPolygons) {
          layerGroups.wardPolygons.eachLayer(grp => {
            if (typeof grp.eachLayer === "function") {
              grp.eachLayer(poly => {
                if (poly.feature?.properties?.ward === target && typeof poly.openPopup === "function") {
                  poly.openPopup();
                }
              });
            }
          });
        }
      }
    }, 350);
  }
};

function getWardPolygonCategory(item) {
  if (item && item.isPriority20) {
    return {
      key: "1W",
      color: "#dc2626",
      stroke: "#991b1b",
      fillOpacity: 0.44,
      label: "Diệt lăng quăng 01 tuần/lần",
      shortTag: "01w",
      riskClass: "hg-risk-1w",
      badgeClass: "portal-map-marker-1w",
      textClass: "hg-c-red",
      icon: "fa-triangle-exclamation"
    };
  }
  if (item && (item.cum || 0) > 0) {
    return {
      key: "2W",
      color: "#f97316",
      stroke: "#c2410c",
      fillOpacity: 0.34,
      label: "Diệt lăng quăng 02 tuần/lần",
      shortTag: "02w",
      riskClass: "hg-risk-2w",
      badgeClass: "portal-map-marker-2w",
      textClass: "hg-c-orange",
      icon: "fa-spray-can"
    };
  }
  return {
    key: "ZERO",
    color: "#10b981",
    stroke: "#047857",
    fillOpacity: 0.38,
    label: "Không có ca SXH từ đầu năm",
    shortTag: "0 ca",
    riskClass: "hg-risk-zero",
    badgeClass: "portal-map-marker-0ca",
    textClass: "hg-c-green",
    icon: "fa-shield-heart"
  };
}

function getWardPortalMetricMeta(item, ov, wk, cat) {
  if (!item) return { badgeVal: "0", metricTitle: "Không có ca SXH 2026" };
  if (ov === "sxh_4w") return { badgeVal: String(item.sum4w), metricTitle: "SXH 4 Tuần gần nhất" };
  if (ov === "sxh_week") return { badgeVal: String(item.inWeek), metricTitle: `SXH Tuần ${wk}` };
  if (ov === "sxh_cum") return { badgeVal: String(item.cum), metricTitle: "SXH Lũy kế 2026" };
  if (ov === "sxh_rate") return { badgeVal: String(Math.round(item.rate)), metricTitle: "Tỷ suất / 100k dân" };
  if (ov === "tcm_cum") return { badgeVal: String(item.tcmCum), metricTitle: "TCM Lũy kế 2026" };
  if (ov === "odn_sxh") return { badgeVal: String(item.odn4w), metricTitle: "ODN SXH 4 Tuần" };
  return {
    badgeVal: cat.key === "1W" ? `01w (${item.odn4w})` : cat.shortTag,
    metricTitle: "Chế độ Diệt lăng quăng"
  };
}

function buildWardPortalPopupHtml(wardName, item, wk, metricTitle, badgeVal, cat) {
  const safeDistrict = item ? item.district : "TP Đà Nẵng";
  const safePop = item ? item.pop.toLocaleString("vi-VN") : "Đang cập nhật";
  const safeWeek = item ? item.inWeek : 0;
  const safeSum4w = item ? item.sum4w.toLocaleString("vi-VN") : "0";
  const safeCum = item ? item.cum.toLocaleString("vi-VN") : "0";
  const safeRate = item ? item.rate.toFixed(1) : "0.0";
  const safeTcmCum = item ? item.tcmCum.toLocaleString("vi-VN") : "0";
  const safeTcm4w = item ? item.tcm4w : 0;
  const safeOdn4w = item ? item.odn4w : 0;
  const safeOdnCum = item ? item.odnCum : 0;

  return `
    <div class="case-popup" style="min-width:235px;">
      <div class="case-popup-header">
        <span class="case-popup-title">${wardName}</span>
        <span class="badge-disease" style="background:${cat.color}22; color:${cat.color}; border:1px solid ${cat.color};">
          ${cat.label}
        </span>
      </div>
      <div class="case-popup-body">
        <div class="case-popup-row"><span class="case-popup-label">Khu vực / Dân số:</span><span class="case-popup-val">${safeDistrict} (${safePop})</span></div>
        <div class="case-popup-row"><span class="case-popup-label">${metricTitle}:</span><span class="case-popup-val" style="font-weight:800; color:${cat.color};">${badgeVal}</span></div>
        <div class="case-popup-row"><span class="case-popup-label">SXH Tuần ${wk} / 4 Tuần:</span><span class="case-popup-val"><b>${safeWeek}</b> ca / <b>${safeSum4w}</b> ca</span></div>
        <div class="case-popup-row"><span class="case-popup-label">SXH Lũy kế / 100k:</span><span class="case-popup-val">${safeCum} ca (${safeRate})</span></div>
        <div class="case-popup-row"><span class="case-popup-label">TCM Lũy kế / 4 Tuần:</span><span class="case-popup-val">${safeTcmCum} / ${safeTcm4w} ca</span></div>
        <div class="case-popup-row"><span class="case-popup-label">ODN SXH (4T / Lũy kế):</span><span class="case-popup-val" style="color:#f43f5e; font-weight:700;">${safeOdn4w} ODN 4T / ${safeOdnCum} lũy kế</span></div>
      </div>
    </div>
  `;
}

function renderHomeGisSection() {
  const wk = state.priorityWeek || getLatestPriorityWeek();
  const metrics = getPriorityWardsMetrics(wk);
  const sel = document.getElementById("home-gis-ward-select");
  if (sel) {
    const cur = state.homeGisSelectedWard || "ALL";
    sel.innerHTML = `<option value="ALL">Tất cả ${metrics.length} Xã/Phường (Toàn TP Đà Nẵng)</option>` +
      metrics.map(m => {
        const cat = getWardPolygonCategory(m);
        return `<option value="${m.ward}" ${cur === m.ward ? "selected" : ""}>[${cat.shortTag}] ${m.ward} (${m.cum.toLocaleString("vi-VN")} ca SXH • ${m.odn4w} ODN)</option>`;
      }).join("");
  }

  const count1W = metrics.filter(m => m.isPriority20).length;
  const count2W = metrics.filter(m => !m.isPriority20 && (m.cum || 0) > 0).length;
  const countZero = metrics.filter(m => !m.isPriority20 && (m.cum || 0) === 0).length;
  const tab1w = document.querySelector('.hgl-tab[data-group="1W"]');
  const tab2w = document.querySelector('.hgl-tab[data-group="2W"]');
  const tabZero = document.querySelector('.hgl-tab[data-group="ZERO"]');
  if (tab1w) tab1w.innerText = `01w (${count1W})`;
  if (tab2w) tab2w.innerText = `02w (${count2W})`;
  if (tabZero) tabZero.innerText = `0 ca (${countZero})`;

  renderHomeGisWardDetail();
  renderHomeGisWardList();
  updateEpidemiologyLayers();
}
window.renderHomeGisSection = renderHomeGisSection;

function renderHomeGisWardDetail() {
  const box = document.getElementById("home-gis-ward-detail");
  if (!box) return;
  const wk = state.priorityWeek || getLatestPriorityWeek();
  const metrics = getPriorityWardsMetrics(wk);
  const target = state.homeGisSelectedWard || "ALL";
  const allOdns = state.odnList || [];

  if (target === "ALL" || !metrics.some(m => m.ward === target)) {
    const p20 = metrics.filter(m => m.isPriority20);
    const p2w = metrics.filter(m => !m.isPriority20 && (m.cum || 0) > 0);
    const pZero = metrics.filter(m => !m.isPriority20 && (m.cum || 0) === 0);
    const total4wSxh = metrics.reduce((s, m) => s + (m.sum4w || 0), 0);
    const total4wOdn = metrics.reduce((s, m) => s + (m.odn4w || 0), 0);
    const pendingOdn = allOdns.filter(o => o.status === "PENDING").length;
    const done1Odn = allOdns.filter(o => o.status === "DONE_1").length;
    const done2Odn = allOdns.filter(o => o.status === "DONE_2").length;

    box.innerHTML = `
      <div class="hg-detail-top">
        <div>
          <div class="hg-ward-title">Toàn TP Đà Nẵng (${metrics.length} Xã/Phường)</div>
          <div class="hg-ward-sub">Kỳ BC Tuần ${wk}${(window.CDC_2026_MACRO_DATA?.ongoingWeek || wk) > wk ? ` • Tuần ${window.CDC_2026_MACRO_DATA.ongoingWeek} đang cập nhật` : ""} • Đã đồng bộ trực tuyến</div>
        </div>
        <span class="hg-risk-badge hg-risk-1w"><i class="fa-solid fa-layer-group"></i> Đỏ ${p20.length} • Cam ${p2w.length} • Xanh ${pZero.length}</span>
      </div>
      <div class="hg-metrics-grid">
        <div class="hg-metric-box">
          <div class="hg-m-lbl">Đỏ: Diệt LQ 01 tuần/lần</div>
          <div class="hg-m-val hg-c-red">${p20.length} xã/phường</div>
          <div class="hg-m-sub">Nhóm 20 địa bàn trọng điểm</div>
        </div>
        <div class="hg-metric-box">
          <div class="hg-m-lbl">Cam 02w / Xanh 0 ca SXH</div>
          <div class="hg-m-val"><span class="hg-c-orange">${p2w.length}</span> / <span class="hg-c-green">${pZero.length}</span> xã</div>
          <div class="hg-m-sub">Cam: có ca SXH • Xanh: 0 ca từ đầu năm</div>
        </div>
        <div class="hg-metric-box">
          <div class="hg-m-lbl">SXH 4 Tuần gần nhất</div>
          <div class="hg-m-val hg-c-orange">${total4wSxh.toLocaleString("vi-VN")} ca</div>
          <div class="hg-m-sub">${total4wOdn.toLocaleString("vi-VN")} ODN trong 4 tuần</div>
        </div>
        <div class="hg-metric-box">
          <div class="hg-m-lbl">Ổ dịch nhỏ (ODN SXH)</div>
          <div class="hg-m-val">${allOdns.length.toLocaleString("vi-VN")} ổ</div>
          <div class="hg-m-sub">Chưa XL: <b class="hg-c-red">${pendingOdn}</b> • L1: ${done1Odn} • L2: ${done2Odn}</div>
        </div>
      </div>
    `;
    return;
  }

  const item = metrics.find(m => m.ward === target);
  const cat = getWardPolygonCategory(item);
  const rankIdx = metrics.slice().sort((a, b) => b.cum - a.cum).findIndex(m => m.ward === target) + 1;
  const wardOdns = allOdns.filter(o => o.ward === target);
  const wPending = wardOdns.filter(o => o.status === "PENDING").length;
  const wDone1 = wardOdns.filter(o => o.status === "DONE_1").length;
  const wDone2 = wardOdns.filter(o => o.status === "DONE_2").length;

  box.innerHTML = `
    <div class="hg-detail-top">
      <div>
        <div class="hg-ward-title">${item.ward}</div>
        <div class="hg-ward-sub">Khu vực ${item.district} • Dân số: ${item.pop.toLocaleString("vi-VN")} • Hạng #${rankIdx}/${metrics.length}</div>
      </div>
      <span class="hg-risk-badge ${cat.riskClass}">
        <i class="fa-solid ${cat.icon}"></i>
        ${cat.label}
      </span>
    </div>
    <div class="hg-metrics-grid">
      <div class="hg-metric-box">
        <div class="hg-m-lbl">SXH 4 Tuần / Tuần ${wk}</div>
        <div class="hg-m-val ${item.cum === 0 ? "hg-c-green" : "hg-c-orange"}">${item.sum4w.toLocaleString("vi-VN")} ca</div>
        <div class="hg-m-sub">Tuần ${wk}: <b>${item.inWeek.toLocaleString("vi-VN")}</b> • ODN 4T: <b>${item.odn4w}</b></div>
      </div>
      <div class="hg-metric-box">
        <div class="hg-m-lbl">SXH Lũy kế &amp; Tỷ suất</div>
        <div class="hg-m-val">${item.cum.toLocaleString("vi-VN")} ca</div>
        <div class="hg-m-sub">Tỷ suất: <b>${item.rate.toLocaleString("vi-VN", { minimumFractionDigits: 1, maximumFractionDigits: 1 })}</b> /100k</div>
      </div>
      <div class="hg-metric-box">
        <div class="hg-m-lbl">Tay Chân Miệng (TCM)</div>
        <div class="hg-m-val hg-c-orange">${item.tcmCum.toLocaleString("vi-VN")} ca</div>
        <div class="hg-m-sub">Tuần ${wk}: <b>${item.tcmWeek}</b> • 4T: <b>${item.tcm4w}</b></div>
      </div>
      <div class="hg-metric-box">
        <div class="hg-m-lbl">Tiến độ ODN (${wardOdns.length} ghim)</div>
        <div class="hg-m-val ${wPending > 0 ? "hg-c-red" : "hg-c-green"}">${wPending > 0 ? `${wPending} chưa XL` : "Đạt 100%"}</div>
        <div class="hg-m-sub">L1: ${wDone1} • L2: ${wDone2} • Báo cáo lũy kế: ${item.odnCum}</div>
      </div>
    </div>
  `;
}

function renderHomeGisWardList() {
  const listEl = document.getElementById("home-gis-ward-list");
  if (!listEl) return;
  const wk = state.priorityWeek || getLatestPriorityWeek();
  let metrics = getPriorityWardsMetrics(wk);
  const group = state.homeGisListFilter || "ALL";
  const query = normalizeVnSearch(document.getElementById("home-gis-ward-search")?.value || "");

  if (group === "1W") metrics = metrics.filter(m => m.isPriority20);
  else if (group === "2W") metrics = metrics.filter(m => !m.isPriority20 && (m.cum || 0) > 0);
  else if (group === "ZERO") metrics = metrics.filter(m => !m.isPriority20 && (m.cum || 0) === 0);

  if (query) {
    metrics = metrics.filter(m => normalizeVnSearch(m.ward + " " + m.district).includes(query));
  }

  const ov = state.homeGisOverlay || "campaign";
  const showAllWardRows = Boolean(query || state.expandedLists?.homeGisList);
  const visibleMetrics = showAllWardRows ? metrics : metrics.slice(0, 8);

  listEl.innerHTML = visibleMetrics.length === 0
    ? `<div style="font-size:0.74rem; color:var(--text-muted); padding:0.5rem;">Không tìm thấy địa bàn phù hợp.</div>`
    : visibleMetrics.map(m => {
        const safeWard = m.ward.replace(/'/g, "\\'");
        const active = state.homeGisSelectedWard === m.ward ? "active" : "";
        const cat = getWardPolygonCategory(m);
        let metricHtml = "";
        if (ov === "sxh_week") metricHtml = `<span class="${cat.textClass}">${m.inWeek} ca T${wk}</span>`;
        else if (ov === "sxh_cum") metricHtml = `<span class="${cat.textClass}">${m.cum.toLocaleString("vi-VN")} lũy kế</span>`;
        else if (ov === "sxh_rate") metricHtml = `<span style="color:#0284c7;">${m.rate.toFixed(1)} /100k</span>`;
        else if (ov === "tcm_cum") metricHtml = `<span class="hg-c-orange">${m.tcmCum.toLocaleString("vi-VN")} TCM</span>`;
        else if (ov === "odn_sxh") metricHtml = `<span class="hg-c-red">${m.odn4w} ODN 4T</span>`;
        else {
          const rightLabel = cat.key === "1W"
            ? `01w • ${m.odn4w} ODN`
            : (cat.key === "2W" ? `02w • ${m.cum} ca` : `0 ca SXH`);
          metricHtml = `<span class="${cat.textClass}">${rightLabel}</span>`;
        }

        return `
          <button type="button" class="hg-ward-row ${active}" onclick="focusWardOnHomeGis('${safeWard}', false)">
            <div>
              <div class="hg-wr-name"><span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${cat.color};margin-right:5px;"></span>${m.ward}</div>
              <div class="hg-wr-sub">${m.district} • 4T: ${m.sum4w.toLocaleString("vi-VN")} ca, ${m.odn4w} ODN</div>
            </div>
            <div class="hg-wr-val">${metricHtml}</div>
          </button>`;
      }).join("");

  renderListExpandBar("home-gis-ward-expand-bar", "homeGisList", visibleMetrics.length, metrics.length, "xã/phường", Boolean(query));
}
window.renderHomeGisWardList = renderHomeGisWardList;

function renderWardPolygonsLayer() {
  if (!layerGroups.wardPolygons || !map) return;
  layerGroups.wardPolygons.clearLayers();

  const chkPoly = document.getElementById("chk-layer-ward-polys");
  if (chkPoly && !chkPoly.checked) {
    if (map.hasLayer(layerGroups.wardPolygons)) map.removeLayer(layerGroups.wardPolygons);
    return;
  }
  if (!map.hasLayer(layerGroups.wardPolygons)) map.addLayer(layerGroups.wardPolygons);

  const geo = window.DANANG_WARDS_GEO;
  if (!geo || !Array.isArray(geo.features) || geo.features.length === 0) return;

  const wk = state.priorityWeek || getLatestPriorityWeek();
  const metrics = getPriorityWardsMetrics(wk);
  const metricByWard = new Map();
  metrics.forEach(m => metricByWard.set(m.ward, m));

  const ov = state.homeGisOverlay || "campaign";
  const selectedWard = state.homeGisSelectedWard || "ALL";
  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;

  let wardGeoLayer = null;
  const computeFeatureStyle = (wardName) => {
    const item = metricByWard.get(wardName);
    const cat = getWardPolygonCategory(item);
    const isSel = selectedWard === wardName;
    const outOfScope = Boolean(userScopeWard && userScopeWard !== "ALL" && wardName !== userScopeWard);
    return {
      color: isSel ? "#facc15" : cat.stroke,
      weight: isSel ? 3.2 : (cat.key === "1W" ? 1.8 : 1.1),
      opacity: outOfScope ? 0.25 : 0.92,
      fillColor: cat.color,
      fillOpacity: outOfScope ? 0.06 : (isSel ? 0.6 : cat.fillOpacity),
      wardName
    };
  };

  wardGeoLayer = L.geoJSON(geo, {
    style: (feature) => computeFeatureStyle(feature?.properties?.ward || ""),
    onEachFeature: (feature, layer) => {
      const wardName = feature?.properties?.ward || "";
      const item = metricByWard.get(wardName);
      const cat = getWardPolygonCategory(item);
      const { badgeVal, metricTitle } = getWardPortalMetricMeta(item, ov, wk, cat);

      layer.bindTooltip(
        `<div style="font-weight:800; margin-bottom:2px;">${wardName}</div>` +
        `<div style="display:flex; align-items:center; gap:5px; font-weight:700; color:${cat.color};">` +
        `<span style="display:inline-block;width:8px;height:8px;border-radius:999px;background:${cat.color};"></span>${cat.label}</div>` +
        `<div style="margin-top:2px; font-size:0.7rem;">SXH lũy kế: <b>${item ? item.cum.toLocaleString("vi-VN") : 0}</b> ca • 4T: <b>${item ? item.sum4w.toLocaleString("vi-VN") : 0}</b> • ODN: <b>${item ? item.odn4w : 0}</b></div>`,
        { sticky: true, className: "ward-poly-tooltip", direction: "top", opacity: 0.96 }
      );

      layer.bindPopup(buildWardPortalPopupHtml(wardName, item, wk, metricTitle, badgeVal, cat));

      layer.on("mouseover", () => {
        const cur = computeFeatureStyle(wardName);
        layer.setStyle({
          color: "#facc15",
          weight: Math.max(cur.weight, 2.5),
          fillOpacity: Math.min(0.68, cur.fillOpacity + 0.16)
        });
        if (typeof layer.bringToFront === "function") layer.bringToFront();
      });

      layer.on("mouseout", () => {
        if (wardGeoLayer && typeof wardGeoLayer.resetStyle === "function") {
          wardGeoLayer.resetStyle(layer);
        }
      });

      layer.on("click", () => {
        state.homeGisSelectedWard = wardName;
        const sel = document.getElementById("home-gis-ward-select");
        if (sel && Array.from(sel.options).some(o => o.value === wardName)) sel.value = wardName;
        renderHomeGisWardDetail();
        renderHomeGisWardList();
        if (wardGeoLayer) {
          wardGeoLayer.eachLayer(l => {
            const w = l.feature?.properties?.ward || "";
            l.setStyle(computeFeatureStyle(w));
          });
        }
      });
    }
  });

  wardGeoLayer.addTo(layerGroups.wardPolygons);
  if (typeof wardGeoLayer.bringToBack === "function") {
    wardGeoLayer.bringToBack();
  }
  if (layerGroups.districts) {
    layerGroups.districts.eachLayer(l => {
      if (typeof l.bringToBack === "function") l.bringToBack();
    });
  }
}

function renderPortalOverlayLayer() {
  if (!layerGroups.portalWards || !map) return;
  layerGroups.portalWards.clearLayers();

  const chkPortal = document.getElementById("chk-layer-portal");
  if (chkPortal && !chkPortal.checked) {
    if (map.hasLayer(layerGroups.portalWards)) map.removeLayer(layerGroups.portalWards);
    return;
  }
  if (!map.hasLayer(layerGroups.portalWards)) map.addLayer(layerGroups.portalWards);

  const wk = state.priorityWeek || getLatestPriorityWeek();
  const metrics = getPriorityWardsMetrics(wk);
  const coordsMap = window.WARD_COORDS_MAP || {};
  const ov = state.homeGisOverlay || "campaign";
  const selectedWard = state.homeGisSelectedWard || "ALL";
  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;
  const hasWardPolys = Boolean(
    window.DANANG_WARDS_GEO &&
    document.getElementById("chk-layer-ward-polys")?.checked !== false
  );

  metrics.forEach(item => {
    if (userScopeWard && userScopeWard !== "ALL" && item.ward !== userScopeWard) return;
    const coords = coordsMap[item.ward];
    if (!coords || coords.length !== 2) return;

    const cat = getWardPolygonCategory(item);
    const isSel = (selectedWard === item.ward);

    // Chỉ vẽ vòng tròn fallback khi tắt lớp Polygon ranh giới 94 xã/phường
    if (!hasWardPolys) {
      const baseRadius = ov === "campaign"
        ? (cat.key === "1W" ? 1300 : 650)
        : Math.min(2000, Math.max(480, 420 + (ov === "sxh_cum" ? item.cum * 0.65 : (ov === "sxh_rate" ? item.rate * 0.55 : item.sum4w * 1.4))));
      L.circle(coords, {
        radius: isSel ? Math.max(baseRadius, 1400) : baseRadius,
        color: isSel ? "#facc15" : cat.color,
        weight: isSel ? 2.5 : (cat.key === "1W" ? 1.8 : 1.0),
        dashArray: cat.key === "1W" ? "" : "4, 4",
        fillColor: cat.color,
        fillOpacity: isSel ? 0.24 : (cat.key === "1W" ? 0.17 : 0.09)
      }).addTo(layerGroups.portalWards);
    }

    const { badgeVal, metricTitle } = getWardPortalMetricMeta(item, ov, wk, cat);
    const showBadge = (ov !== "campaign") || cat.key === "1W" || cat.key === "ZERO" || isSel || item.sum4w >= 120;
    const size = cat.key === "1W" || isSel ? (ov === "campaign" ? [56, 22] : [44, 22]) : [38, 20];
    const popupHtml = buildWardPortalPopupHtml(item.ward, item, wk, metricTitle, badgeVal, cat);

    if (showBadge) {
      const icon = L.divIcon({
        className: "portal-ward-divicon",
        html: `<div class="portal-map-marker-badge ${cat.badgeClass} ${isSel ? "portal-map-marker-selected" : ""}" style="min-width:${size[0]}px; height:${size[1]}px; padding:0 6px; font-size:10px;">${badgeVal}</div>`,
        iconSize: size,
        iconAnchor: [size[0] / 2, size[1] / 2]
      });
      const mk = L.marker(coords, { icon, wardName: item.ward });
      mk.bindPopup(popupHtml);
      mk.on("click", () => {
        state.homeGisSelectedWard = item.ward;
        const sel = document.getElementById("home-gis-ward-select");
        if (sel) sel.value = item.ward;
        renderHomeGisWardDetail();
        renderHomeGisWardList();
      });
      mk.addTo(layerGroups.portalWards);
    } else {
      const dot = L.circleMarker(coords, {
        radius: 4.5,
        color: "#ffffff",
        weight: 1.2,
        fillColor: cat.color,
        fillOpacity: 0.9,
        wardName: item.ward
      });
      dot.bindPopup(popupHtml);
      dot.on("click", () => {
        state.homeGisSelectedWard = item.ward;
        const sel = document.getElementById("home-gis-ward-select");
        if (sel) sel.value = item.ward;
        renderHomeGisWardDetail();
        renderHomeGisWardList();
      });
      dot.addTo(layerGroups.portalWards);
    }
  });
}

function updateViewMode() {
  const isAuth = window.authService && window.authService.isAuthenticated();
  const user = window.authService ? window.authService.getCurrentUser() : null;
  const canViewCases = Boolean(isAuth && window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails());
  const guestView = document.getElementById("guest-view");
  const mapEl = document.getElementById("map");
  const layerControl = document.getElementById("gis-layer-control");
  const mapLegend = document.getElementById("gis-map-legend");
  const timeDock = document.getElementById("gis-time-dock");
  const simBanner = document.getElementById("sim-banner");
  const btnSim = document.getElementById("btn-toggle-sim");
  const btnUpload = document.getElementById("btn-open-upload");
  const viewToggle = document.getElementById("view-mode-toggle");
  const btnViewMap = document.getElementById("btn-view-map");
  const btnViewDash = document.getElementById("btn-view-dashboard");
  const sidebarToggle = document.getElementById("sidebar-toggle");
  const sidebar = document.getElementById("sidebar");

  if (!isAuth) {
    state.currentMainView = "dashboard";
    state.sidebarMapMode = "odn";
    document.body.classList.add("auth-locked");
    if (viewToggle) viewToggle.style.display = "none";
    if (guestView) guestView.style.display = "none";
    if (mapEl) mapEl.style.display = "none";
    if (simBanner) simBanner.style.display = "none";
    if (btnSim) btnSim.style.display = "none";
    if (btnUpload) btnUpload.style.display = "none";
    if (sidebarToggle) sidebarToggle.style.display = "none";
    if (sidebar) sidebar.style.display = "none";
    if (timeDock) timeDock.style.display = "none";
    if (window.tvWallboard && typeof window.tvWallboard.isActive === "function" && window.tvWallboard.isActive()) {
      window.tvWallboard.exit();
    }
    if (layerGroups.caseMarkers) layerGroups.caseMarkers.clearLayers();
    if (window.cdcWatermark) window.cdcWatermark.sync();
  } else {
    // CHẾ ĐỘ ĐÃ ĐĂNG NHẬP (ADMIN, TYT HOẶC UBND): MỞ KHÓA TOÀN BỘ TÍNH NĂNG THEO PHÂN QUYỀN
    document.body.classList.remove("auth-locked");
    const canViewCases = window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails();
    if (!canViewCases) {
      state.sidebarMapMode = "odn";
    }

    const modeSwitch = document.getElementById("sidebar-map-mode-switch");
    const layerItemCases = document.getElementById("layer-item-cases");
    if (modeSwitch) modeSwitch.style.display = canViewCases ? "block" : "none";
    if (layerItemCases) layerItemCases.style.display = canViewCases ? "flex" : "none";

    // Đồng bộ trạng thái UI Sidebar theo chế độ (ODN vs Cases)
    const secOdn = document.getElementById("sidebar-odn-section");
    const secCases = document.getElementById("sidebar-cases-section");
    const legOdn = document.getElementById("legend-odn-items");
    const legCases = document.getElementById("legend-cases-items");
    const legTitle = document.getElementById("gis-legend-title");
    const c1Title = document.getElementById("sidebar-chart1-title");
    const c2Title = document.getElementById("sidebar-chart2-title");
    const activeMode = canViewCases ? (state.sidebarMapMode || "odn") : "odn";

    if (secOdn) secOdn.style.display = activeMode === "odn" ? "block" : "none";
    if (secCases) secCases.style.display = activeMode === "cases" ? "block" : "none";
    if (legOdn) legOdn.style.display = activeMode === "odn" ? "block" : "none";
    if (legCases) legCases.style.display = activeMode === "cases" ? "block" : "none";
    if (legTitle) legTitle.innerText = activeMode === "odn" ? "Chú giải Ổ dịch nhỏ SXH" : "Chú giải Chi tiết Ca bệnh";
    if (c1Title) c1Title.innerText = activeMode === "odn" ? "TRẠNG THÁI XỬ LÝ ODN SXH" : "CƠ CẤU BỆNH TẬT";
    if (c2Title) c2Title.innerText = activeMode === "odn" ? "DIỄN TIẾN ODN THEO TUẦN" : "DIỄN TIẾN THEO THÁNG";

    if (viewToggle) viewToggle.style.display = "inline-flex";

    if (user && (user.role === "ADMIN" || user.role === "SYT")) {
      if (btnSim) btnSim.style.display = "flex";
      if (btnUpload) btnUpload.style.display = "flex";
    } else {
      if (btnSim) btnSim.style.display = "none";
      if (btnUpload) btnUpload.style.display = "none";
    }

    const targetView = state.currentMainView || "dashboard";
    switchMainView(targetView);
  }
}
window.updateViewMode = updateViewMode;

// Chuyển đổi giữa góc nhìn Bản đồ GIS và Dashboard Trang chủ khi đã đăng nhập
function switchMainView(view) {
  const isAuth = window.authService && window.authService.isAuthenticated();
  if (!isAuth) return;
  const canViewCases = Boolean(isAuth && window.authService.canViewCaseDetails && window.authService.canViewCaseDetails());
  if (!canViewCases) {
    state.sidebarMapMode = "odn";
  }
  const nextView = view === "map" ? "map" : "dashboard";
  state.currentMainView = nextView;

  const btnMap = document.getElementById("btn-view-map");
  const btnDash = document.getElementById("btn-view-dashboard");
  const guestView = document.getElementById("guest-view");
  const mapEl = document.getElementById("map");
  const timeDock = document.getElementById("gis-time-dock");
  const sidebar = document.getElementById("sidebar");
  const sidebarToggle = document.getElementById("sidebar-toggle");

  if (nextView === "dashboard") {
    if (btnDash) btnDash.classList.add("active");
    if (btnMap) btnMap.classList.remove("active");
    if (guestView) guestView.style.display = "block";
    if (sidebar) sidebar.style.display = "none";
    if (sidebarToggle) sidebarToggle.style.display = "none";
    if (timeDock) timeDock.style.display = "none";

    mountGisMapContainer("home");
    updateGuestDashboard();
    setTimeout(() => {
      resizeVisibleGuestCharts();
      if (map) { try { map.invalidateSize(); } catch (_) {} }
    }, 80);
  } else {
    if (btnMap) btnMap.classList.add("active");
    if (btnDash) btnDash.classList.remove("active");
    if (guestView) guestView.style.display = "none";
    if (mapEl) mapEl.style.display = "block";
    if (sidebar) sidebar.style.display = "";
    if (sidebarToggle) sidebarToggle.style.display = "";
    if (timeDock) timeDock.style.display = "block";

    mountGisMapContainer("fullscreen");
    setTimeout(() => {
      try {
        if (map) map.invalidateSize();
        if (canViewCases && state.sidebarMapMode === "cases") updateEpidemiologyLayers();
        else applyOdnFilters();
      } catch (err) {
        console.warn("Lỗi refresh Leaflet map:", err);
      }
    }, 100);
  }
  if (window.authService) {
    const viewLbl = nextView === "map" ? "Quản Trị GIS (Bản đồ toàn màn hình)" : "Trang Chủ & GIS";
    window.authService.updateSessionHeartbeat(viewLbl);
    window.authService.recordAuditEvent("VIEW_ACCESS", { status: "ONLINE", details: `Chuyển chế độ xem: ${viewLbl}` });
  }
  if (window.cdcWatermark) window.cdcWatermark.sync();
}
window.switchMainView = switchMainView;

// ============================================================================
// TIME SLIDER SIMULATION (TUA TIẾN ĐỘ THỜI GIAN)
// ============================================================================
function isOdnSliderActive() {
  const canViewCases = window.authService && typeof window.authService.canViewCaseDetails === "function" && window.authService.canViewCaseDetails();
  return !canViewCases || state.sidebarMapMode !== "cases";
}

function initTimeSliderRange() {
  const slider = document.getElementById("time-slider");
  if (!slider) return;
  const listLen = isOdnSliderActive() ? (state.odnAllWeeks || []).length : (state.allMonths || []).length;
  if (!listLen) return;

  slider.min = 0;
  slider.max = listLen;
  slider.value = listLen;
  updateTimeSliderDisplay();
}

function updateTimeSliderDisplay() {
  const slider = document.getElementById("time-slider");
  const label = document.getElementById("time-slider-val");
  if (!slider || !label) return;
  const val = parseInt(slider.value, 10);

  if (isOdnSliderActive()) {
    const weeks = state.odnAllWeeks || [];
    if (val >= weeks.length) {
      state.odnFilterWeek = "ALL";
      label.innerText = "Tất cả ODN SXH (Năm 2026)";
    } else {
      const wk = weeks[val];
      state.odnFilterWeek = wk;
      label.innerText = `Tuần ${wk.replace("T", "")} / 2026`;
    }
    const selWk = document.getElementById("odn-filter-week");
    if (selWk) selWk.value = state.odnFilterWeek;
  } else {
    if (val >= state.allMonths.length) {
      state.activeMonth = "ALL";
      label.innerText = "Toàn thời gian (2025 - 2026)";
    } else {
      state.activeMonth = state.allMonths[val];
      label.innerText = `Tháng ${state.activeMonth.substring(5)}/${state.activeMonth.substring(0, 4)}`;
    }
  }
}

function togglePlayTime() {
  const btn = document.getElementById("btn-play-time");
  const slider = document.getElementById("time-slider");
  if (!btn || !slider) return;

  const listLen = isOdnSliderActive() ? (state.odnAllWeeks || []).length : (state.allMonths || []).length;
  state.isPlayingTime = !state.isPlayingTime;

  if (state.isPlayingTime) {
    btn.innerHTML = `<i class="fa-solid fa-pause"></i>`;
    if (parseInt(slider.value, 10) >= listLen) {
      slider.value = 0;
    }

    state.playInterval = setInterval(() => {
      let cur = parseInt(slider.value, 10);
      if (cur < listLen - 1) {
        slider.value = cur + 1;
        updateTimeSliderDisplay();
        if (isOdnSliderActive()) applyOdnFilters();
        else applyFilters();
      } else {
        togglePlayTime();
      }
    }, 900);
  } else {
    btn.innerHTML = `<i class="fa-solid fa-play"></i>`;
    clearInterval(state.playInterval);
  }
}

// ============================================================================
// GIAO DIỆN & SỰ KIỆN TƯƠNG TÁC
// ============================================================================
function initUIEvents() {
  // Sidebar Toggle (Tự động thu gọn trên mobile <= 768px để không che khuất màn hình)
  const toggleBtn = document.getElementById("sidebar-toggle");
  const sidebar = document.getElementById("sidebar");
  if (toggleBtn && sidebar) {
    if (window.innerWidth <= 768) {
      sidebar.classList.add("collapsed");
      toggleBtn.innerHTML = `<i class="fa-solid fa-chevron-right"></i>`;
    }
    toggleBtn.addEventListener("click", () => {
      sidebar.classList.toggle("collapsed");
      toggleBtn.innerHTML = sidebar.classList.contains("collapsed") 
        ? `<i class="fa-solid fa-chevron-right"></i>` 
        : `<i class="fa-solid fa-chevron-left"></i>`;
      setTimeout(() => { if (map) map.invalidateSize(); }, 350);
    });
  }

  // Nút chuyển đổi chế độ xem Đường cong Dịch tễ (52 tuần vs Theo Tháng)
  const btnTrendWeek = document.getElementById("btn-trend-week");
  const btnTrendMonth = document.getElementById("btn-trend-month");
  if (btnTrendWeek) {
    btnTrendWeek.addEventListener("click", (e) => {
      e.preventDefault();
      setGuestTrendMode("week");
    });
  }
  if (btnTrendMonth) {
    btnTrendMonth.addEventListener("click", (e) => {
      e.preventDefault();
      setGuestTrendMode("month");
    });
  }

  // Quick Disease Pills
  document.querySelectorAll(".disease-pill").forEach(pill => {
    pill.addEventListener("click", (e) => {
      document.querySelectorAll(".disease-pill").forEach(p => p.classList.remove("active"));
      pill.classList.add("active");
      state.activeDisease = pill.getAttribute("data-val");
      applyFilters();
    });
  });

  // Filter Dropdowns
  document.getElementById("filter-diag").addEventListener("change", (e) => {
    state.activeDiagType = e.target.value;
    applyFilters();
  });

  document.getElementById("filter-ward").addEventListener("change", (e) => {
    state.activeWard = e.target.value;
    applyFilters();
  });

  document.getElementById("filter-status").addEventListener("change", (e) => {
    state.activeStatus = e.target.value;
    applyFilters();
  });

  // Bộ lọc ODN SXH trên Sidebar
  const odnWkSel = document.getElementById("odn-filter-week");
  const odnWardSel = document.getElementById("odn-filter-ward");
  const odnStSel = document.getElementById("odn-filter-status");
  const odnCoordSel = document.getElementById("odn-filter-coord");
  if (odnWkSel) {
    odnWkSel.addEventListener("change", (e) => {
      state.odnFilterWeek = e.target.value;
      applyOdnFilters();
    });
  }
  if (odnWardSel) {
    odnWardSel.addEventListener("change", (e) => {
      state.odnFilterWard = e.target.value;
      applyOdnFilters();
    });
  }
  if (odnStSel) {
    odnStSel.addEventListener("change", (e) => {
      state.odnFilterStatus = e.target.value;
      applyOdnFilters();
    });
  }
  if (odnCoordSel) {
    odnCoordSel.addEventListener("change", (e) => {
      state.odnFilterCoord = e.target.value;
      applyOdnFilters();
    });
  }

  // Time Slider Input
  const slider = document.getElementById("time-slider");
  if (slider) {
    slider.addEventListener("input", () => {
      updateTimeSliderDisplay();
      if (isOdnSliderActive()) applyOdnFilters();
      else applyFilters();
    });
  }

  // Play Time Button
  const playBtn = document.getElementById("btn-play-time");
  if (playBtn) {
    playBtn.addEventListener("click", togglePlayTime);
  }

  // Simulation Toggle Button
  const simBtn = document.getElementById("btn-toggle-sim");
  if (simBtn) {
    simBtn.addEventListener("click", toggleSimulationMode);
  }

  // Modal Simulation Confirm
  document.getElementById("btn-confirm-sim").addEventListener("click", confirmCreateSimCase);
  document.getElementById("btn-cancel-sim").addEventListener("click", () => {
    document.getElementById("modal-sim").classList.remove("active");
  });

  // Layer Switcher Checkboxes (Hiển thị theo lớp dịch bệnh SXH, TCM, Portal & Lớp bổ trợ)
  ["chk-layer-ward-polys", "chk-layer-portal", "chk-layer-sxh", "chk-layer-tcm", "chk-layer-other"].forEach(chkId => {
    const el = document.getElementById(chkId);
    if (el) {
      el.addEventListener("change", () => updateEpidemiologyLayers());
    }
  });

  const layerToggles = {
    "chk-layer-districts": layerGroups.districts,
    "chk-layer-cases": layerGroups.caseMarkers,
    "chk-layer-buffer": layerGroups.bufferZone,
    "chk-layer-heat": layerGroups.heatmap,
    "chk-layer-facilities": layerGroups.facilities
  };

  Object.entries(layerToggles).forEach(([chkId, layer]) => {
    const el = document.getElementById(chkId);
    if (el) {
      el.addEventListener("change", (e) => {
        if (e.target.checked) map.addLayer(layer);
        else map.removeLayer(layer);
      });
    }
  });

  // Base Map Switcher
  document.getElementById("select-basemap").addEventListener("change", (e) => {
    const type = e.target.value;
    Object.values(baseLayers).forEach(l => map.removeLayer(l));
    if (baseLayers[type]) {
      baseLayers[type].addTo(map);
      baseLayers[type].bringToBack();
    }
  });

  // Google Sheets Config Modal Open/Close (Chỉ Admin CDC cấu hình nguồn Sheet chi tiết)
  const uploadBtn = document.getElementById("btn-open-upload");
  const uploadModal = document.getElementById("modal-upload");
  if (uploadBtn && uploadModal) {
    uploadBtn.addEventListener("click", () => {
      if (!window.authService || !window.authService.isAdmin()) {
        alert("Chỉ Quản trị viên (Admin CDC) mới có quyền cấu hình nguồn Google Sheets!");
        if (!window.authService || !window.authService.isAuthenticated()) {
          openLoginModal();
        }
        return;
      }
      updateUploadStatusBanner();
      initGSheetFormValues();
      uploadModal.classList.add("active");
    });
    document.getElementById("btn-close-upload").addEventListener("click", () => uploadModal.classList.remove("active"));
  }
}

function populateWardDropdown() {
  const select = document.getElementById("filter-ward");
  if (!select) return;

  const userScopeWard = window.authService ? window.authService.getUserScopeWard() : null;

  const wardCounts = {};
  state.rawCases.forEach(c => {
    if (c.w) wardCounts[c.w] = (wardCounts[c.w] || 0) + 1;
  });

  const sortedWards = Object.entries(wardCounts).sort((a, b) => b[1] - a[1]);

  // Nếu là Trạm Y tế, cố định và khóa dropdown ở địa bàn của trạm
  if (userScopeWard && userScopeWard !== "ALL") {
    select.disabled = true;
    const count = wardCounts[userScopeWard] || 0;
    select.innerHTML = `<option value="${userScopeWard}">📍 [Địa bàn trạm] ${userScopeWard} (${count.toLocaleString('vi-VN')} ca)</option>`;
    state.activeWard = userScopeWard;
    return;
  }

  // Admin hoặc Khách: Cho phép chọn tất cả
  select.disabled = false;
  select.innerHTML = '<option value="ALL">Tất cả Xã/Phường (Toàn thành phố)</option>';
  sortedWards.forEach(([w, count]) => {
    const opt = document.createElement("option");
    opt.value = w;
    opt.innerText = `${w} (${count.toLocaleString('vi-VN')} ca)`;
    if (state.activeWard === w) opt.selected = true;
    select.appendChild(opt);
  });
}

// ============================================================================
// ĐỌC & ĐỒNG BỘ DỮ LIỆU TRỰC TIẾP TỪ GOOGLE SHEETS (KHÔNG DÙNG EXCEL/SHEETJS)
// ============================================================================
function parseCsvToObjects(csvText) {
  const clean = String(csvText || "").replace(/^\uFEFF/, "");
  const rows = [];
  let row = [];
  let field = "";
  let inQuotes = false;

  for (let i = 0; i < clean.length; i++) {
    const ch = clean[i];
    if (inQuotes) {
      if (ch === '"') {
        if (clean[i + 1] === '"') {
          field += '"';
          i++;
        } else {
          inQuotes = false;
        }
      } else {
        field += ch;
      }
    } else if (ch === '"') {
      inQuotes = true;
    } else if (ch === ",") {
      row.push(field.trim());
      field = "";
    } else if (ch === "\n") {
      row.push(field.trim());
      if (row.some(c => c !== "")) rows.push(row);
      row = [];
      field = "";
    } else if (ch !== "\r") {
      field += ch;
    }
  }
  if (field.length > 0 || row.length > 0) {
    row.push(field.trim());
    if (row.some(c => c !== "")) rows.push(row);
  }
  if (rows.length < 2) return [];

  const headers = rows[0].map((h, idx) => h || `col_${idx}`);
  return rows.slice(1).map(cols => {
    const obj = {};
    headers.forEach((h, idx) => {
      obj[h] = cols[idx] !== undefined ? cols[idx] : "";
    });
    return obj;
  });
}

function updateUploadStatusBanner() {
  const statusEl = document.getElementById("data-source-status");
  const btnReset = document.getElementById("btn-reset-default-data");
  if (!statusEl) return;

  const count = (state.rawCases || []).length.toLocaleString("vi-VN");
  if (state.isCustomExcelLoaded) {
    statusEl.innerHTML = `<span class="trend-emerald" style="font-weight:600;"><i class="fa-solid fa-table" style="color:#0284c7; margin-right:0.35rem;"></i>Đang dùng: Google Sheets Trực Tuyến (${count} ca bệnh)</span>`;
    if (btnReset) btnReset.style.display = "inline-flex";
  } else {
    statusEl.innerHTML = `<span style="color:#94a3b8;"><i class="fa-solid fa-database" style="color:var(--accent-cyan); margin-right:0.35rem;"></i>Đang dùng: Dữ liệu CDC Đà Nẵng đồng bộ Google Sheets</span>`;
    if (btnReset) btnReset.style.display = "none";
  }
}
window.updateUploadStatusBanner = updateUploadStatusBanner;

window.syncMacroAndOdnNow = async function() {
  const msgEl = document.getElementById("excel-upload-msg");
  if (msgEl) {
    msgEl.style.display = "block";
    msgEl.style.background = "rgba(14, 165, 233, 0.2)";
    msgEl.style.border = "1px solid #0ea5e9";
    msgEl.style.color = "#7dd3fc";
    msgEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang kéo báo cáo 94 Xã/Phường &amp; ODN SXH từ Google Sheets...`;
  }
  try {
    if (window.cdcMacroService && typeof window.cdcMacroService.syncLive === "function") {
      await window.cdcMacroService.syncLive(false);
    }
    if (msgEl) {
      msgEl.style.background = "rgba(16, 185, 129, 0.2)";
      msgEl.style.border = "1px solid #10b981";
      msgEl.style.color = "#6ee7b7";
      msgEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đã cập nhật thành công số liệu Google Sheets mới nhất!`;
    }
  } catch (err) {
    if (msgEl) {
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.style.color = "#fca5a5";
      msgEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Lỗi đồng bộ Google Sheets: ${err.message}`;
    }
  }
};

// Nạp giá trị lưu trữ của Google Sheets vào form modal
function initGSheetFormValues() {
  const urlInput = document.getElementById("gsheet-url-input");
  const chkAuto = document.getElementById("chk-gsheet-autosync");
  if (urlInput) {
    urlInput.value = localStorage.getItem("CDC_GSHEET_URL") || "";
  }
  if (chkAuto) {
    chkAuto.checked = localStorage.getItem("CDC_GSHEET_AUTOSYNC") === "true";
  }
}
window.initGSheetFormValues = initGSheetFormValues;

// Hàm chuẩn hóa các hàng dữ liệu ca bệnh từ file Excel hoặc Google Sheets
function normalizeCaseRows(jsonData) {
  return jsonData.map((row, idx) => {
    const id = row["id"] || row["ID"] || row["Mã ca"] || row["Mã"] || row["STT"] || (idx + 1);
    const d_name = String(row["d_name"] || row["Tên bệnh"] || row["Bệnh"] || row["Chẩn đoán"] || "Sốt xuất huyết Dengue").trim();

    // Tự động nhận diện nhóm bệnh
    let grp = String(row["grp"] || row["Nhóm bệnh"] || row["Mã nhóm"] || "").trim().toUpperCase();
    if (!grp) {
      const dLower = d_name.toLowerCase();
      if (dLower.includes("sốt xuất huyết") || dLower.includes("dengue")) grp = "SXH";
      else if (dLower.includes("chân miệng") || dLower.includes("tay chân miệng") || dLower.includes("tcm")) grp = "TCM";
      else if (dLower.includes("cúm") || dLower.includes("hội chứng cúm")) grp = "CUM";
      else if (dLower.includes("lao")) grp = "LAO";
      else if (dLower.includes("sởi")) grp = "SOI";
      else if (dLower.includes("sốt rét")) grp = "SOT_RET";
      else if (dLower.includes("viêm gan")) grp = "VIEM_GAN";
      else if (dLower.includes("thủy đậu")) grp = "THUY_DAU";
      else if (dLower.includes("dại")) grp = "DAI";
      else grp = "KHAC";
    }

    const type = String(row["type"] || row["Loại chẩn đoán"] || row["Chẩn đoán"] || "Xác định phòng xét nghiệm").trim();
    const st = String(row["st"] || row["Tình trạng"] || row["Tình trạng điều trị"] || "Điều trị ngoại trú").trim();

    // Xã / Phường
    let w = String(row["w"] || row["Xã/Phường"] || row["Xã phường"] || row["Phường/Xã"] || row["Phường"] || row["Xã"] || row["Địa bàn"] || "").trim();
    if (!w) w = "Phường Hải Châu";

    // Ngày tháng
    let rawDate = row["dt"] || row["Ngày mắc"] || row["Ngày chẩn đoán"] || row["Ngày báo cáo"] || row["Ngày"] || "";
    let dt = "";
    if (rawDate instanceof Date) {
      const yyyy = rawDate.getFullYear();
      const mm = String(rawDate.getMonth() + 1).padStart(2, "0");
      const dd = String(rawDate.getDate()).padStart(2, "0");
      dt = `${yyyy}-${mm}-${dd}`;
    } else if (typeof rawDate === "number") {
      const d = new Date((rawDate - (25567 + 2)) * 86400 * 1000);
      const yyyy = d.getFullYear();
      const mm = String(d.getMonth() + 1).padStart(2, "0");
      const dd = String(d.getDate()).padStart(2, "0");
      dt = `${yyyy}-${mm}-${dd}`;
    } else {
      dt = String(rawDate).trim();
      if (/^\d{1,2}\/\d{1,2}\/\d{4}$/.test(dt)) {
        const parts = dt.split("/");
        dt = `${parts[2]}-${parts[1].padStart(2, "0")}-${parts[0].padStart(2, "0")}`;
      }
    }
    if (!dt || dt.length < 7) {
      const now = new Date();
      dt = `${now.getFullYear()}-${String(now.getMonth() + 1).padStart(2, "0")}-01`;
    }

    // Tọa độ Lat / Lng
    let lat = parseFloat(row["lat"] || row["Vĩ độ"] || row["Latitude"] || 0);
    let lng = parseFloat(row["lng"] || row["Kinh độ"] || row["Longitude"] || 0);
    if (!lat || isNaN(lat) || !lng || isNaN(lng) || lat < 14 || lat > 18 || lng < 106 || lng > 110) {
      const facilityMatch = (window.DANANG_FACILITIES || []).find(f => f.ward && f.ward.toLowerCase() === w.toLowerCase());
      if (facilityMatch && facilityMatch.lat && facilityMatch.lng) {
        const jitterLat = (Math.random() - 0.5) * 0.008;
        const jitterLng = (Math.random() - 0.5) * 0.008;
        lat = Number((facilityMatch.lat + jitterLat).toFixed(6));
        lng = Number((facilityMatch.lng + jitterLng).toFixed(6));
      } else {
        const jitterLat = (Math.random() - 0.5) * 0.015;
        const jitterLng = (Math.random() - 0.5) * 0.015;
        lat = Number((16.0544 + jitterLat).toFixed(6));
        lng = Number((108.2022 + jitterLng).toFixed(6));
      }
    }

    const gen = String(row["gen"] || row["Giới tính"] || "Nam").trim();
    const yob = String(row["yob"] || row["Năm sinh"] || row["Tuổi"] || "").trim();
    const fac = String(row["fac"] || row["Cơ sở y tế"] || row["Bệnh viện"] || row["Nơi điều trị"] || "").trim();
    const rc = parseInt(row["rc"] || 0);

    return { id, d_name, grp, type, st, w, dt, lat, lng, gen, yob, fac, rc };
  });
}

// Cập nhật bộ dữ liệu mới vào State, IndexedDB và làm mới toàn bộ giao diện
async function applyNewDataset(newCases, meta = {}) {
  // 1. Lưu trữ bền vững vào IndexedDB (dung lượng > 5MB an toàn)
  await saveCustomCasesToIDB(newCases, meta);
  state.isCustomExcelLoaded = true;
  state.customMeta = meta;
  state.rawCases = newCases;

  // 2. Cập nhật danh sách tháng
  const monthsSet = new Set(newCases.map(c => c.dt ? c.dt.substring(0, 7) : "").filter(m => /^\d{4}-\d{2}$/.test(m)));
  if (monthsSet.size > 0) {
    state.allMonths = Array.from(monthsSet).sort();
    state.activeMonthIndex = state.allMonths.length - 1;
    initTimeSliderRange();
  }

  // 3. Đồng bộ giao diện
  populateWardDropdown();
  applyFilters();
  updateGuestDashboard();
  updateUploadStatusBanner();

  // 4. Nếu bản đồ đang mở, cập nhật các lớp bản đồ
  if (map && document.getElementById("map") && document.getElementById("map").style.display !== "none") {
    try {
      updateEpidemiologyLayers();
    } catch (e) {
      console.warn("Lỗi update map layers:", e);
    }
  }
}

// Đồng bộ trực tuyến từ liên kết Google Sheets (thuần CSV, không qua Excel/SheetJS)
async function syncFromGoogleSheets(url, isAuto = false) {
  const msgEl = document.getElementById("excel-upload-msg");
  if (msgEl && !isAuto) {
    msgEl.style.display = "block";
    msgEl.style.background = "rgba(14, 165, 233, 0.2)";
    msgEl.style.border = "1px solid #0ea5e9";
    msgEl.style.color = "#7dd3fc";
    msgEl.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang kết nối và trích xuất dữ liệu từ Google Sheets...`;
  }

  try {
    let csvFetchUrl = "";

    if (url.includes("/pubhtml")) {
      csvFetchUrl = url.replace("/pubhtml", "/pub?output=csv");
    } else if (url.includes("/pub?")) {
      csvFetchUrl = url.includes("output=csv") ? url : `${url}&output=csv`;
    } else {
      const idMatch = url.match(/\/spreadsheets\/d\/([a-zA-Z0-9-_]+)/);
      if (!idMatch || !idMatch[1]) {
        throw new Error("Không nhận diện được ID bảng tính từ đường dẫn Google Sheets đã nhập.");
      }
      const sheetId = idMatch[1];
      const gidMatch = url.match(/[#&?]gid=([0-9]+)/);
      const gid = gidMatch ? gidMatch[1] : "0";
      csvFetchUrl = `https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`;
    }

    const resp = await fetch(csvFetchUrl);
    if (!resp.ok) {
      throw new Error(`Máy chủ Google phản hồi mã lỗi ${resp.status} (${resp.statusText}). Vui lòng kiểm tra quyền chia sẻ công khai.`);
    }

    const csvText = await resp.text();
    if (!csvText || csvText.trim().length === 0) {
      throw new Error("Bảng tính Google Sheets trống hoặc không có dòng dữ liệu nào.");
    }

    if (csvText.includes("<!DOCTYPE html") || csvText.includes("<html")) {
      throw new Error("Không thể tải dữ liệu Google Sheets. Vui lòng đảm bảo chia sẻ ở chế độ 'Bất kỳ ai có liên kết đều xem được'.");
    }

    const jsonData = parseCsvToObjects(csvText);
    if (!jsonData || jsonData.length === 0) {
      throw new Error("Không tìm thấy dòng dữ liệu nào trong Google Sheets.");
    }

    const newCases = normalizeCaseRows(jsonData);

    await applyNewDataset(newCases, {
      source: "gsheet",
      sheetUrl: url,
      syncedAt: new Date().toISOString()
    });

    if (msgEl && !isAuto) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(16, 185, 129, 0.2)";
      msgEl.style.border = "1px solid #10b981";
      msgEl.style.color = "#6ee7b7";
      msgEl.innerHTML = `<i class="fa-solid fa-circle-check"></i> Đã đồng bộ thành công <b>${newCases.length.toLocaleString("vi-VN")}</b> ca bệnh từ Google Sheets!`;
    }
  } catch (err) {
    console.error("Lỗi đồng bộ Google Sheets:", err);
    if (msgEl && !isAuto) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.style.color = "#fca5a5";
      msgEl.innerHTML = `<i class="fa-solid fa-triangle-exclamation"></i> Lỗi đồng bộ: ${err.message}`;
    }
    if (!isAuto) {
      alert("Lỗi đồng bộ Google Sheets: " + err.message);
    }
  }
}
window.syncFromGoogleSheets = syncFromGoogleSheets;

// Xử lý nút bấm "Đồng Bộ Ngay" Google Sheets từ modal
async function handleManualGSheetSync() {
  const urlInput = document.getElementById("gsheet-url-input");
  const chkAuto = document.getElementById("chk-gsheet-autosync");
  const url = urlInput ? urlInput.value.trim() : "";
  if (!url) {
    alert("Vui lòng dán liên kết Google Sheets (chia sẻ công khai hoặc đã xuất bản web)!");
    if (urlInput) urlInput.focus();
    return;
  }

  const isAuto = chkAuto ? chkAuto.checked : false;
  localStorage.setItem("CDC_GSHEET_URL", url);
  localStorage.setItem("CDC_GSHEET_AUTOSYNC", isAuto ? "true" : "false");

  await syncFromGoogleSheets(url, false);
}
window.handleManualGSheetSync = handleManualGSheetSync;

// Khôi phục về bộ dữ liệu mặc định ban đầu
window.resetToDefaultData = async function() {
  if (!confirm("Bạn có chắc chắn muốn xóa dữ liệu tùy chỉnh và quay lại bộ dữ liệu gốc của hệ thống?")) {
    return;
  }
  try {
    localStorage.removeItem("CDC_CUSTOM_EPIDEMIOLOGY_DATA");
    localStorage.removeItem("CDC_GSHEET_AUTOSYNC");
    localStorage.removeItem("CDC_GSHEET_URL");
    await clearCustomCasesFromIDB();
  } catch (e) {
    console.warn("Lỗi xóa dữ liệu tùy chỉnh:", e);
  }
  state.isCustomExcelLoaded = false;
  state.customMeta = null;
  if (window.EPIDEMIOLOGY_DATA && window.EPIDEMIOLOGY_DATA.cases) {
    state.rawCases = window.EPIDEMIOLOGY_DATA.cases;
  } else {
    state.rawCases = [];
  }

  const monthsSet = new Set(state.rawCases.map(c => c.dt ? c.dt.substring(0, 7) : "").filter(m => /^\d{4}-\d{2}$/.test(m)));
  if (monthsSet.size > 0) {
    state.allMonths = Array.from(monthsSet).sort();
    state.activeMonthIndex = state.allMonths.length - 1;
    initTimeSliderRange();
  }

  populateWardDropdown();
  applyFilters();
  updateGuestDashboard();
  updateUploadStatusBanner();

  const msgEl = document.getElementById("excel-upload-msg");
  if (msgEl) {
    msgEl.style.display = "block";
    msgEl.style.background = "rgba(56, 189, 248, 0.2)";
    msgEl.style.border = "1px solid #38bdf8";
    msgEl.style.color = "#bae6fd";
    msgEl.innerHTML = `<i class="fa-solid fa-rotate-left"></i> Đã khôi phục thành công bộ dữ liệu gốc của hệ thống (${state.rawCases.length.toLocaleString("vi-VN")} ca).`;
  }
};

// Xuất file data_epidemiology.js chuẩn hóa toàn hệ thống (1-Click Deploy)
window.exportDataEpidemiologyJs = function() {
  if (!state.rawCases || state.rawCases.length === 0) {
    alert("Không có dữ liệu ca bệnh để xuất!");
    return;
  }

  const cases = state.rawCases;
  const disease_stats = {};
  const diag_type_stats = {};
  const status_stats = {};
  const wardCounts = {};
  const monthlyCounts = {};

  let total_sxh = 0;
  let total_tcm = 0;
  let total_cum = 0;
  let total_lao = 0;
  let total_soi = 0;
  let total_sot_ret = 0;

  cases.forEach(c => {
    // Nhóm bệnh
    const grp = c.grp || "KHAC";
    disease_stats[grp] = (disease_stats[grp] || 0) + 1;
    if (grp === "SXH") total_sxh++;
    else if (grp === "TCM") total_tcm++;
    else if (grp === "CUM") total_cum++;
    else if (grp === "LAO") total_lao++;
    else if (grp === "SOI") total_soi++;
    else if (grp === "SOT_RET") total_sot_ret++;

    // Loại chẩn đoán
    const type = c.type || "Nghi ngờ (lâm sàng)";
    diag_type_stats[type] = (diag_type_stats[type] || 0) + 1;

    // Tình trạng điều trị
    const st = c.st || "Điều trị nội trú";
    status_stats[st] = (status_stats[st] || 0) + 1;

    // Phường xã
    if (c.w) wardCounts[c.w] = (wardCounts[c.w] || 0) + 1;

    // Tháng
    if (c.dt && c.dt.length >= 7) {
      const m = c.dt.substring(0, 7);
      if (/^\d{4}-\d{2}$/.test(m)) {
        monthlyCounts[m] = (monthlyCounts[m] || 0) + 1;
      }
    }
  });

  const top_wards = Object.entries(wardCounts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 25);

  const monthly_trend = Object.keys(monthlyCounts)
    .sort()
    .map(m => ({ month: m, count: monthlyCounts[m] }));

  const summary = {
    total_cases: cases.length,
    total_sxh,
    total_tcm,
    total_cum,
    total_lao,
    total_soi,
    total_sot_ret,
    disease_stats,
    diag_type_stats,
    status_stats,
    top_wards,
    monthly_trend
  };

  const fileData = {
    summary,
    cases
  };

  const jsContent = "window.EPIDEMIOLOGY_DATA = " + JSON.stringify(fileData) + ";\n";
  const blob = new Blob([jsContent], { type: "application/javascript;charset=utf-8" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = "data_epidemiology.js";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);

  alert(`Đã xuất thành công file data_epidemiology.js (${cases.length.toLocaleString('vi-VN')} ca bệnh).\n\nBạn có thể copy/ghi đè file này vào thư mục dự án và commit lên GitHub để áp dụng vĩnh viễn cho tất cả mọi người dùng trên host!`);
};

// ĐỒNG BỘ BẢN ĐỒ VỚI HỆ THỐNG PHÂN QUYỀN TRẠM Y TẾ
// ============================================================================

function flyToUserArea(user) {
  if (!map) return;
  const mapEl = document.getElementById("map");
  if (!mapEl || mapEl.style.display === "none" || !user) {
    return; // Không thực hiện flyTo khi bản đồ đang ẩn hoặc chưa đăng nhập
  }

  if (user.role === 'ADMIN' || user.role === 'SYT') {
    map.flyTo([16.0544, 108.2022], 12, { duration: 1.2 });
    return;
  }

  // Ưu tiên tìm tâm từ các Ổ dịch nhỏ SXH thuộc địa bàn TYT / UBND
  const wardOdns = (state.odnList || []).filter(o => o.ward === user.ward && typeof o.lat === "number" && !isNaN(o.lat));
  if (wardOdns.length > 0) {
    let sumLat = 0, sumLng = 0;
    const sample = wardOdns.slice(0, 30);
    sample.forEach(o => { sumLat += o.lat; sumLng += o.lng; });
    map.flyTo([sumLat / sample.length, sumLng / sample.length], 14, { duration: 1.4 });
    return;
  }

  // Fallback: tìm trong bảng tọa độ chuẩn 94 Xã/Phường
  const wardCoord = (window.WARD_COORDS_MAP || {})[user.ward];
  if (wardCoord && wardCoord.length === 2) {
    map.flyTo(wardCoord, 14, { duration: 1.4 });
    return;
  }

  // Fallback: tìm trong danh mục cơ sở y tế
  const fac = (window.DANANG_FACILITIES || []).find(f => f.ward === user.ward && f.lat && f.lng);
  if (fac) {
    map.flyTo([fac.lat, fac.lng], 14, { duration: 1.4 });
    return;
  }

  map.flyTo([16.0544, 108.2022], 13, { duration: 1.2 });
}

// Lắng nghe sự kiện đăng nhập / đăng xuất để đồng bộ dữ liệu và bản đồ
window.addEventListener('auth:change', (e) => {
  const user = e.detail ? e.detail.user : null;
  if (!user) {
    state.activeDisease = "ALL";
    state.activeDiagType = "ALL";
    state.activeWard = "ALL";
    state.activeStatus = "ALL";
    state.activeMonth = "ALL";
    state.odnFilterWeek = "ALL";
    state.odnFilterWard = "ALL";
    state.odnFilterStatus = "ALL";
    state.odnFilterCoord = "ALL";
    state.sidebarMapMode = "odn";
    state.currentMainView = "dashboard";
    if (window.tvWallboard?.isActive && window.tvWallboard.isActive()) {
      window.tvWallboard.exit();
    }
  } else {
    state.sidebarMapMode = "odn";
  }
  populateWardDropdown();
  populateOdnFilters();
  initTimeSliderRange();
  if (user) {
    flyToUserArea(user);
    applyOdnFilters();
    applyFilters();
    updateGuestDashboard();
    setGuestSection(state.activeGuestSection || "sec-overview");
    if (window._pendingTvMode && window.tvWallboard?.enter) {
      window._pendingTvMode = false;
      setTimeout(() => window.tvWallboard.enter(), 150);
    }
  }
  if (window.cdcWatermark) window.cdcWatermark.sync();
});

// ============================================================================
// V4.7 MENU DỌC BÊN CẠNH, THU GỌN DANH SÁCH, MAP FULLSCREEN & 3 MỤC BÁO CÁO
// ============================================================================
function resizeVisibleGuestCharts() {
  if (!state.guestCharts) return;
  Object.values(state.guestCharts).forEach(ch => {
    if (ch && typeof ch.resize === "function") {
      try { ch.resize(); } catch (_) {}
    }
  });
}

window.setGuestSection = function(secKey) {
  const next = secKey || "sec-overview";
  state.activeGuestSection = next;

  document.querySelectorAll("#guest-side-nav .gsn-item").forEach(btn => {
    btn.classList.toggle("active", next !== "all" && btn.dataset.sec === next);
  });
  const allBtn = document.getElementById("btn-guest-view-all");
  if (allBtn) allBtn.classList.toggle("active", next === "all");

  document.querySelectorAll(".guest-section-block").forEach(blk => {
    const isVisible = next === "all" || blk.dataset.guestSec === next;
    blk.classList.toggle("guest-sec-hidden", !isVisible);
  });

  if (window.authService?.isAuthenticated()) {
    const secNames = {
      "sec-overview": "Tổng quan & KPI",
      "sec-infectious": "Bảng 9 bệnh truyền nhiễm",
      "sec-curves": "Đường cong dịch tễ & FETP",
      "sec-clinical": "SXHD nặng & Xét nghiệm",
      "sec-hotspots": "Điểm nóng & I.3/VI",
      "sec-districts": "So sánh 15 Địa bàn",
      "sec-gis": "Bản đồ GIS 94 Xã",
      "all": "Xem toàn bộ báo cáo"
    };
    const secLabel = secNames[next] || next;
    window.authService.updateSessionHeartbeat(secLabel);
    window.authService.recordAuditEvent("VIEW_ACCESS", { status: "ONLINE", details: `Xem phân khu: ${secLabel}` });
  }
  if (window.cdcWatermark) window.cdcWatermark.sync();

  setTimeout(() => {
    resizeVisibleGuestCharts();
    if (next === "sec-gis" || next === "all") {
      if (map) {
        try {
          map.invalidateSize();
          updateEpidemiologyLayers();
        } catch (_) {}
      }
    }
  }, 55);
};

function renderListExpandBar(barId, listKey, shownCount, totalCount, unitLabel, isSearchActive = false) {
  const bar = document.getElementById(barId);
  if (!bar) return;
  const isExpanded = Boolean(state.expandedLists && state.expandedLists[listKey]);
  if (isSearchActive || (totalCount <= 6 && !isExpanded && listKey !== "homeGisList") || (totalCount <= 8 && !isExpanded && listKey === "homeGisList") || totalCount === 0) {
    bar.style.display = "none";
    bar.innerHTML = "";
    return;
  }
  bar.style.display = "flex";
  const btnText = isExpanded
    ? `<i class="fa-solid fa-compress"></i> Thu gọn danh sách`
    : `<i class="fa-solid fa-expand"></i> Xem chi tiết tất cả (${totalCount})`;
  bar.innerHTML = `
    <span>Đang hiển thị <b>${shownCount}</b> / <b>${totalCount}</b> ${unitLabel}</span>
    <button type="button" class="btn-list-expand" onclick="toggleListExpand('${listKey}')">${btnText}</button>
  `;
}

window.toggleListExpand = function(listKey) {
  if (!state.expandedLists) state.expandedLists = {};
  state.expandedLists[listKey] = !state.expandedLists[listKey];
  if (listKey === "hotspotsAreas") renderExecutiveHotspots();
  else if (listKey === "priority20") renderPriorityWardsTable();
  else if (listKey === "campaign2w") renderCampaignMucVI();
  else if (listKey === "districtsRisk" || listKey === "districtsTable") renderGuestDistrictsView();
  else if (listKey === "homeGisList") renderHomeGisWardList();
};

window.toggleGisControlDrawer = function(which) {
  const el = document.getElementById(which === "legend" ? "gis-map-legend" : "gis-layer-control");
  if (!el) return;
  el.classList.toggle("is-collapsed");
};

window.toggleHomeGisFullscreen = function(forceState) {
  const sec = document.getElementById("home-gis-section");
  if (!sec) return;
  const next = typeof forceState === "boolean" ? forceState : !sec.classList.contains("home-gis-fullscreen");
  state.homeGisFullscreen = next;
  sec.classList.toggle("home-gis-fullscreen", next);
  document.body.style.overflow = next ? "hidden" : "";

  const html = next
    ? `<i class="fa-solid fa-compress"></i> <span>Thu gọn</span>`
    : `<i class="fa-solid fa-expand"></i> <span>Toàn màn hình</span>`;
  ["btn-home-gis-fullscreen-hdr", "btn-home-gis-fullscreen"].forEach(id => {
    const btn = document.getElementById(id);
    if (btn) btn.innerHTML = html;
  });

  setTimeout(() => {
    if (map) {
      try { map.invalidateSize(); } catch (_) {}
    }
  }, 90);
};

// ============================================================================
// MỤC 1, 2, 3 BÁO CÁO TUẦN (9 BỆNH, SXHD NẶNG, XÉT NGHIỆM MAC/PL)
// ============================================================================
function getLatestInfectiousReportWeek() {
  const macro = window.CDC_2026_MACRO_DATA;
  const rep = window.CDC_REPORTS_2026_DATA;
  const baseWk = macro?.currentReportWeek || rep?.defaultReportWeek || 50;
  if (typeof detectOngoingDataWeek === "function") {
    return detectOngoingDataWeek(macro);
  }
  return Math.max(baseWk, rep?.ongoingWeek || baseWk);
}

function initInfectiousWeekSelector() {
  const sel = document.getElementById("infectious-week-select");
  if (!sel) return;
  const macro = window.CDC_2026_MACRO_DATA;
  const rep = window.CDC_REPORTS_2026_DATA;
  const reportWk = macro?.currentReportWeek || rep?.defaultReportWeek || 50;
  const latestActiveWk = getLatestInfectiousReportWeek();
  const maxWk = Math.min(52, Math.max(latestActiveWk, rep?.ongoingWeek || reportWk));
  if (!state.infectiousWeek || state.infectiousWeek > maxWk) {
    state.infectiousWeek = reportWk;
  }
  const ranges = rep?.weekRanges || macro?.weekRanges || [];
  let html = "";
  for (let w = maxWk; w >= 1; w--) {
    const r = ranges.find(x => (x.week || x.num) === w);
    const dtPart = r && r.fromLabel && r.toLabel
      ? ` (${r.fromLabel}–${r.toLabel})`
      : (r && r.from && r.to ? ` (${r.from.substring(0,5)}–${r.to.substring(0,5)})` : "");
    const tag = w > reportWk
      ? " • Tuần mới (đang cập nhật)"
      : (w === reportWk ? " • Kỳ BC gần nhất" : "");
    html += `<option value="${w}" ${w === state.infectiousWeek ? "selected" : ""}>Tuần ${w}${dtPart}${tag}</option>`;
  }
  sel.innerHTML = html;
}

window.setInfectiousWeek = function(wk) {
  state.infectiousWeek = Math.max(1, Math.min(52, parseInt(wk, 10) || getLatestInfectiousReportWeek()));
  const sel = document.getElementById("infectious-week-select");
  if (sel) sel.value = String(state.infectiousWeek);
  renderInfectiousWeeklySection();
};

window.stepInfectiousWeek = function(delta) {
  const maxWk = Math.min(52, Math.max(getLatestInfectiousReportWeek(), window.CDC_REPORTS_2026_DATA?.ongoingWeek || 50));
  const next = Math.max(1, Math.min(maxWk, (state.infectiousWeek || maxWk) + delta));
  window.setInfectiousWeek(next);
};

window.setInfectiousWeekLatest = function() {
  window.setInfectiousWeek(getLatestInfectiousReportWeek());
};

function formatWeekDeltaBadge(prev, curr, isOdnTcm = false) {
  if (prev === 0 && curr === 0) {
    const txt = isOdnTcm ? "Không ghi nhận" : "Không thay đổi";
    return `<span class="rep-badge rep-delta-flat">${txt}</span>`;
  }
  if (prev === 0 && curr > 0) {
    return `<span class="rep-badge rep-delta-up">Tăng ${String(curr).padStart(2, "0")} ca</span>`;
  }
  if (curr === prev) {
    return `<span class="rep-badge rep-delta-flat">Không thay đổi</span>`;
  }
  const pct = Math.round(((curr - prev) / prev) * 100);
  if (pct > 0) {
    return `<span class="rep-badge rep-delta-up">Tăng ${String(pct).padStart(2, "0")}%</span>`;
  }
  return `<span class="rep-badge rep-delta-down">Giảm ${String(Math.abs(pct)).padStart(2, "0")}%</span>`;
}

function formatYearCompareBadge(cum, base2025) {
  if (base2025 === 0 && cum === 0) {
    return `<span class="rep-badge rep-delta-flat">Không thay đổi</span>`;
  }
  if (base2025 === 0) {
    return `<span class="rep-badge rep-delta-up">Tăng ${String(cum).padStart(2, "0")} ca</span>`;
  }
  if (cum === base2025) {
    return `<span class="rep-badge rep-delta-flat">Không thay đổi</span>`;
  }
  if (cum > base2025) {
    const ratio = cum / base2025;
    if (ratio >= 1.45) {
      return `<span class="rep-badge rep-delta-up">Tăng ${ratio.toFixed(1).replace(".", ",")} lần</span>`;
    }
    return `<span class="rep-badge rep-delta-up">Tăng ${(cum - base2025).toLocaleString("vi-VN")} ca</span>`;
  }
  return `<span class="rep-badge rep-delta-down">Giảm ${(base2025 - cum).toLocaleString("vi-VN")} ca</span>`;
}

function renderInfectiousWeeklySection() {
  const tbody = document.getElementById("infectious-weekly-tbody");
  const subEl = document.getElementById("infectious-week-subtitle");
  const latestBtn = document.getElementById("btn-infectious-latest");
  const rep = window.CDC_REPORTS_2026_DATA;
  if (!tbody || !rep || !Array.isArray(rep.weeklyDiseases9)) return;

  const reportWk = window.CDC_2026_MACRO_DATA?.currentReportWeek || rep.defaultReportWeek || 50;
  const latestWk = getLatestInfectiousReportWeek();
  const wk = state.infectiousWeek || reportWk;
  const wkIdx = Math.max(0, Math.min(51, wk - 1));
  const ranges = rep.weekRanges || [];
  const r = ranges.find(x => x.week === wk);
  const dtStr = (r && r.fromLabel && r.toLabel) ? ` (${r.fromLabel} – ${r.toLabel})` : "";

  if (subEl) {
    const modeTag = wk > reportWk ? " • Tuần mới (đang cập nhật)" : (wk === reportWk ? " • Kỳ báo cáo gần nhất" : "");
    subEl.innerHTML = `Số liệu giám sát <b>Tuần ${wk}</b>${dtStr}${modeTag} • Đối chiếu Tuần ${Math.max(1, wk - 1)}, Cộng dồn 2026 và Cùng kỳ năm 2025`;
  }
  if (latestBtn) {
    latestBtn.classList.toggle("active", wk === latestWk);
    latestBtn.innerText = latestWk > reportWk ? `Tuần mới (T${latestWk})` : `Mới nhất (T${latestWk})`;
  }

  tbody.innerHTML = rep.weeklyDiseases9.map(item => {
    const arr = item.weekly2026 || [];
    const currVal = arr[wkIdx] || 0;
    const prevVal = wkIdx > 0 ? (arr[wkIdx - 1] || 0) : 0;
    const arrSum = arr.reduce((a, b) => a + (b || 0), 0);
    let cumVal = 0;
    for (let i = 0; i <= wkIdx; i++) cumVal += (arr[i] || 0);
    if (wk >= latestWk && item.cumTotal && item.cumTotal > arrSum) {
      cumVal = item.cumTotal;
    }
    const base2025 = (Array.isArray(item.weekly2025) && item.weekly2025.length > wkIdx && item.weekly2025[wkIdx] !== null && item.weekly2025[wkIdx] !== undefined)
      ? item.weekly2025[wkIdx]
      : (item.baseline2025 || 0);
    return `
      <tr>
        <td>
          <div style="font-weight:700; color:var(--text-main);">${item.label}</div>
          <div style="font-size:0.67rem; color:var(--text-muted);">${item.sourceNote || ""}</div>
        </td>
        <td style="text-align:right; font-weight:600;">${prevVal.toLocaleString("vi-VN")}</td>
        <td style="text-align:right; font-weight:800; color:var(--accent-cyan);">${currVal.toLocaleString("vi-VN")}</td>
        <td style="text-align:center;">${formatWeekDeltaBadge(prevVal, currVal, item.key === "odn_tcm")}</td>
        <td style="text-align:right; font-weight:800; color:var(--text-main);">${cumVal.toLocaleString("vi-VN")}</td>
        <td style="text-align:right; font-weight:600; color:var(--text-muted);">${base2025.toLocaleString("vi-VN")}</td>
        <td style="text-align:center;">${formatYearCompareBadge(cumVal, base2025)}</td>
      </tr>
    `;
  }).join("");
}

const cdcBarValueLabelsPlugin = {
  id: "cdcBarValueLabels",
  afterDatasetsDraw(chart) {
    if (!chart?.options?.plugins?.cdcBarValueLabels?.enabled) return;
    const { ctx } = chart;
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    ctx.save();
    ctx.font = "700 10px 'Fira Code', monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = isLight ? "#0f172a" : "#f8fafc";
    chart.data.datasets.forEach((ds, dsIndex) => {
      const meta = chart.getDatasetMeta(dsIndex);
      if (meta.hidden) return;
      meta.data.forEach((bar, i) => {
        const val = ds.data[i];
        if (!val || val <= 0) return;
        ctx.fillText(String(val), bar.x, bar.y - 5);
      });
    });
    ctx.restore();
  }
};

function initClinicalReportsCharts() {
  if (typeof Chart === "undefined") return;
  const heavyCanvas = document.getElementById("guest-chart-sxhd-heavy");
  if (heavyCanvas && !state.guestCharts.sxhdHeavy) {
    state.guestCharts.sxhdHeavy = new Chart(heavyCanvas, {
      type: "bar",
      plugins: [cdcBarValueLabelsPlugin],
      data: {
        labels: [],
        datasets: [{
          label: "Số ca SXHD nặng",
          data: [],
          backgroundColor: "rgba(239, 68, 68, 0.85)",
          borderRadius: 5,
          maxBarThickness: 38
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: 18, right: 10, left: 4, bottom: 2 } },
        plugins: {
          cdcBarValueLabels: { enabled: true },
          legend: { display: false },
          tooltip: {
            callbacks: {
              label: (ctx) => ` Số ca SXHD nặng: ${(ctx.parsed.y || 0).toLocaleString("vi-VN")} ca`
            }
          }
        },
        scales: {
          x: { ticks: { color: "#94a3b8", font: { size: 11, weight: "600" } }, grid: { display: false } },
          y: { beginAtZero: true, grace: "15%", ticks: { precision: 0, color: "#94a3b8", font: { size: 10 } }, grid: { color: "rgba(51,65,85,0.35)" } }
        }
      }
    });
  }

  const labCanvas = document.getElementById("guest-chart-lab-sxh");
  if (labCanvas && !state.guestCharts.labSxh) {
    state.guestCharts.labSxh = new Chart(labCanvas, {
      type: "bar",
      data: { labels: [], datasets: [] },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        animation: false,
        layout: { padding: { top: 10, right: 10, left: 4, bottom: 2 } },
        plugins: {
          legend: { position: "bottom", labels: { color: "#cbd5e1", boxWidth: 12, font: { size: 11 } } },
          tooltip: { mode: "index", intersect: false }
        },
        scales: {
          x: { stacked: true, ticks: { color: "#94a3b8", font: { size: 11, weight: "600" } }, grid: { display: false } },
          y: { stacked: true, beginAtZero: true, grace: "10%", ticks: { precision: 0, color: "#94a3b8", font: { size: 10 } }, grid: { color: "rgba(51,65,85,0.35)" } }
        }
      }
    });
  }
}

window.setHeavyChartMode = function(mode) {
  state.heavyChartMode = mode === "week" ? "week" : "month";
  document.getElementById("btn-heavy-month")?.classList.toggle("active", state.heavyChartMode === "month");
  document.getElementById("btn-heavy-week")?.classList.toggle("active", state.heavyChartMode === "week");
  renderSevereSxhdSection();
};

function renderSevereSxhdSection() {
  const rep = window.CDC_REPORTS_2026_DATA;
  const heavy = rep?.severeSxhd;
  if (!heavy) return;

  const badge = document.getElementById("gsn-badge-heavy");
  if (badge) badge.innerText = String(heavy.total || 0);

  const titleEl = document.getElementById("sxhd-heavy-title");
  const mode = state.heavyChartMode || "month";
  const unitText = mode === "week" ? "theo tuần khởi phát" : "theo tháng";
  if (titleEl) {
    const heavyPart = heavy.heavyCount ? `, ${heavy.heavyCount.toLocaleString("vi-VN")} ghi nhận phân độ nặng` : "";
    const deathPart = heavy.deaths ? `, ${heavy.deaths} tử vong` : "";
    titleEl.innerText = `Phân bố số ca SXHD nặng ${unitText} tại thành phố Đà Nẵng năm 2026 (n = ${(heavy.total || 0).toLocaleString("vi-VN")} ca${heavyPart}${deathPart})`;
  }

  const ch = state.guestCharts?.sxhdHeavy;
  if (!ch) return;

  if (mode === "week") {
    const arr = heavy.byWeek || [];
    const maxWk = Math.max(50, getLatestInfectiousReportWeek());
    const labels = [];
    const vals = [];
    for (let i = 0; i < maxWk; i++) {
      labels.push(`T${i + 1}`);
      vals.push(arr[i] || 0);
    }
    ch.data.labels = labels;
    ch.data.datasets[0].data = vals;
    ch.data.datasets[0].backgroundColor = vals.map(v => v >= 10 ? "rgba(220,38,38,0.9)" : "rgba(249,115,22,0.85)");
  } else {
    const arr = heavy.byMonth || [];
    ch.data.labels = Array.from({ length: 12 }, (_, i) => `Tháng ${i + 1}`);
    ch.data.datasets[0].data = arr;
    ch.data.datasets[0].backgroundColor = arr.map(v => v >= 20 ? "rgba(220,38,38,0.9)" : (v >= 5 ? "rgba(249,115,22,0.85)" : "rgba(56,189,248,0.8)"));
  }
  ch.update();
}

window.setLabChartMode = function(mode) {
  state.labChartMode = mode === "pl" ? "pl" : "mac";
  document.getElementById("btn-lab-mac")?.classList.toggle("active", state.labChartMode === "mac");
  document.getElementById("btn-lab-pl")?.classList.toggle("active", state.labChartMode === "pl");
  renderLabSxhSection();
};

function renderLabSxhSection() {
  const rep = window.CDC_REPORTS_2026_DATA;
  const lab = rep?.labSxh;
  const tbody = document.getElementById("lab-sxh-tbody");
  if (!lab || !tbody) return;

  const totalSxhCum = Math.max(1, window.CDC_2026_MACRO_DATA?.kpis?.sxh?.total2026 || 19780);
  const mac = lab.totals?.mac || {};
  const pl = lab.totals?.pl || {};
  const macPct = (((mac.sent || 0) / totalSxhCum) * 100).toFixed(1).replace(".", ",");
  const plPct = (((pl.sent || 0) / totalSxhCum) * 100).toFixed(1).replace(".", ",");

  tbody.innerHTML = `
    <tr>
      <td style="font-weight:700; color:var(--text-main);">MAC-ELISA</td>
      <td style="text-align:right; font-weight:800;">${(mac.sent || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:700; color:var(--accent-cyan);">${macPct}%</td>
      <td style="text-align:right; font-weight:700; color:#f97316;">${(mac.pos || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; color:var(--text-muted);">–</td>
      <td style="text-align:right; color:var(--text-muted);">–</td>
      <td style="text-align:right; color:var(--text-muted);">–</td>
      <td style="text-align:right; color:var(--text-muted);">–</td>
      <td style="text-align:right; font-weight:600; color:#10b981;">${(mac.neg || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:600; color:#eab308;">${(mac.equiv || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:600;">${(mac.pending || 0).toLocaleString("vi-VN")}</td>
    </tr>
    <tr>
      <td style="font-weight:700; color:var(--text-main);">Phân lập SXH (PL)</td>
      <td style="text-align:right; font-weight:800;">${(pl.sent || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:700; color:var(--accent-cyan);">${plPct}%</td>
      <td style="text-align:right; font-weight:700; color:#f97316;">${(pl.pos || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:700; color:#38bdf8;">${(pl.d1 || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:700; color:#ef4444;">${(pl.d2 || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right;">${(pl.d3 || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right;">${(pl.d4 || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right; font-weight:600; color:#10b981;">${(pl.neg || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right;">${(pl.equiv || 0).toLocaleString("vi-VN")}</td>
      <td style="text-align:right;">${(pl.pending || 0).toLocaleString("vi-VN")}</td>
    </tr>
  `;

  const ch = state.guestCharts?.labSxh;
  const months = lab.months || [];
  if (!ch || months.length === 0) return;

  ch.data.labels = months.map(m => m.label);
  if ((state.labChartMode || "mac") === "pl") {
    ch.data.datasets = [
      { label: "Dương tính D1", data: months.map(m => m.pl?.d1 || 0), backgroundColor: "rgba(56, 189, 248, 0.88)" },
      { label: "Dương tính D2", data: months.map(m => m.pl?.d2 || 0), backgroundColor: "rgba(239, 68, 68, 0.88)" },
      { label: "Dương tính D3", data: months.map(m => m.pl?.d3 || 0), backgroundColor: "rgba(168, 85, 247, 0.85)" },
      { label: "Dương tính D4", data: months.map(m => m.pl?.d4 || 0), backgroundColor: "rgba(236, 72, 153, 0.85)" },
      { label: "Âm tính", data: months.map(m => m.pl?.neg || 0), backgroundColor: "rgba(16, 185, 129, 0.78)" },
      { label: "Chưa có KQ", data: months.map(m => m.pl?.pending || 0), backgroundColor: "rgba(148, 163, 184, 0.7)" }
    ];
  } else {
    ch.data.datasets = [
      { label: "Dương tính", data: months.map(m => m.mac?.pos || 0), backgroundColor: "rgba(249, 115, 22, 0.88)" },
      { label: "Âm tính", data: months.map(m => m.mac?.neg || 0), backgroundColor: "rgba(16, 185, 129, 0.78)" },
      { label: "Nghi ngờ", data: months.map(m => m.mac?.equiv || 0), backgroundColor: "rgba(234, 179, 8, 0.85)" },
      { label: "Chưa có KQ", data: months.map(m => m.mac?.pending || 0), backgroundColor: "rgba(148, 163, 184, 0.7)" }
    ];
  }
  ch.update();
}

function parseCsvText(text) {
  const rows = [];
  let row = [];
  let cell = "";
  let inQuotes = false;
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (inQuotes) {
      if (c === '"' && text[i + 1] === '"') {
        cell += '"';
        i++;
      } else if (c === '"') {
        inQuotes = false;
      } else {
        cell += c;
      }
    } else if (c === '"') {
      inQuotes = true;
    } else if (c === ",") {
      row.push(cell);
      cell = "";
    } else if (c === "\r") {
      if (text[i + 1] === "\n") i++;
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else if (c === "\n") {
      row.push(cell);
      rows.push(row);
      row = [];
      cell = "";
    } else {
      cell += c;
    }
  }
  if (cell.length > 0 || row.length > 0) {
    row.push(cell);
    rows.push(row);
  }
  return rows;
}

function parseReportDateStr(str) {
  const s = String(str || "").trim();
  const m = s.match(/(\d{1,2})\/(\d{1,2})\/(\d{2,5})/);
  if (!m) return null;
  const d = parseInt(m[1], 10);
  const mo = parseInt(m[2], 10);
  let y = parseInt(m[3], 10);
  if (y < 100) y += 2000;
  if (y === 206 || y === 20226) y = 2026;
  if (y < 2024 || y > 2027 || mo < 1 || mo > 12 || d < 1 || d > 31) return null;
  return new Date(y, mo - 1, d);
}

function parseSheetInt(v) {
  const s = String(v || "").trim().replace(/\./g, "").replace(/,/g, "");
  return /^-?\d+$/.test(s) ? parseInt(s, 10) : 0;
}

async function fetchSheetCsvRows(sheetId, gid) {
  try {
    const r = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/export?format=csv&gid=${gid}`);
    if (r.ok) return parseCsvText(await r.text());
  } catch (_) {}
  const r2 = await fetch(`https://docs.google.com/spreadsheets/d/${sheetId}/gviz/tq?tqx=out:csv&gid=${gid}`);
  if (!r2.ok) throw new Error("CSV fetch failed");
  return parseCsvText(await r2.text());
}

async function syncReportsFromGoogleSheets() {
  const rep = window.CDC_REPORTS_2026_DATA;
  if (!rep || !rep.sources) return false;
  const { s1Id, s2Id, s3Id, gids } = rep.sources;
  const weekBounds = (rep.weekRanges || []).map(w => {
    const f = w.from ? new Date(w.from + "T00:00:00") : null;
    const t = w.to ? new Date(w.to + "T23:59:59") : null;
    return { week: w.week, f, t };
  });
  const dateToWk = (dt) => {
    if (!dt) return null;
    const ts = dt.getTime();
    const hit = weekBounds.find(b => b.f && b.t && ts >= b.f.getTime() && ts <= b.t.getTime());
    return hit ? hit.week : null;
  };
  const sumS1Matrix = (rows) => {
    const wk = new Array(52).fill(0);
    let hdrIdx = 2;
    let t1Col = 2;
    for (let idx = 0; idx < Math.min(6, rows.length); idx++) {
      const up = (rows[idx] || []).map(c => String(c || "").trim().toUpperCase());
      if (up.includes("T1") && up.includes("T10")) {
        hdrIdx = idx;
        t1Col = up.indexOf("T1");
        break;
      }
    }
    let seenWards = 0;
    for (let idx = hdrIdx + 1; idx < rows.length; idx++) {
      const r = rows[idx];
      if (!r) continue;
      const c0 = String(r[0] || "").trim().toLowerCase();
      const c1 = String(r[1] || "").trim();
      if (c0 === "tổng số" || c0 === "tổng" || c0 === "ttyt khu vực" || c1.toLowerCase().includes("tổng")) {
        if (seenWards > 15 || c0.startsWith("tổng")) break;
        continue;
      }
      if (!c1) continue;
      seenWards++;
      for (let i = 0; i < 52; i++) wk[i] += parseSheetInt(r[t1Col + i]);
    }
    return wk;
  };
  const aggS2 = (rows, filterFn, dateColFn, weekFallbackFn = null) => {
    let startIdx = 1;
    for (let idx = 0; idx < Math.min(10, rows.length); idx++) {
      const r = rows[idx] || [];
      const c0 = String(r[0] || "").trim().toUpperCase();
      const c1 = String(r[1] || "").trim().toUpperCase();
      if (c0 === "STT" || c1.startsWith("HỌ TÊN BỆNH NHÂN")) {
        startIdx = idx + 1;
      }
    }
    const wk = new Array(52).fill(0);
    let total = 0;
    rows.slice(startIdx).forEach(r => {
      const nm = (r[1] || "").trim();
      if (!nm || nm.toUpperCase().startsWith("HỌ TÊN") || !filterFn(r)) return;
      total++;
      const dt = dateColFn(r);
      let w = dateToWk(dt);
      if ((!w || (dt && dt.getFullYear() < 2026 && !(w === 1 && dt.getMonth() === 11))) && typeof weekFallbackFn === "function") {
        const fbW = weekFallbackFn(r);
        if (fbW >= 1 && fbW <= 52) w = fbW;
      }
      if (w >= 1 && w <= 52) wk[w - 1]++;
    });
    return { wk, total };
  };
  const isDn = (v) => String(v || "").toLowerCase().includes("đà nẵng");
  const isPos = (v) => String(v || "").toLowerCase().includes("dương");

  const results = await Promise.allSettled([
    fetchSheetCsvRows(s1Id, gids.caTcm),
    fetchSheetCsvRows(s1Id, gids.soOdnTcm),
    fetchSheetCsvRows(s1Id, gids.caCovid),
    fetchSheetCsvRows(s1Id, gids.table2026),
    fetchSheetCsvRows(s2Id, gids.dsDai),
    fetchSheetCsvRows(s2Id, gids.dsVnnb),
    fetchSheetCsvRows(s2Id, gids.dsHoGa),
    fetchSheetCsvRows(s2Id, gids.dsSoi),
    fetchSheetCsvRows(s2Id, gids.dsMpox),
    fetchSheetCsvRows(s2Id, gids.dsSxhd),
    fetchSheetCsvRows(s3Id, gids.labSxh)
  ]);

  let changed = false;
  const byKey = {};
  (rep.weeklyDiseases9 || []).forEach(d => { byKey[d.key] = d; });

  if (results[0].status === "fulfilled" && results[0].value.length > 20 && byKey.ca_tcm) {
    const w = sumS1Matrix(results[0].value);
    byKey.ca_tcm.weekly2026 = w;
    byKey.ca_tcm.cumTotal = w.reduce((a, b) => a + b, 0);
    changed = true;
  }
  if (results[1].status === "fulfilled" && results[1].value.length > 20 && byKey.odn_tcm) {
    const w = sumS1Matrix(results[1].value);
    byKey.odn_tcm.weekly2026 = w;
    byKey.odn_tcm.cumTotal = w.reduce((a, b) => a + b, 0);
    changed = true;
  }
  if (results[2].status === "fulfilled" && results[2].value.length > 20 && byKey.covid) {
    const w = sumS1Matrix(results[2].value);
    byKey.covid.weekly2026 = w;
    byKey.covid.cumTotal = w.reduce((a, b) => a + b, 0);
    changed = true;
  }
  if (results[3].status === "fulfilled") {
    const t26 = results[3].value;
    let t1_2025_col = 10;
    for (let idx = 0; idx < Math.min(4, t26.length); idx++) {
      const up = (t26[idx] || []).map(c => String(c || "").trim().toUpperCase());
      if (up.includes("T1") && up.includes("T10")) {
        t1_2025_col = up.indexOf("T1");
        break;
      }
    }
    t26.slice(0, 10).forEach(r => {
      const lbl = (r[1] || "").trim().toLowerCase();
      if (lbl === "ca tcm" && byKey.ca_tcm) {
        const b25 = parseSheetInt(r[6]) || byKey.ca_tcm.baseline2025;
        byKey.ca_tcm.baseline2025 = b25;
        const arr25 = [];
        for (let i = 0; i < 52; i++) {
          const val = (t1_2025_col + i < r.length && String(r[t1_2025_col + i] || "").trim() !== "")
            ? parseSheetInt(r[t1_2025_col + i]) : b25;
          arr25.push(val);
        }
        byKey.ca_tcm.weekly2025 = arr25;
        changed = true;
      }
      if (lbl === "odn tcm" && byKey.odn_tcm) {
        const b25 = parseSheetInt(r[6]) || byKey.odn_tcm.baseline2025;
        byKey.odn_tcm.baseline2025 = b25;
        const arr25 = [];
        for (let i = 0; i < 52; i++) {
          const val = (t1_2025_col + i < r.length && String(r[t1_2025_col + i] || "").trim() !== "")
            ? parseSheetInt(r[t1_2025_col + i]) : b25;
          arr25.push(val);
        }
        byKey.odn_tcm.weekly2025 = arr25;
        changed = true;
      }
    });
  }
  if (results[4].status === "fulfilled" && byKey.dai) {
    const res = aggS2(results[4].value, r => isDn(r[9]) && isPos(r[31]), r => parseReportDateStr((r[30] || "").trim() ? r[30] : r[32]));
    byKey.dai.weekly2026 = res.wk; byKey.dai.cumTotal = res.total; changed = true;
  }
  if (results[5].status === "fulfilled" && byKey.vnnb) {
    const res = aggS2(results[5].value, r => isDn(r[8]) && isPos(r[14]), r => parseReportDateStr((r[11] || "").trim() ? r[11] : ((r[10] || "").trim() ? r[10] : r[12])));
    byKey.vnnb.weekly2026 = res.wk; byKey.vnnb.cumTotal = res.total;
    byKey.vnnb.sourceNote = "Sheet DS VNNB (ca + Đà Nẵng, theo ngày nhập viện)";
    changed = true;
  }
  if (results[6].status === "fulfilled" && byKey.hoga) {
    const res = aggS2(results[6].value, r => isDn(r[9]) && isPos(r[16]), r => parseReportDateStr(r[17]));
    byKey.hoga.weekly2026 = res.wk; byKey.hoga.cumTotal = res.total; changed = true;
  }
  if (results[7].status === "fulfilled") {
    const soiRows = results[7].value;
    const getTuanBc = (r) => { const w = parseSheetInt(r[24]); return (w >= 1 && w <= 52) ? w : null; };
    if (byKey.spb_nghi_soi) {
      const rSpb = aggS2(soiRows, r => isDn(r[10]), r => parseReportDateStr(r[16]), getTuanBc);
      byKey.spb_nghi_soi.weekly2026 = rSpb.wk; byKey.spb_nghi_soi.cumTotal = rSpb.total;
    }
    if (byKey.soi) {
      const rSoi = aggS2(soiRows, r => isDn(r[10]) && isPos(r[20]), r => parseReportDateStr(r[17]), getTuanBc);
      byKey.soi.weekly2026 = rSoi.wk; byKey.soi.cumTotal = rSoi.total;
    }
    changed = true;
  }
  if (results[8].status === "fulfilled" && byKey.mpox) {
    const res = aggS2(results[8].value, r => isDn(r[9]) && isPos(r[14]), r => parseReportDateStr(r[15]));
    byKey.mpox.weekly2026 = res.wk; byKey.mpox.cumTotal = res.total; changed = true;
  }
  if (results[9].status === "fulfilled") {
    const sxhdRows = results[9].value;
    let sxhdStart = 1;
    for (let idx = 0; idx < Math.min(5, sxhdRows.length); idx++) {
      if (String(sxhdRows[idx]?.[0] || "").trim().toUpperCase() === "STT") sxhdStart = idx + 1;
    }
    const byM = new Array(12).fill(0);
    const byW = new Array(52).fill(0);
    let tot = 0, heavyCount = 0, deaths = 0;
    sxhdRows.slice(sxhdStart).forEach(r => {
      const nm = (r[1] || "").trim();
      if (!nm || !isDn(r[7])) return;
      const dt = parseReportDateStr(r[9]) || parseReportDateStr(r[8]);
      if (!dt) return;
      tot++;
      const pd = String(r[16] || "").toLowerCase();
      if (pd.includes("nặng") || pd.includes("tử vong")) heavyCount++;
      if (pd.includes("tử vong")) deaths++;
      byM[dt.getMonth()]++;
      const w = dateToWk(dt);
      if (w >= 1 && w <= 52) byW[w - 1]++;
    });
    if (tot > 0) {
      rep.severeSxhd = { total: tot, heavyCount, deaths, byMonth: byM, byWeek: byW };
      changed = true;
    }
  }
  if (results[10].status === "fulfilled") {
    const months = [];
    let totMac = rep.labSxh?.totals?.mac;
    let totPl = rep.labSxh?.totals?.pl;
    results[10].value.forEach(r => {
      const lbl = String(r[0] || "").trim();
      const mm = lbl.match(/^Tháng\s*(\d{1,2})$/i);
      if (mm) {
        const d1 = parseSheetInt(r[11]), d2 = parseSheetInt(r[12]), d3 = parseSheetInt(r[13]), d4 = parseSheetInt(r[14]);
        months.push({
          month: parseInt(mm[1], 10),
          label: `Tháng ${mm[1]}`,
          mac: { sent: parseSheetInt(r[1]), pending: parseSheetInt(r[2]), tested: parseSheetInt(r[3]), pos: parseSheetInt(r[4]), neg: parseSheetInt(r[5]), equiv: parseSheetInt(r[6]) },
          pl: { sent: parseSheetInt(r[8]), pending: parseSheetInt(r[9]), tested: parseSheetInt(r[10]), d1, d2, d3, d4, pos: d1 + d2 + d3 + d4, neg: parseSheetInt(r[15]) }
        });
      } else if (lbl.toLowerCase().startsWith("tổng")) {
        const d1 = parseSheetInt(r[11]), d2 = parseSheetInt(r[12]), d3 = parseSheetInt(r[13]), d4 = parseSheetInt(r[14]);
        totMac = { sent: parseSheetInt(r[1]), pending: parseSheetInt(r[2]), tested: parseSheetInt(r[3]), pos: parseSheetInt(r[4]), neg: parseSheetInt(r[5]), equiv: parseSheetInt(r[6]) };
        totPl = { sent: parseSheetInt(r[8]), pending: parseSheetInt(r[9]), tested: parseSheetInt(r[10]), d1, d2, d3, d4, pos: d1 + d2 + d3 + d4, neg: parseSheetInt(r[15]), equiv: 0 };
      }
    });
    if (months.length > 0) {
      rep.labSxh = { months, totals: { mac: totMac, pl: totPl } };
      changed = true;
    }
  }
  return changed;
}
