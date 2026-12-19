/**
 * ============================================================================
 * CDC ĐÀ NẴNG - MODULE XÁC THỰC, PHÂN QUYỀN & QUẢN TRỊ TÀI KHOẢN (RBAC)
 * Hoạt động độc lập, bảo mật cao: SHA-256 + Salt, Anti-Brute Force, Session Expiry
 * ============================================================================
 */

const AUTH_STORAGE_KEY = "CDC_EPIDEMIOLOGY_USERS_DB_V4";
const AUTH_SESSION_KEY = "CDC_EPIDEMIOLOGY_SESSION_V4";
const AUTH_TOKEN_KEY = "CDC_AUTH_TOKEN_V5";
const AUTH_ATTEMPTS_KEY = "CDC_AUTH_ATTEMPTS_V4";
const AUTH_AUDIT_LOG_KEY = "CDC_AUTH_AUDIT_LOG_V1";
const MAX_AUDIT_LOGS = 600;

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000; // Khóa 5 phút nếu nhập sai quá 5 lần
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;  // Phiên đăng nhập có hiệu lực 8 tiếng

// Danh sách chính xác 94 Xã / Phường / Đặc khu sau sắp xếp địa giới hành chính TP. Đà Nẵng
const DANANG_WARDS_LIST = [
  "Phường Ngũ Hành Sơn", "Phường Thanh Khê", "Phường An Khê", "Phường Hòa Khánh", "Phường Sơn Trà",
  "Phường Hòa Xuân", "Phường Cẩm Lệ", "Phường An Hải", "Phường Điện Bàn Đông", "Phường Liên Chiểu",
  "Phường Hội An Tây", "Phường Hòa Cường", "Phường Hải Vân", "Phường Hải Châu", "Xã Thăng Bình",
  "Phường Điện Bàn Bắc", "Xã Xuân Phú", "Phường Hội An Đông", "Xã Nam Phước", "Phường Hội An",
  "Xã Duy Xuyên", "Xã Duy Nghĩa", "Phường Điện Bàn", "Xã Điện Bàn Tây", "Xã Thăng An",
  "Xã Hòa Tiến", "Xã Thu Bồn", "Phường An Thắng", "Phường Bàn Thạch", "Xã Chiên Đàn",
  "Xã Thăng Điền", "Xã Đại Lộc", "Xã Núi Thành", "Xã Tam Xuân", "Xã Tây Hồ",
  "Xã Hòa Vang", "Phường Quảng Phú", "Xã Đồng Dương", "Phường Tam Kỳ", "Xã Thạnh Bình",
  "Xã Bà Nà", "Xã Tam Anh", "Xã Gò Nổi", "Phường Hương Trà", "Xã Thăng Trường",
  "Xã Tiên Phước", "Xã Quế Sơn Trung", "Xã Quế Sơn", "Xã Thăng Phú", "Xã Thạnh Mỹ",
  "Xã Phú Ninh", "Xã Hà Nha", "Xã Avương", "Xã Lãnh Ngọc", "Xã Phú Thuận",
  "Xã Vu Gia", "Xã Sơn Cẩm Hà", "Xã Trà My", "Xã Bến Giằng", "Xã Nông Sơn",
  "Xã Bến Hiên", "Xã Hiệp Đức", "Xã Việt An", "Xã Tam Mỹ", "Xã Thượng Đức",
  "Xã Quế Phước", "Xã Trà Đốc", "Xã Trà Leng", "Xã Khâm Đức", "Xã Tây Giang",
  "Xã Nam Trà My", "Xã Trà Tập", "Xã Trà Tân", "Xã Trà Liên", "Xã Đức Phú",
  "Đặc khu Hoàng Sa", "Xã Trà Giáp", "Xã Phước Hiệp", "Xã Sông Kôn", "Xã Trà Linh",
  "Xã La Êê", "Xã Sông Vàng", "Xã Tân Hiệp", "Xã Phước Thành", "Xã Tam Hải",
  "Xã Phước Năng", "Xã Trà Vân", "Xã Hùng Sơn", "Xã Phước Chánh", "Xã Phước Trà",
  "Xã La Dêê", "Xã Đông Giang", "Xã Đắc Pring", "Xã Nam Giang"
];
const LEGACY_NON_DANANG_USERNAMES = new Set([
  "tyt_binhson", "ubnd_binhson",
  "tyt_vantuong", "ubnd_vantuong",
  "tyt_binhminh", "ubnd_binhminh",
  "tyt_chanmaylangco", "ubnd_chanmaylangco",
  "tyt_nghialo", "ubnd_nghialo",
  "tyt_binhchuong", "ubnd_binhchuong"
]);
window.DANANG_WARDS_LIST = DANANG_WARDS_LIST;

// TIỆN ÍCH MẬT MÃ HỌC (TỰ ĐỘNG THÍCH ỨNG CẢ WEB CRYPTO LẪN FALLBACK TRÊN MỌI MÔI TRƯỜNG)
async function generateSalt() {
  if (typeof window !== "undefined" && window.crypto && typeof window.crypto.getRandomValues === "function") {
    try {
      const array = new Uint8Array(16);
      window.crypto.getRandomValues(array);
      return Array.from(array).map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (e) {}
  }
  let s = "";
  for (let i = 0; i < 32; i++) {
    s += Math.floor(Math.random() * 16).toString(16);
  }
  return s;
}

async function hashPassword(password, salt) {
  const combined = (password || "") + ":" + (salt || "");
  
  // 1. Thử Web Crypto API nếu môi trường hỗ trợ (HTTPS hoặc localhost)
  if (typeof window !== "undefined" && window.crypto && window.crypto.subtle) {
    try {
      const enc = new TextEncoder();
      const data = enc.encode(combined);
      const hashBuffer = await window.crypto.subtle.digest("SHA-256", data);
      const hashArray = Array.from(new Uint8Array(hashBuffer));
      return hashArray.map(b => b.toString(16).padStart(2, "0")).join("");
    } catch (e) {
      console.warn("Web Crypto không khả dụng, chuyển sang thư viện SHA-256:", e);
    }
  }

  // 2. Dự phòng bằng thư viện SHA-256 thuần (hoạt động 100% trên HTTP, IP, mọi trình duyệt)
  if (typeof window !== "undefined" && typeof window.sha256 === "function") {
    return window.sha256(combined);
  }
  if (typeof sha256 === "function") {
    return sha256(combined);
  }

  return combined;
}

// HÀM TỰ ĐỘNG SINH TÊN ĐĂNG NHẬP CHUẨN HÓA CHO 94 TRẠM Y TẾ / UBND XÃ/PHƯỜNG
function normalizeWardSlug(ward) {
  let clean = (ward || "").replace(/^(Phường|Xã|Đặc khu)\s+/i, "");
  return clean.normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d").replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}
function getTYTUsername(ward) {
  return "tyt_" + normalizeWardSlug(ward);
}
function getUBNDUsername(ward) {
  return "ubnd_" + normalizeWardSlug(ward);
}
window.getTYTUsername = getTYTUsername;
window.getUBNDUsername = getUBNDUsername;

// TỰ ĐỘNG KHỞI TẠO CƠ SỞ DỮ LIỆU TÀI KHOẢN (1 ADMIN CDC + 1 SYT + 94 TRẠM Y TẾ + 94 UBND XÃ/PHƯỜNG)
// Phân quyền mặc định:
//   - admin: admin123 (Xem toàn TP + Xem chi tiết ca bệnh + Quản trị phân quyền)
//   - syt:   syt123   (Sở Y tế TP. Đà Nẵng — Quyền ngang cấp CDC, xem toàn TP & quản trị phân quyền)
//   - 94 TYT (tyt_<tenxa>): tyt123 (Chỉ xem Ổ dịch nhỏ SXH trên địa bàn để xử lý, ẩn chi tiết ca bệnh)
//   - 94 UBND (ubnd_<tenxa>): ubnd123 (Chỉ xem Ổ dịch nhỏ SXH trên địa bàn để chỉ đạo xử lý, ẩn chi tiết ca bệnh)
function buildPreseededUsers() {
  const hashFn = (typeof window !== "undefined" && typeof window.sha256 === "function")
    ? window.sha256
    : (str) => {
        let h = 0;
        for (let i = 0; i < str.length; i++) h = ((h << 5) - h) + str.charCodeAt(i) | 0;
        return Math.abs(h).toString(16).padStart(32, "0");
      };

  const sytSalt = hashFn("SALT_CDC_syt").substring(0, 32);
  const users = [
    {
      username: "admin",
      passwordHash: "d50395e409e5c15744e7769f4f8933f17e1e38f8e031ebcb364b17cec01b6b2f",
      salt: "21114ba7bef6c4e948babb172319676b",
      name: "Quản Trị Viên CDC Đà Nẵng",
      role: "ADMIN",
      ward: "ALL",
      district: "Toàn thành phố",
      canViewCaseDetails: true,
      mustChangePassword: false,
      registrationStatus: "ACTIVE",
      createdAt: "2026-11-23T08:42:40.066Z"
    },
    {
      username: "syt",
      passwordHash: hashFn("syt123:" + sytSalt),
      salt: sytSalt,
      name: "Sở Y Tế TP. Đà Nẵng (SYT)",
      role: "SYT",
      ward: "ALL",
      district: "Toàn thành phố",
      canViewCaseDetails: true,
      mustChangePassword: false,
      registrationStatus: "ACTIVE",
      createdAt: "2026-12-18T00:00:00.000Z"
    }
  ];

  DANANG_WARDS_LIST.forEach(ward => {
    const tytUser = getTYTUsername(ward);
    const tytSalt = hashFn("SALT_CDC_" + tytUser).substring(0, 32);
    users.push({
      username: tytUser,
      passwordHash: hashFn("tyt123:" + tytSalt),
      salt: tytSalt,
      name: "Trạm Y Tế " + ward,
      role: "TYT",
      ward: ward,
      district: ward,
      canViewCaseDetails: false,
      mustChangePassword: true,
      createdAt: "2026-11-23T08:42:40.066Z"
    });

    const ubndUser = getUBNDUsername(ward);
    const ubndSalt = hashFn("SALT_CDC_" + ubndUser).substring(0, 32);
    users.push({
      username: ubndUser,
      passwordHash: hashFn("ubnd123:" + ubndSalt),
      salt: ubndSalt,
      name: "UBND " + ward,
      role: "UBND",
      ward: ward,
      district: ward,
      canViewCaseDetails: false,
      mustChangePassword: true,
      createdAt: "2026-12-09T03:00:00.000Z"
    });
  });

  return users;
}

class SecureAuthService {
  constructor() {
    this.serverMode = false;
    this.serverInfo = null;
    this._usersCache = null;
    this.currentUser = this.loadValidSession();
    this.readyPromise = this.initBackend();
  }

  getToken() {
    try { return localStorage.getItem(AUTH_TOKEN_KEY) || ""; } catch (_) { return ""; }
  }

  setToken(token) {
    try {
      if (token) localStorage.setItem(AUTH_TOKEN_KEY, token);
      else localStorage.removeItem(AUTH_TOKEN_KEY);
    } catch (_) {}
  }

  async apiFetch(url, options = {}) {
    const headers = Object.assign({ "Content-Type": "application/json" }, options.headers || {});
    const token = this.getToken();
    if (token) headers.Authorization = `Bearer ${token}`;
    const res = await fetch(url, Object.assign({}, options, { headers }));
    const data = await res.json().catch(() => ({}));
    return { ok: res.ok, status: res.status, data };
  }

  async initBackend() {
    try {
      const r = await fetch("/api/health", { cache: "no-store" });
      if (!r.ok) return false;
      const info = await r.json().catch(() => null);
      if (info && info.ok && info.db === "connected") {
        this.serverMode = true;
        this.serverInfo = info;
        const token = this.getToken();
        if (token) {
          const me = await this.apiFetch("/api/auth/me", { cache: "no-store" });
          if (me.ok && me.data?.user) {
            this.currentUser = me.data.user;
            try {
              const existingMeta = this.getSessionMetadata() || {};
              localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
                user: me.data.user,
                loggedInAt: me.data.user.loggedInAt || existingMeta.loggedInAt || Date.now(),
                lastSeenAt: Date.now(),
                expiresAt: me.data.user.expiresAt || (Date.now() + SESSION_TTL_MS)
              }));
            } catch (_) {}
            window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: this.currentUser } }));
          } else if (me.status === 401) {
            this.logout(true);
            return true;
          }
        } else if (this.currentUser) {
          // Chặn session localStorage cũ nếu hệ thống đang chạy máy chủ PostgreSQL thật
          this.logout(true);
          return true;
        }
        if (typeof updateAuthUI === "function") updateAuthUI();
        return true;
      }
    } catch (_) {}
    return false;
  }

  isFirstRun() {
    const users = this.getUsers();
    return !users || users.length === 0 || !users.some(u => u.role === "ADMIN");
  }

  getUsers() {
    try {
      const defaultUsers = buildPreseededUsers();
      if (localStorage.getItem("CDC_RESET_DEFAULTS_V5_2") !== "1") {
        this.saveUsers(defaultUsers);
        localStorage.removeItem(AUTH_ATTEMPTS_KEY);
        localStorage.setItem("CDC_RESET_DEFAULTS_V5_2", "1");
        return defaultUsers;
      }
      let stored = localStorage.getItem(AUTH_STORAGE_KEY);
      let users = stored ? JSON.parse(stored) : null;

      // Di chuyển dữ liệu nếu nâng cấp từ V3 lên V4
      if (!users || !Array.isArray(users) || users.length === 0) {
        const oldV3 = localStorage.getItem("CDC_EPIDEMIOLOGY_USERS_DB_V3");
        if (oldV3) {
          try {
            const parsedOld = JSON.parse(oldV3);
            if (Array.isArray(parsedOld)) {
              parsedOld.forEach(oldU => {
                const idx = defaultUsers.findIndex(u => u.username.toLowerCase() === oldU.username.toLowerCase());
                if (idx !== -1) {
                  defaultUsers[idx].passwordHash = oldU.passwordHash;
                  defaultUsers[idx].salt = oldU.salt;
                  if (oldU.mustChangePassword !== undefined) {
                    defaultUsers[idx].mustChangePassword = oldU.mustChangePassword;
                  }
                }
              });
            }
          } catch (e) {}
        }
        this.saveUsers(defaultUsers);
        return defaultUsers;
      }

      // Đảm bảo đúng 94 TYT + 94 UBND + Admin CDC + SYT (loại bỏ 6 xã ngoài địa bàn cũ nếu còn trong cache)
      let modified = false;
      const cleaned = users.filter(u => !LEGACY_NON_DANANG_USERNAMES.has(String(u.username || "").toLowerCase()));
      if (cleaned.length !== users.length) {
        users = cleaned;
        modified = true;
      }
      defaultUsers.forEach(defUser => {
        const idx = users.findIndex(u => u.username.toLowerCase() === defUser.username.toLowerCase());
        if (idx === -1) {
          users.push(defUser);
          modified = true;
        } else {
          if (users[idx].mustChangePassword === undefined && (users[idx].role === "TYT" || users[idx].role === "UBND")) {
            users[idx].mustChangePassword = true;
            modified = true;
          }
          if (users[idx].canViewCaseDetails === undefined) {
            users[idx].canViewCaseDetails = (users[idx].role === "ADMIN" || users[idx].role === "SYT");
            modified = true;
          }
          if (!users[idx].registrationStatus) {
            users[idx].registrationStatus = (users[idx].role === "ADMIN" || users[idx].role === "SYT") ? "ACTIVE" : "UNCLAIMED";
            modified = true;
          }
        }
      });
      if (modified) {
        this.saveUsers(users);
      }
      return users;
    } catch (e) {
      console.warn("Lỗi đọc CSDL người dùng:", e);
      return buildPreseededUsers();
    }
  }

  saveUsers(users) {
    try {
      localStorage.setItem(AUTH_STORAGE_KEY, JSON.stringify(users));
      return true;
    } catch (e) {
      console.error("Lỗi lưu CSDL người dùng:", e);
      return false;
    }
  }

  // Khởi tạo tài khoản Quản trị viên ban đầu (First-run Setup)
  async setupInitialAdmin(username, password, fullName) {
    if (!this.isFirstRun()) {
      return { success: false, message: "Hệ thống đã có tài khoản Quản trị viên!" };
    }

    const trimmedUser = (username || "").trim().toLowerCase();
    if (!trimmedUser || trimmedUser.length < 3) {
      return { success: false, message: "Tên đăng nhập phải có ít nhất 3 ký tự!" };
    }

    if (!password || password.length < 6) {
      return { success: false, message: "Mật khẩu quản trị phải có ít nhất 6 ký tự để đảm bảo an toàn!" };
    }

    const salt = await generateSalt();
    const passwordHash = await hashPassword(password, salt);

    const adminUser = {
      username: trimmedUser,
      passwordHash: passwordHash,
      salt: salt,
      name: (fullName || "Quản Trị Viên CDC Đà Nẵng").trim(),
      role: "ADMIN",
      ward: "ALL",
      createdAt: new Date().toISOString()
    };

    this.saveUsers([adminUser]);
    await this.login(trimmedUser, password);

    return { success: true, message: "Khởi tạo Quản trị viên thành công!", user: adminUser };
  }

  // Chống Brute-force
  checkLockout() {
    try {
      const stored = localStorage.getItem(AUTH_ATTEMPTS_KEY);
      if (!stored) return { locked: false, remainingSec: 0 };
      const data = JSON.parse(stored);
      const now = Date.now();
      if (data.attempts >= MAX_FAILED_ATTEMPTS) {
        const elapsed = now - data.lastFailed;
        if (elapsed < LOCKOUT_DURATION_MS) {
          const remainingSec = Math.ceil((LOCKOUT_DURATION_MS - elapsed) / 1000);
          return { locked: true, remainingSec };
        } else {
          localStorage.removeItem(AUTH_ATTEMPTS_KEY);
          return { locked: false, remainingSec: 0 };
        }
      }
    } catch (e) {}
    return { locked: false, remainingSec: 0 };
  }

  recordFailedAttempt() {
    try {
      const stored = localStorage.getItem(AUTH_ATTEMPTS_KEY);
      const data = stored ? JSON.parse(stored) : { attempts: 0, lastFailed: 0 };
      data.attempts += 1;
      data.lastFailed = Date.now();
      localStorage.setItem(AUTH_ATTEMPTS_KEY, JSON.stringify(data));
      return data.attempts;
    } catch (e) {
      return 1;
    }
  }

  resetFailedAttempts() {
    try {
      localStorage.removeItem(AUTH_ATTEMPTS_KEY);
    } catch (e) {}
  }

  loadValidSession() {
    try {
      const sessionStr = localStorage.getItem(AUTH_SESSION_KEY);
      if (!sessionStr) return null;
      const session = JSON.parse(sessionStr);
      if (!session || !session.expiresAt || Date.now() > session.expiresAt) {
        if (session?.user) {
          this.recordAuditEvent("SESSION_EXPIRED", {
            status: "OFFLINE",
            sessionId: session.user.sessionId || "--",
            username: session.user.username,
            name: session.user.name,
            role: session.user.role,
            ward: session.user.ward,
            details: "Phiên hết hạn tự động sau 8 giờ"
          });
        }
        this.logout(true);
        return null;
      }
      if (session.user && !session.user.sessionId) {
        session.user.sessionId = this.generateSessionId();
        session.user.loggedInAt = session.loggedInAt || Date.now();
        localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(session));
      }
      return session.user;
    } catch (e) {
      return null;
    }
  }

  generateSessionId() {
    const hex = Math.floor(Math.random() * 0xffffff).toString(16).toUpperCase().padStart(6, "0");
    return `SID-${hex}`;
  }

  getDeviceSummary() {
    try {
      const ua = navigator.userAgent || "";
      let browser = "Browser";
      if (ua.includes("Edg")) browser = "Edge";
      else if (ua.includes("Chrome")) browser = "Chrome";
      else if (ua.includes("Firefox")) browser = "Firefox";
      else if (ua.includes("Safari")) browser = "Safari";
      let os = "Device";
      if (ua.includes("Windows")) os = "Windows";
      else if (ua.includes("Android")) os = "Android";
      else if (ua.includes("iPhone") || ua.includes("iPad")) os = "iOS";
      else if (ua.includes("Mac")) os = "macOS";
      else if (ua.includes("Linux")) os = "Linux";
      return `${browser}/${os} • ${window.innerWidth}×${window.innerHeight}`;
    } catch (_) {
      return "Unknown";
    }
  }

  formatLocalDateTime(ts = Date.now()) {
    const d = new Date(ts);
    const pad = (n) => String(n).padStart(2, "0");
    return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()} ${pad(d.getHours())}:${pad(d.getMinutes())}:${pad(d.getSeconds())}`;
  }

  getAuditLogs() {
    try {
      const raw = localStorage.getItem(AUTH_AUDIT_LOG_KEY);
      const parsed = raw ? JSON.parse(raw) : [];
      return Array.isArray(parsed) ? parsed : [];
    } catch (_) {
      return [];
    }
  }

  saveAuditLogs(logs) {
    try {
      localStorage.setItem(AUTH_AUDIT_LOG_KEY, JSON.stringify((logs || []).slice(0, MAX_AUDIT_LOGS)));
    } catch (_) {}
  }

  recordAuditEvent(eventType, info = {}) {
    const now = Date.now();
    const cur = this.currentUser || {};
    const entry = {
      id: `LOG-${now}-${Math.floor(Math.random() * 1000)}`,
      ts: now,
      localTime: this.formatLocalDateTime(now),
      eventType,
      status: info.status || "ONLINE",
      sessionId: info.sessionId || cur.sessionId || "--",
      username: info.username || cur.username || "--",
      name: info.name || cur.name || "--",
      role: info.role || cur.role || "--",
      ward: info.ward || cur.ward || "--",
      details: info.details || "",
      ipAddress: info.ipAddress || "",
      device: info.device || this.getDeviceSummary()
    };
    const logs = this.getAuditLogs();
    logs.unshift(entry);
    this.saveAuditLogs(logs);

    if (this.serverMode && this.getToken() && ["VIEW_ACCESS", "SYNC_DATA", "EXPORT_ACTION"].includes(eventType)) {
      fetch("/api/audit/event", {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.getToken()}`
        },
        body: JSON.stringify({ eventType, details: entry.details, device: entry.device })
      }).catch(() => {});
    }
    return entry;
  }

  updateSessionHeartbeat(viewLabel) {
    if (!this.currentUser) return;
    try {
      const sessionStr = localStorage.getItem(AUTH_SESSION_KEY);
      if (sessionStr) {
        const sessionData = JSON.parse(sessionStr);
        if (sessionData && sessionData.user) {
          sessionData.lastSeenAt = Date.now();
          if (viewLabel) sessionData.lastView = viewLabel;
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
        }
      }
    } catch (_) {}

    if (this.serverMode && this.getToken()) {
      fetch("/api/auth/heartbeat", {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${this.getToken()}`
        },
        body: JSON.stringify({ viewLabel: viewLabel || "" })
      }).then(r => {
        if (r.status === 401) this.logout(true);
      }).catch(() => {});
    }
  }

  getSessionMetadata() {
    try {
      const sessionStr = localStorage.getItem(AUTH_SESSION_KEY);
      return sessionStr ? JSON.parse(sessionStr) : null;
    } catch (_) {
      return null;
    }
  }

  async login(username, password) {
    if (this.readyPromise) {
      await this.readyPromise.catch(() => false);
    }

    if (this.serverMode) {
      try {
        const resp = await this.apiFetch("/api/auth/login", {
          method: "POST",
          body: JSON.stringify({ username, password, device: this.getDeviceSummary() })
        });
        const res = resp.data || {};
        if (!resp.ok || !res.success || !res.user) {
          return { success: false, message: res.message || "Đăng nhập thất bại!" };
        }
        this.setToken(res.token || "");
        this.currentUser = res.user;
        try {
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify({
            user: res.user,
            loggedInAt: res.user.loggedInAt || Date.now(),
            lastSeenAt: Date.now(),
            lastView: "Trang chủ",
            expiresAt: res.expiresAt || (Date.now() + SESSION_TTL_MS)
          }));
        } catch (_) {}
        window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: res.user } }));
        if (typeof updateAuthUI === "function") updateAuthUI();
        return { success: true, user: res.user, mustChangePassword: !!res.mustChangePassword };
      } catch (err) {
        return { success: false, message: "Không thể kết nối máy chủ xác thực: " + (err.message || "") };
      }
    }

    const lockout = this.checkLockout();
    if (lockout.locked) {
      this.recordAuditEvent("LOCKOUT", {
        status: "BLOCKED",
        sessionId: "--",
        username: (username || "").trim().toLowerCase() || "--",
        details: `Bị khóa đăng nhập tạm thời (${lockout.remainingSec}s)`
      });
      return { 
        success: false, 
        message: `Hệ thống tạm khóa do nhập sai quá nhiều lần. Thử lại sau ${lockout.remainingSec} giây!` 
      };
    }

    const trimmedUser = (username || "").trim().toLowerCase();
    const users = this.getUsers();
    const user = users.find(u => u.username.toLowerCase() === trimmedUser);

    if (!user) {
      const attempts = this.recordFailedAttempt();
      const remaining = MAX_FAILED_ATTEMPTS - attempts;
      this.recordAuditEvent(remaining > 0 ? "LOGIN_FAILED" : "LOCKOUT", {
        status: remaining > 0 ? "WARNING" : "BLOCKED",
        sessionId: "--",
        username: trimmedUser || "(trống)",
        details: `Tài khoản không tồn tại (Lần thử ${attempts}/${MAX_FAILED_ATTEMPTS})`
      });
      return { 
        success: false, 
        message: remaining > 0 
          ? `Tên đăng nhập hoặc mật khẩu không đúng! (Còn ${remaining} lần thử)`
          : `Bạn đã nhập sai 5 lần. Tạm khóa 5 phút để bảo vệ hệ thống!` 
      };
    }

    const inputHash = await hashPassword(password, user.salt);
    if (inputHash !== user.passwordHash) {
      const attempts = this.recordFailedAttempt();
      const remaining = MAX_FAILED_ATTEMPTS - attempts;
      this.recordAuditEvent(remaining > 0 ? "LOGIN_FAILED" : "LOCKOUT", {
        status: remaining > 0 ? "WARNING" : "BLOCKED",
        sessionId: "--",
        username: user.username,
        name: user.name,
        role: user.role,
        ward: user.ward,
        details: `Sai mật khẩu (Lần thử ${attempts}/${MAX_FAILED_ATTEMPTS})`
      });
      return { 
        success: false, 
        message: remaining > 0 
          ? `Tên đăng nhập hoặc mật khẩu không đúng! (Còn ${remaining} lần thử)`
          : `Bạn đã nhập sai 5 lần. Tạm khóa 5 phút để bảo vệ hệ thống!` 
      };
    }

    this.resetFailedAttempts();

    const now = Date.now();
    const sessionId = this.generateSessionId();
    const sessionUser = {
      username: user.username,
      name: user.name,
      role: user.role,
      ward: user.ward,
      district: user.district || "",
      canViewCaseDetails: (user.role === "ADMIN" || user.role === "SYT") ? true : !!user.canViewCaseDetails,
      mustChangePassword: !!user.mustChangePassword,
      email: user.email || "",
      registeredBy: user.registeredBy || "",
      registeredPhone: user.registeredPhone || "",
      registeredAt: user.registeredAt || null,
      registrationStatus: user.registrationStatus || ((user.role === "ADMIN" || user.role === "SYT") ? "ACTIVE" : "UNCLAIMED"),
      sessionId,
      loggedInAt: now
    };

    const sessionData = {
      user: sessionUser,
      loggedInAt: now,
      lastSeenAt: now,
      lastView: "Trang chủ",
      expiresAt: now + SESSION_TTL_MS
    };

    this.currentUser = sessionUser;
    try {
      localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
    } catch (e) {}

    this.recordAuditEvent("LOGIN_SUCCESS", {
      status: "ONLINE",
      sessionId,
      username: sessionUser.username,
      name: sessionUser.name,
      role: sessionUser.role,
      ward: sessionUser.ward,
      details: `Đăng nhập thành công (${sessionUser.mustChangePassword ? "Cần đổi MK lần đầu" : "Đã kích hoạt"})`
    });

    window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: sessionUser } }));
    if (typeof updateAuthUI === "function") {
      updateAuthUI();
    }
    return { success: true, user: sessionUser, mustChangePassword: !!user.mustChangePassword };
  }

  logout(isSilentExpiry = false) {
    const prevUser = this.currentUser;
    const prevToken = this.getToken();
    if (this.serverMode && prevToken && !isSilentExpiry) {
      fetch("/api/auth/logout", {
        method: "POST",
        keepalive: true,
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${prevToken}`
        },
        body: JSON.stringify({ device: this.getDeviceSummary() })
      }).catch(() => {});
    }
    if (prevUser && !isSilentExpiry) {
      const meta = this.getSessionMetadata();
      const durMin = meta?.loggedInAt ? Math.max(0, Math.round((Date.now() - meta.loggedInAt) / 60000)) : 0;
      this.recordAuditEvent("LOGOUT", {
        status: "OFFLINE",
        sessionId: prevUser.sessionId || "--",
        username: prevUser.username,
        name: prevUser.name,
        role: prevUser.role,
        ward: prevUser.ward,
        details: `Đăng xuất hệ thống (Thời gian phiên: ${durMin} phút)`
      });
    }
    this.currentUser = null;
    this._usersCache = null;
    this.setToken("");
    try {
      localStorage.removeItem(AUTH_SESSION_KEY);
    } catch (e) {}
    window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: null } }));
    if (typeof updateAuthUI === "function") {
      updateAuthUI();
    }
  }

  isAuthenticated() {
    return !!this.currentUser;
  }

  isAdmin() {
    return !!(this.currentUser && (this.currentUser.role === "ADMIN" || this.currentUser.role === "SYT"));
  }

  isSYT() {
    return !!(this.currentUser && this.currentUser.role === "SYT");
  }

  isTYT() {
    return !!(this.currentUser && this.currentUser.role === "TYT");
  }

  isUBND() {
    return !!(this.currentUser && this.currentUser.role === "UBND");
  }

  canViewCaseDetails() {
    return !!(this.currentUser && (this.currentUser.role === "ADMIN" || this.currentUser.role === "SYT" || this.currentUser.canViewCaseDetails === true));
  }

  async registerUnitAccount({ ward, district, role, fullName, phone, email }) {
    if (this.readyPromise) {
      await this.readyPromise.catch(() => false);
    }
    const cleanWard = String(ward || "").trim();
    const cleanDistrict = String(district || "").trim();
    const cleanRole = String(role || "").trim().toUpperCase();
    const cleanName = String(fullName || "").trim();
    const cleanPhone = String(phone || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (!DANANG_WARDS_LIST.includes(cleanWard)) {
      return { success: false, message: "Vui lòng chọn đúng Xã / Phường / Đặc khu thuộc TP. Đà Nẵng!" };
    }
    if (!["TYT", "UBND"].includes(cleanRole)) {
      return { success: false, message: "Vui lòng chọn cấp đơn vị là Trạm Y tế (TYT) hoặc UBND!" };
    }
    if (cleanName.length < 2) {
      return { success: false, message: "Vui lòng nhập họ tên cán bộ phụ trách (tối thiểu 2 ký tự)!" };
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, message: "Địa chỉ Email nhận tài khoản không hợp lệ!" };
    }

    if (this.serverMode) {
      try {
        const resp = await this.apiFetch("/api/auth/register", {
          method: "POST",
          body: JSON.stringify({
            ward: cleanWard,
            district: cleanDistrict,
            role: cleanRole,
            fullName: cleanName,
            phone: cleanPhone,
            email: cleanEmail,
            device: this.getDeviceSummary()
          })
        });
        const data = resp.data || {};
        return Object.assign({ success: false, status: resp.status }, data);
      } catch (err) {
        return { success: false, message: "Không thể kết nối máy chủ đăng ký: " + (err.message || "") };
      }
    }

    const targetUsername = cleanRole === "UBND" ? getUBNDUsername(cleanWard) : getTYTUsername(cleanWard);
    const users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === targetUsername.toLowerCase());
    if (idx === -1) {
      return { success: false, message: `Không tìm thấy tài khoản "${targetUsername}" trong hệ thống!` };
    }
    if (String(users[idx].registrationStatus || "").toUpperCase() === "ACTIVE") {
      return {
        success: false,
        message: `Tài khoản @${targetUsername} đã được đăng ký trước đó. Vui lòng liên hệ CDC Đà Nẵng nếu cần cấp lại!`
      };
    }

    users[idx].email = cleanEmail;
    users[idx].registeredBy = cleanName;
    users[idx].registeredPhone = cleanPhone;
    users[idx].registeredAt = new Date().toISOString();
    users[idx].registrationStatus = "PENDING_SMTP";
    if (cleanDistrict) users[idx].district = cleanDistrict;
    this.saveUsers(users);
    this.recordAuditEvent("USER_REGISTER", {
      status: "PENDING_SMTP",
      username: users[idx].username,
      name: users[idx].name,
      role: users[idx].role,
      ward: users[idx].ward,
      details: `Đăng ký ngoại tuyến @${users[idx].username} (${cleanName} • ${cleanEmail}) — chưa kết nối API/SMTP`
    });
    return {
      success: true,
      emailSent: false,
      smtpConfigured: false,
      pendingAdmin: true,
      username: users[idx].username,
      unitName: users[idx].name,
      maskedEmail: cleanEmail,
      message: `Đã lưu thông tin đăng ký ${users[idx].name} (${users[idx].username}). Lưu ý: Máy chủ API/SMTP chưa kết nối trong chế độ trình duyệt tĩnh nên chưa gửi Email thực tế.`
    };
  }

  async resendUnitCredentials(username, emailOverride = "") {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên CDC / Sở Y Tế mới có quyền cấp lại thông tin đăng nhập!" };
    }
    const trimmedUser = String(username || "").trim().toLowerCase();
    if (this.serverMode) {
      const resp = await this.apiFetch(`/api/users/${encodeURIComponent(trimmedUser)}/resend-credentials`, {
        method: "POST",
        body: JSON.stringify({
          email: String(emailOverride || "").trim().toLowerCase(),
          device: this.getDeviceSummary()
        })
      });
      return resp.data || { success: false, message: "Lỗi máy chủ!" };
    }
    return {
      success: false,
      message: "Chức năng gửi Email tự động chỉ hoạt động khi kết nối máy chủ Backend PostgreSQL + SMTP!"
    };
  }

  async updateUnitContact(username, { registeredBy, registeredPhone, email }) {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên CDC / Sở Y Tế mới có quyền cập nhật thông tin đầu mối!" };
    }
    const trimmedUser = String(username || "").trim().toLowerCase();
    const cleanBy = String(registeredBy || "").trim();
    const cleanPhone = String(registeredPhone || "").trim();
    const cleanEmail = String(email || "").trim().toLowerCase();

    if (cleanEmail && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      return { success: false, message: "Địa chỉ Email không hợp lệ!" };
    }

    if (this.serverMode) {
      const resp = await this.apiFetch(`/api/users/${encodeURIComponent(trimmedUser)}/contact`, {
        method: "PATCH",
        body: JSON.stringify({
          registeredBy: cleanBy,
          registeredPhone: cleanPhone,
          email: cleanEmail,
          device: this.getDeviceSummary()
        })
      });
      return resp.data || { success: false, message: "Lỗi cập nhật thông tin đầu mối trên máy chủ!" };
    }

    const users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === trimmedUser);
    if (idx === -1) {
      return { success: false, message: `Không tìm thấy tài khoản "${username}"!` };
    }
    users[idx].registeredBy = cleanBy;
    users[idx].registeredPhone = cleanPhone;
    users[idx].email = cleanEmail;
    this.saveUsers(users);
    this.recordAuditEvent("USER_CONTACT_UPDATED", {
      status: "UPDATED",
      details: `Cập nhật đầu mối @${users[idx].username}: ${cleanBy || "--"} • ${cleanPhone || "--"}`
    });
    return { success: true, message: `Đã cập nhật đầu mối cho "${users[idx].username}" thành công!` };
  }

  async toggleCaseDetailsPermission(username) {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên (Admin CDC) mới có quyền phân quyền xem chi tiết ca bệnh!" };
    }
    if (this.serverMode) {
      const resp = await this.apiFetch(`/api/users/${encodeURIComponent(username)}/case-permission`, {
        method: "PATCH",
        body: JSON.stringify({ device: this.getDeviceSummary() })
      });
      return resp.data || { success: false, message: "Lỗi máy chủ!" };
    }
    const trimmedUser = (username || "").trim().toLowerCase();
    const users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === trimmedUser);
    if (idx === -1) {
      return { success: false, message: `Không tìm thấy tài khoản "${username}"!` };
    }
    if (users[idx].role === "ADMIN" || users[idx].role === "SYT") {
      return { success: false, message: "Tài khoản CDC / Sở Y Tế (SYT) mặc định có toàn quyền xem chi tiết ca bệnh!" };
    }
    users[idx].canViewCaseDetails = !users[idx].canViewCaseDetails;
    this.saveUsers(users);
    const stateLabel = users[idx].canViewCaseDetails ? "ĐÃ CẤP QUYỀN" : "ĐÃ THU HỒI QUYỀN";
    this.recordAuditEvent("PERM_TOGGLED", {
      status: "UPDATED",
      details: `${stateLabel} xem chi tiết ca bệnh cho @${users[idx].username}`
    });
    return {
      success: true,
      enabled: users[idx].canViewCaseDetails,
      message: `${stateLabel} xem chi tiết ca bệnh cho tài khoản "${username}"!`
    };
  }

  getCurrentUser() {
    return this.currentUser;
  }

  mustChangePassword() {
    return !!(this.currentUser && this.currentUser.mustChangePassword);
  }

  async forceChangePassword(newPassword) {
    if (!this.currentUser) {
      return { success: false, message: "Bạn chưa đăng nhập vào hệ thống!" };
    }
    if (!newPassword || newPassword.length < 6) {
      return { success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự!" };
    }
    if (newPassword === "tyt123" || newPassword === "ubnd123" || newPassword === "admin123" || newPassword === "syt123") {
      return { success: false, message: "Mật khẩu mới không được trùng với mật khẩu mặc định!" };
    }

    if (this.serverMode) {
      const resp = await this.apiFetch("/api/auth/change-password", {
        method: "POST",
        body: JSON.stringify({ newPassword, device: this.getDeviceSummary() })
      });
      const res = resp.data || {};
      if (resp.ok && res.success) {
        this.currentUser.mustChangePassword = false;
        try {
          const sessionStr = localStorage.getItem(AUTH_SESSION_KEY);
          if (sessionStr) {
            const sessionData = JSON.parse(sessionStr);
            if (sessionData && sessionData.user) {
              sessionData.user.mustChangePassword = false;
              localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
            }
          }
        } catch (_) {}
        window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: this.currentUser } }));
      }
      return res.success ? res : { success: false, message: res.message || "Lỗi đổi mật khẩu!" };
    }

    const username = this.currentUser.username.toLowerCase();
    let users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === username);
    if (idx === -1) {
      return { success: false, message: "Không tìm thấy thông tin tài khoản trên hệ thống!" };
    }

    const newSalt = await generateSalt();
    const newHash = await hashPassword(newPassword, newSalt);

    users[idx].salt = newSalt;
    users[idx].passwordHash = newHash;
    users[idx].mustChangePassword = false;
    users[idx].passwordChangedAt = new Date().toISOString();
    this.saveUsers(users);

    // Cập nhật session hiện tại
    this.currentUser.mustChangePassword = false;
    try {
      const sessionStr = localStorage.getItem(AUTH_SESSION_KEY);
      if (sessionStr) {
        const sessionData = JSON.parse(sessionStr);
        if (sessionData && sessionData.user) {
          sessionData.user.mustChangePassword = false;
          localStorage.setItem(AUTH_SESSION_KEY, JSON.stringify(sessionData));
        }
      }
    } catch (e) {}

    window.dispatchEvent(new CustomEvent("auth:change", { detail: { user: this.currentUser } }));
    this.recordAuditEvent("FORCE_PW_CHANGE", {
      status: "UPDATED",
      details: `Tài khoản @${this.currentUser.username} đã đổi mật khẩu kích hoạt`
    });
    return { success: true, message: "Đổi mật khẩu thành công! Tài khoản của bạn đã được kích hoạt an toàn." };
  }

  getUserScopeWard() {
    if (!this.currentUser) return null;
    if (this.currentUser.role === "ADMIN" || this.currentUser.role === "SYT") return "ALL";
    return this.currentUser.ward;
  }

  async createTYTAccount({ username, password, name, ward, district, role, canViewCaseDetails }) {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên mới có quyền tạo tài khoản!" };
    }

    const trimmedUser = (username || "").trim().toLowerCase();
    if (!trimmedUser || trimmedUser.length < 3) {
      return { success: false, message: "Tên đăng nhập phải có ít nhất 3 ký tự!" };
    }

    if (!password || password.length < 6) {
      return { success: false, message: "Mật khẩu phải có ít nhất 6 ký tự!" };
    }

    if (!name || !ward) {
      return { success: false, message: "Vui lòng điền tên đơn vị và chọn địa bàn phụ trách!" };
    }

    if (this.serverMode) {
      const userRole = (role === "UBND" || role === "TYT" || role === "SYT") ? role : "TYT";
      const resp = await this.apiFetch("/api/users", {
        method: "POST",
        body: JSON.stringify({ username: trimmedUser, password, name, ward, district, role: userRole, canViewCaseDetails: userRole === "SYT" ? true : canViewCaseDetails, device: this.getDeviceSummary() })
      });
      return resp.data || { success: false, message: "Lỗi tạo tài khoản trên máy chủ!" };
    }

    const users = this.getUsers();
    if (users.some(u => u.username.toLowerCase() === trimmedUser)) {
      return { success: false, message: `Tên đăng nhập "${username}" đã tồn tại trên hệ thống!` };
    }

    const salt = await generateSalt();
    const passwordHash = await hashPassword(password, salt);
    const userRole = (role === "UBND" || role === "TYT" || role === "SYT") ? role : "TYT";

    const newUser = {
      username: trimmedUser,
      passwordHash: passwordHash,
      salt: salt,
      name: name.trim(),
      role: userRole,
      ward: ward.trim(),
      district: district ? district.trim() : "",
      canViewCaseDetails: userRole === "SYT" ? true : !!canViewCaseDetails,
      mustChangePassword: true,
      registrationStatus: userRole === "SYT" ? "ACTIVE" : "UNCLAIMED",
      createdAt: new Date().toISOString()
    };

    users.push(newUser);
    this.saveUsers(users);
    this.recordAuditEvent("USER_CREATED", {
      status: "UPDATED",
      details: `Tạo tài khoản @${newUser.username} (${newUser.role} • ${newUser.ward})`
    });

    return { success: true, message: `Đã tạo tài khoản cho "${name}" thành công!`, user: newUser };
  }

  async deleteUser(username) {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên mới có quyền xóa tài khoản!" };
    }

    const trimmedUser = (username || "").trim().toLowerCase();
    if (this.currentUser && this.currentUser.username.toLowerCase() === trimmedUser) {
      return { success: false, message: "Không thể tự xóa tài khoản quản trị đang đăng nhập!" };
    }

    if (this.serverMode) {
      const resp = await this.apiFetch(`/api/users/${encodeURIComponent(trimmedUser)}`, {
        method: "DELETE",
        body: JSON.stringify({ device: this.getDeviceSummary() })
      });
      return resp.data || { success: false, message: "Lỗi xóa tài khoản trên máy chủ!" };
    }

    let users = this.getUsers();
    const victim = users.find(u => u.username.toLowerCase() === trimmedUser);
    if (!victim) {
      return { success: false, message: "Không tìm thấy tài khoản cần xóa!" };
    }
    if (victim.role === "ADMIN" || victim.role === "SYT") {
      return { success: false, message: "Không thể xóa tài khoản Quản trị viên CDC / Sở Y Tế (SYT) gốc!" };
    }
    users = users.filter(u => u.username.toLowerCase() !== trimmedUser);

    this.saveUsers(users);
    this.recordAuditEvent("USER_DELETED", {
      status: "UPDATED",
      details: `Xóa tài khoản @${trimmedUser}`
    });
    return { success: true, message: `Đã xóa tài khoản "${username}" thành công!` };
  }

  async resetPassword(username, newPassword) {
    if (!this.isAdmin()) {
      return { success: false, message: "Chỉ Quản trị viên mới có quyền đặt lại mật khẩu!" };
    }

    const trimmedUser = (username || "").trim().toLowerCase();
    if (!newPassword || newPassword.length < 4) {
      return { success: false, message: "Mật khẩu mới phải có ít nhất 4 ký tự!" };
    }

    if (this.serverMode) {
      const resp = await this.apiFetch(`/api/users/${encodeURIComponent(trimmedUser)}/reset-password`, {
        method: "POST",
        body: JSON.stringify({ newPassword, device: this.getDeviceSummary() })
      });
      return resp.data || { success: false, message: "Lỗi đặt lại mật khẩu trên máy chủ!" };
    }
    let users = this.getUsers();
    const idx = users.findIndex(u => u.username.toLowerCase() === trimmedUser);
    if (idx === -1) {
      return { success: false, message: `Không tìm thấy tài khoản "${username}"!` };
    }

    if (!newPassword || newPassword.length < 4) {
      return { success: false, message: "Mật khẩu mới phải có ít nhất 4 ký tự!" };
    }

    const newSalt = await generateSalt();
    const newHash = await hashPassword(newPassword, newSalt);

    users[idx].salt = newSalt;
    users[idx].passwordHash = newHash;
    users[idx].mustChangePassword = true; // Bắt buộc trạm y tế phải đổi mật khẩu khi đăng nhập
    this.saveUsers(users);
    this.recordAuditEvent("PW_RESET", {
      status: "UPDATED",
      details: `Admin đặt lại mật khẩu cho tài khoản @${users[idx].username}`
    });

    return { 
      success: true, 
      message: `Đã đặt lại mật khẩu cho tài khoản "${username}" thành công (Trạm sẽ được yêu cầu đổi pass khi đăng nhập)!` 
    };
  }
}

// Khởi tạo instance toàn cục
window.authService = new SecureAuthService();

// ============================================================================
// CÁC HÀM TƯƠNG TÁC GIAO DIỆN (UI INTERACTION FUNCTIONS)
// Sẵn sàng ngay lập tức, không phụ thuộc vào tải dữ liệu bản đồ
// ============================================================================

window.openLoginModal = function() {
  const modal = document.getElementById("modal-login");
  const err = document.getElementById("login-error-msg");
  if (err) err.style.display = "none";

  const boxNormal = document.getElementById("box-login-normal");
  const boxFirstRun = document.getElementById("box-first-run-setup");
  const modalTitle = document.getElementById("login-modal-title");

  // Mặc định luôn mở form đăng nhập bình thường
  if (boxNormal) boxNormal.style.display = "block";
  if (boxFirstRun) boxFirstRun.style.display = "none";
  if (modalTitle) modalTitle.innerHTML = `<i class="fa-solid fa-shield-halved" style="color:var(--accent-cyan);"></i> Đăng Nhập Hệ Thống Dịch Tễ`;

  if (modal) {
    modal.classList.add("active");
    modal.style.display = "flex";
  }

  const userInput = document.getElementById("login-username");
  if (userInput) userInput.focus();
};

window.closeLoginModal = function() {
  const modal = document.getElementById("modal-login");
  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }
};

window.handleFirstRunSetup = async function() {
  const userEl = document.getElementById("setup-username");
  const nameEl = document.getElementById("setup-fullname");
  const passEl = document.getElementById("setup-password");
  const passConfirmEl = document.getElementById("setup-password-confirm");
  const errBox = document.getElementById("login-error-msg");

  const username = userEl ? userEl.value.trim() : "";
  const name = nameEl ? nameEl.value.trim() : "";
  const password = passEl ? passEl.value : "";
  const passwordConfirm = passConfirmEl ? passConfirmEl.value : "";

  if (password !== passwordConfirm) {
    if (errBox) {
      errBox.innerText = "Xác nhận mật khẩu không khớp. Vui lòng kiểm tra lại!";
      errBox.style.display = "block";
    }
    return;
  }

  if (password.length < 6) {
    if (errBox) {
      errBox.innerText = "Mật khẩu quản trị phải có ít nhất 6 ký tự để đảm bảo an toàn!";
      errBox.style.display = "block";
    }
    return;
  }

  const res = await window.authService.setupInitialAdmin(username, password, name);
  if (res.success) {
    closeLoginModal();
    updateAuthUI();
  } else {
    if (errBox) {
      errBox.innerText = res.message;
      errBox.style.display = "block";
    }
  }
};

window.handleLoginSubmit = async function() {
  const userInput = document.getElementById("login-username");
  const passInput = document.getElementById("login-password");
  const errBox = document.getElementById("login-error-msg");

  const username = userInput ? userInput.value.trim() : "";
  const password = passInput ? passInput.value : "";

  if (!username || !password) {
    if (errBox) {
      errBox.innerText = "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu!";
      errBox.style.display = "block";
    }
    return;
  }

  try {
    const res = await window.authService.login(username, password);
    if (res.success) {
      closeLoginModal();
      if (userInput) userInput.value = "";
      if (passInput) passInput.value = "";
      updateAuthUI();
      if (res.mustChangePassword) {
        if (typeof openForceChangePasswordModal === "function") {
          openForceChangePasswordModal();
        }
      }
    } else {
      if (errBox) {
        errBox.innerText = res.message;
        errBox.style.display = "block";
      }
    }
  } catch (err) {
    console.error("Lỗi đăng nhập:", err);
    if (errBox) {
      errBox.innerText = "Lỗi xử lý xác thực: " + (err.message || "Vui lòng thử lại!");
      errBox.style.display = "block";
    }
  }
};

window.handleLogoutClick = function() {
  if (confirm("Bạn có chắc chắn muốn đăng xuất khỏi hệ thống dịch tễ?")) {
    window.authService.logout();
    updateAuthUI();
  }
};

window.openUsersModal = async function() {
  if (!window.authService || !window.authService.isAdmin()) {
    alert("Chỉ Quản trị viên (Admin CDC) mới có quyền quản lý tài khoản!");
    return;
  }

  const modal = document.getElementById("modal-users");
  if (modal) modal.classList.add("active");

  populateNewWardOptions();
  if (window.authService.serverMode) {
    const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
    if (resp.ok && Array.isArray(resp.data?.users)) {
      window.authService._usersCache = resp.data.users;
    }
  }
  renderUsersTable(document.getElementById("user-search-filter")?.value || "");
};

window.closeUsersModal = function() {
  const modal = document.getElementById("modal-users");
  if (modal) modal.classList.remove("active");
};

window.renderUsersTable = function(filterQuery = "") {
  const tbody = document.getElementById("user-table-body");
  const countBadge = document.getElementById("user-count-badge");
  if (!tbody || !window.authService) return;

  const allUsers = (window.authService.serverMode && Array.isArray(window.authService._usersCache))
    ? window.authService._usersCache
    : window.authService.getUsers();
  const q = (filterQuery || "").trim().toLowerCase();
  const users = q
    ? allUsers.filter(u =>
        (u.username || "").toLowerCase().includes(q) ||
        (u.name || "").toLowerCase().includes(q) ||
        (u.ward || "").toLowerCase().includes(q) ||
        (u.email || "").toLowerCase().includes(q) ||
        (u.registeredBy || "").toLowerCase().includes(q) ||
        (u.registeredPhone || "").toLowerCase().includes(q)
      )
    : allUsers;

  if (countBadge) countBadge.innerText = `${users.length} / ${allUsers.length} tài khoản`;

  tbody.innerHTML = "";
  users.forEach(u => {
    const tr = document.createElement("tr");
    const isRootCityAdmin = (u.role === "ADMIN" || u.role === "SYT");
    const roleLabel = u.role === "ADMIN"
      ? '<span class="user-role-badge role-admin">ADMIN CDC</span>'
      : (u.role === "SYT"
          ? '<span class="user-role-badge role-syt">SỞ Y TẾ (SYT)</span>'
          : (u.role === "UBND"
              ? '<span class="user-role-badge role-ubnd">UBND XÃ/PHƯỜNG</span>'
              : '<span class="user-role-badge role-tyt">TRẠM Y TẾ</span>'));

    const regStat = String(u.registrationStatus || "").toUpperCase();
    const contactSnippet = (u.registeredBy || u.registeredPhone)
      ? `<div class="user-contact-snippet"><i class="fa-solid fa-user-tie"></i> ${u.registeredBy || "Chưa ghi tên"}${u.registeredPhone ? " • " + u.registeredPhone : ""}</div>`
      : "";
    const emailNote = u.email
      ? `<div class="user-email-note"><i class="fa-solid fa-envelope"></i> ${u.email}</div>`
      : "";
    const statusBadge = isRootCityAdmin
      ? '<span class="user-status-note">Toàn quyền</span>'
      : (regStat === "PENDING_SMTP"
          ? `<span class="user-status-pill is-pending"><i class="fa-solid fa-paper-plane"></i> Chờ cấp Email</span>${contactSnippet}${emailNote}`
          : (u.mustChangePassword
              ? `<span class="user-status-pill is-default"><i class="fa-solid fa-clock-rotate-left"></i> ${regStat === "ACTIVE" ? "Đã gửi Email (chờ đổi MK)" : "Chưa đăng ký / mặc định"}</span>${contactSnippet}${emailNote}`
              : `<span class="user-status-pill is-active"><i class="fa-solid fa-check"></i> Đã kích hoạt</span>${contactSnippet}${emailNote}`
            ));

    const casePermBtn = isRootCityAdmin
      ? '<span class="user-case-default"><i class="fa-solid fa-check-double"></i> Mặc định</span>'
      : `<button type="button" onclick="handleToggleCasePerm('${u.username}')" title="Cấp hoặc thu hồi quyền xem chi tiết ca bệnh cá nhân" class="btn-case-perm ${u.canViewCaseDetails ? "is-on" : "is-off"}">${u.canViewCaseDetails ? '<i class="fa-solid fa-eye"></i> Xem ca bệnh' : '<i class="fa-solid fa-eye-slash"></i> Chỉ xem ODN'}</button>`;

    const safeEmailAttr = String(u.email || "").replace(/'/g, "");
    tr.innerHTML = `
      <td><b>${u.username}</b></td>
      <td>${u.name}</td>
      <td>${roleLabel}</td>
      <td><span style="color:var(--accent-cyan); font-weight:500;">${u.ward === "ALL" ? "Toàn thành phố" : u.ward}</span></td>
      <td style="text-align:center;">${casePermBtn}</td>
      <td style="text-align:center;">${statusBadge}</td>
      <td style="text-align:center;">
        ${isRootCityAdmin 
          ? '<span style="color:var(--text-dim); font-size:0.65rem;">Cố định</span>' 
          : `
            <div style="display:inline-flex; gap:0.35rem; align-items:center; justify-content:center; flex-wrap:nowrap;">
              <button type="button" class="btn-action-contact" onclick="openUnitContactModal('${u.username}')" title="Xem / cập nhật thông tin đầu mối đăng ký, SĐT & Email">
                <i class="fa-solid fa-address-card"></i> Đầu mối
              </button>
              <button type="button" class="btn-action-email" onclick="handleResendUnitCredentials('${u.username}', '${safeEmailAttr}')" title="Cấp mật khẩu tạm mới & gửi về Email đơn vị">
                <i class="fa-solid fa-envelope-circle-check"></i> Gửi Email
              </button>
              <button type="button" class="btn-action-reset" onclick="openResetPasswordModal('${u.username}')" title="Đặt lại mật khẩu thủ công">
                <i class="fa-solid fa-key"></i> Đổi pass
              </button>
              <button type="button" class="btn-action-del" onclick="handleDeleteUser('${u.username}')" title="Xóa tài khoản">
                <i class="fa-solid fa-trash"></i>
              </button>
            </div>
          `}
      </td>
    `;
    tbody.appendChild(tr);
  });
};

window.populateNewWardOptions = function() {
  const select = document.getElementById("new-ward");
  if (!select) return;

  select.innerHTML = '<option value="">-- Chọn Xã / Phường quản lý --</option>';
  DANANG_WARDS_LIST.forEach(w => {
    const opt = document.createElement("option");
    opt.value = w;
    opt.innerText = w;
    select.appendChild(opt);
  });
};

window.handleCreateUserSubmit = async function() {
  const username = document.getElementById("new-username").value;
  const password = document.getElementById("new-password").value;
  const name = document.getElementById("new-fullname").value;
  const ward = document.getElementById("new-ward").value;
  const roleEl = document.getElementById("new-role");
  const permEl = document.getElementById("new-perm-cases");
  const role = roleEl ? roleEl.value : "TYT";
  const canViewCaseDetails = permEl ? permEl.checked : false;
  const msgBox = document.getElementById("user-mgmt-msg");

  const res = await window.authService.createTYTAccount({ username, password, name, ward, role, canViewCaseDetails });

  if (msgBox) {
    msgBox.innerText = res.message;
    msgBox.style.display = "block";
    msgBox.style.background = res.success ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)";
    msgBox.style.color = res.success ? "#6ee7b7" : "#fca5a5";
    msgBox.style.border = res.success ? "1px solid #10b981" : "1px solid #ef4444";
  }

  if (res.success) {
    document.getElementById("form-create-user").reset();
    if (window.authService.serverMode) {
      const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
      if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
    }
    const filterVal = document.getElementById("user-search-filter")?.value || "";
    renderUsersTable(filterVal);
  }
};

window.handleToggleCasePerm = async function(username) {
  const res = await window.authService.toggleCaseDetailsPermission(username);
  const msgBox = document.getElementById("user-mgmt-msg");
  if (msgBox) {
    msgBox.innerText = res.message;
    msgBox.style.display = "block";
    msgBox.style.background = res.success ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)";
    msgBox.style.color = res.success ? "#6ee7b7" : "#fca5a5";
    msgBox.style.border = res.success ? "1px solid #10b981" : "1px solid #ef4444";
  }
  if (window.authService.serverMode) {
    const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
    if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
  }
  const filterVal = document.getElementById("user-search-filter")?.value || "";
  renderUsersTable(filterVal);
};

window.handleDeleteUser = async function(username) {
  if (confirm(`Bạn có chắc chắn muốn xóa tài khoản Trạm Y tế "${username}"?`)) {
    const res = await window.authService.deleteUser(username);
    const msgBox = document.getElementById("user-mgmt-msg");
    if (msgBox) {
      msgBox.innerText = res.message;
      msgBox.style.display = "block";
      msgBox.style.background = res.success ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)";
      msgBox.style.color = res.success ? "#6ee7b7" : "#fca5a5";
      msgBox.style.border = res.success ? "1px solid #10b981" : "1px solid #ef4444";
    }
    if (window.authService.serverMode) {
      const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
      if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
    }
    renderUsersTable(document.getElementById("user-search-filter")?.value || "");
  }
};

window.handleResetAllUsersDefaults = async function() {
  if (!window.authService?.isAdmin()) return;
  if (!confirm("Xác nhận RESET toàn bộ 190 tài khoản (Admin, SYT, 94 TYT, 94 UBND) về mật khẩu mặc định (admin123 / syt123 / tyt123 / ubnd123) và buộc các đơn vị đổi mật khẩu khi đăng nhập lại?")) {
    return;
  }
  let res;
  if (window.authService.serverMode) {
    const resp = await window.authService.apiFetch("/api/users/reset-all-defaults", {
      method: "POST",
      body: JSON.stringify({ device: window.authService.getDeviceSummary() })
    });
    res = resp.data || { success: false, message: "Lỗi kết nối máy chủ!" };
    if (res.success) {
      const usersResp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
      if (usersResp.ok && Array.isArray(usersResp.data?.users)) window.authService._usersCache = usersResp.data.users;
    }
  } else {
    const defaults = buildPreseededUsers();
    window.authService.saveUsers(defaults);
    localStorage.removeItem(AUTH_ATTEMPTS_KEY);
    window.authService.recordAuditEvent("PW_RESET", {
      status: "UPDATED",
      details: `Reset toàn bộ ${defaults.length} tài khoản về mặc định`
    });
    res = { success: true, message: `Đã reset toàn bộ ${defaults.length} tài khoản về mật khẩu mặc định!` };
  }
  const msgBox = document.getElementById("user-mgmt-msg");
  if (msgBox) {
    msgBox.innerText = res.message;
    msgBox.style.display = "block";
    msgBox.style.background = res.success ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)";
    msgBox.style.color = res.success ? "#6ee7b7" : "#fca5a5";
    msgBox.style.border = res.success ? "1px solid #10b981" : "1px solid #ef4444";
  }
  renderUsersTable(document.getElementById("user-search-filter")?.value || "");
};

window.exportUsersListCsv = function() {
  if (!window.authService?.isAdmin()) return;
  const users = (window.authService.serverMode && Array.isArray(window.authService._usersCache))
    ? window.authService._usersCache
    : window.authService.getUsers();
  const esc = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
  const header = ["STT", "Ten dang nhap", "Mat khau mac dinh", "Ten don vi", "Vai tro", "Dia ban", "Quyen xem ca benh", "Dau moi dang ky", "SDT dau moi", "Email dang ky", "Thoi diem dang ky", "Trang thai"];
  const rows = [header.join(",")];
  users.forEach((u, idx) => {
    const defPw = u.role === "ADMIN" ? "admin123" : (u.role === "SYT" ? "syt123" : (u.role === "UBND" ? "ubnd123" : "tyt123"));
    const isCity = (u.role === "ADMIN" || u.role === "SYT");
    const pwNote = u.mustChangePassword || isCity ? defPw : `${defPw} (da doi MK rieng)`;
    const regAtStr = u.registeredAt ? window.authService.formatLocalDateTime(u.registeredAt) : "";
    rows.push([
      idx + 1,
      esc(u.username),
      esc(pwNote),
      esc(u.name),
      esc(u.role),
      esc(u.ward === "ALL" ? "Toàn TP Đà Nẵng" : u.ward),
      esc(u.canViewCaseDetails ? "Xem chi tiết ca bệnh" : "Chỉ xem tổng hợp & ODN SXH"),
      esc(u.registeredBy || ""),
      esc(u.registeredPhone || ""),
      esc(u.email || ""),
      esc(regAtStr),
      esc(u.mustChangePassword ? "Chưa đổi pass (mặc định)" : (isCity ? "Quản trị" : "Đã kích hoạt"))
    ].join(","));
  });
  const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `CDC_DaNang_Danh_Sach_Tai_Khoan_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

window.openResetPasswordModal = function(username) {
  const modal = document.getElementById("modal-reset-password");
  const targetUserEl = document.getElementById("reset-pw-target-user");
  const inputEl = document.getElementById("reset-pw-input");
  const msgEl = document.getElementById("reset-pw-msg");
  if (msgEl) msgEl.style.display = "none";
  if (targetUserEl) targetUserEl.innerText = username;
  if (inputEl) {
    inputEl.value = "";
    setTimeout(() => inputEl.focus(), 60);
  }
  if (modal) {
    modal.classList.add("active");
    modal.style.display = "flex";
  }
};

window.closeResetPasswordModal = function() {
  const modal = document.getElementById("modal-reset-password");
  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }
};

window.submitResetPassword = async function() {
  const targetUserEl = document.getElementById("reset-pw-target-user");
  const inputEl = document.getElementById("reset-pw-input");
  const msgEl = document.getElementById("reset-pw-msg");

  const username = targetUserEl ? targetUserEl.innerText : "";
  const newPassword = inputEl ? inputEl.value : "";

  if (!username) return;
  if (!newPassword || newPassword.length < 4) {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = "Mật khẩu mới phải có ít nhất 4 ký tự!";
    }
    return;
  }

  const res = await window.authService.resetPassword(username, newPassword);
  if (res.success) {
    closeResetPasswordModal();
    const userMgmtMsg = document.getElementById("user-mgmt-msg");
    if (userMgmtMsg) {
      userMgmtMsg.style.display = "block";
      userMgmtMsg.style.background = "rgba(16, 185, 129, 0.2)";
      userMgmtMsg.style.color = "#6ee7b7";
      userMgmtMsg.style.border = "1px solid #10b981";
      userMgmtMsg.innerText = res.message;
    }
    if (window.authService.serverMode) {
      const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
      if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
    }
    renderUsersTable(document.getElementById("user-search-filter")?.value || "");
  } else {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = res.message;
    }
  }
};

// ============================================================================
// MODAL: BẮT BUỘC ĐỔI MẬT KHẨU LẦN ĐẦU CHO TRẠM Y TẾ
// ============================================================================
window.openForceChangePasswordModal = function() {
  const modal = document.getElementById("modal-force-change-password");
  const userEl = document.getElementById("force-change-pw-user");
  const msgEl = document.getElementById("force-pw-msg");
  const inputEl = document.getElementById("force-pw-new");
  const confirmEl = document.getElementById("force-pw-confirm");

  if (msgEl) msgEl.style.display = "none";
  if (userEl && window.authService && window.authService.getCurrentUser()) {
    const u = window.authService.getCurrentUser();
    userEl.innerText = `${u.name} (Tài khoản: ${u.username})`;
  }
  if (inputEl) inputEl.value = "";
  if (confirmEl) confirmEl.value = "";

  if (modal) {
    modal.classList.add("active");
    modal.style.display = "flex";
  }
  if (inputEl) setTimeout(() => inputEl.focus(), 60);
};

window.closeForceChangePasswordModal = function() {
  const modal = document.getElementById("modal-force-change-password");
  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }
};

window.submitForceChangePassword = async function() {
  const inputEl = document.getElementById("force-pw-new");
  const confirmEl = document.getElementById("force-pw-confirm");
  const msgEl = document.getElementById("force-pw-msg");

  const newPassword = inputEl ? inputEl.value : "";
  const confirmPassword = confirmEl ? confirmEl.value : "";

  if (!newPassword || newPassword.length < 6) {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = "Mật khẩu mới phải có ít nhất 6 ký tự!";
    }
    return;
  }

  if (newPassword !== confirmPassword) {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = "Xác nhận mật khẩu không trùng khớp!";
    }
    return;
  }

  if (newPassword === "tyt123" || newPassword === "ubnd123" || newPassword === "admin123" || newPassword === "syt123") {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = "Mật khẩu mới không được trùng với mật khẩu mặc định!";
    }
    return;
  }

  const res = await window.authService.forceChangePassword(newPassword);
  if (res.success) {
    closeForceChangePasswordModal();
    alert(res.message);
    updateAuthUI();
  } else {
    if (msgEl) {
      msgEl.style.display = "block";
      msgEl.style.background = "rgba(239, 68, 68, 0.2)";
      msgEl.style.color = "#fca5a5";
      msgEl.style.border = "1px solid #ef4444";
      msgEl.innerText = res.message;
    }
  }
};

// ============================================================================
// HỆ THỐNG WATERMARK ĐỊNH DANH CHỐNG CHỤP MÀN HÌNH & NHẬT KÝ TRUY VẾT
// ============================================================================
window.cdcWatermark = {
  _timer: null,
  _observer: null,
  _guardBusy: false,

  buildSvgOverlayUri(user, timeStr, isLight) {
    const line1 = `CDC ĐÀ NẴNG • @${user.username} • ${user.ward === "ALL" ? "TOÀN TP" : user.ward}`;
    const line2 = `${timeStr} • ${user.sessionId || "SID-000000"} • TRẠNG THÁI: ONLINE`;
    const color = isLight ? "rgba(15, 23, 42, 0.085)" : "rgba(226, 232, 240, 0.095)";
    const esc = (s) => String(s).replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
    const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="380" height="220" viewBox="0 0 380 220">
      <g transform="translate(190 110) rotate(-26)">
        <text x="0" y="-8" text-anchor="middle" fill="${color}" font-family="Fira Sans, Arial, sans-serif" font-size="12" font-weight="700" letter-spacing="0.6">${esc(line1)}</text>
        <text x="0" y="12" text-anchor="middle" fill="${color}" font-family="Fira Code, monospace" font-size="11" font-weight="700">${esc(line2)}</text>
      </g>
    </svg>`;
    return `url("data:image/svg+xml;charset=utf-8,${encodeURIComponent(svg)}")`;
  },

  sync() {
    const auth = window.authService;
    const user = auth && auth.isAuthenticated() ? auth.getCurrentUser() : null;
    let overlay = document.getElementById("security-watermark-overlay");

    if (!user) {
      if (overlay) {
        overlay.style.display = "none";
        overlay.style.backgroundImage = "none";
      }
      document.querySelectorAll(".sec-form-stamp").forEach(el => { el.innerHTML = ""; el.style.display = "none"; });
      const gisFloat = document.getElementById("gis-floating-wm-stamp");
      if (gisFloat) gisFloat.style.display = "none";
      const tvPill = document.getElementById("tv-security-watermark-pill");
      if (tvPill) tvPill.innerText = "";
      this.stopTimers();
      return;
    }

    if (!overlay) {
      overlay = document.createElement("div");
      overlay.id = "security-watermark-overlay";
      overlay.setAttribute("aria-hidden", "true");
      document.body.prepend(overlay);
    }

    const timeStr = auth.formatLocalDateTime(Date.now());
    const isLight = document.documentElement.getAttribute("data-theme") === "light";
    this._guardBusy = true;
    overlay.style.display = "block";
    overlay.style.opacity = "1";
    overlay.style.visibility = "visible";
    overlay.style.pointerEvents = "none";
    overlay.style.backgroundImage = this.buildSvgOverlayUri(user, timeStr, isLight);
    this._guardBusy = false;

    const roleText = user.role === "ADMIN" ? "ADMIN CDC" : (user.role === "SYT" ? "SỞ Y TẾ (SYT)" : (user.role === "UBND" ? "UBND XÃ/PHƯỜNG" : "TRẠM Y TẾ"));
    const wardText = user.ward === "ALL" ? "Toàn TP Đà Nẵng" : user.ward;
    const sid = user.sessionId || "SID-000000";

    document.querySelectorAll(".sec-form-stamp").forEach(el => {
      const formTitle = el.getAttribute("data-wm-stamp") || "Biểu mẫu & Số liệu";
      el.style.display = "flex";
      el.innerHTML = `
        <span><i class="fa-solid fa-shield-halved" style="color:var(--accent-cyan); margin-right:4px;"></i><b>${formTitle}</b> • Đang xem bởi: <b>${user.name}</b> (<code>@${user.username}</code> • ${roleText} • ${wardText})</span>
        <span><span class="wm-status-dot"></span>Trạng thái: <b>Đang hoạt động</b> • Mã phiên: <code>${sid}</code> • <b>${timeStr}</b></span>
      `;
    });

    const gisFloat = document.getElementById("gis-floating-wm-stamp");
    if (gisFloat) {
      gisFloat.style.display = "block";
      gisFloat.innerHTML = `<i class="fa-solid fa-shield-halved" style="color:#38bdf8; margin-right:4px;"></i>@${user.username} (${wardText}) • ${sid} • ${timeStr}`;
    }

    const tvPill = document.getElementById("tv-security-watermark-pill");
    if (tvPill) {
      tvPill.innerHTML = `<i class="fa-solid fa-shield-halved"></i> @${user.username} • ${sid} • ${timeStr}`;
    }

    this.ensureTimers();
    this.ensureMutationGuard();
  },

  ensureTimers() {
    if (!this._timer) {
      this._timer = setInterval(() => {
        if (window.authService?.isAuthenticated()) {
          window.authService.updateSessionHeartbeat();
          this.sync();
        }
      }, 15000);
    }
  },

  stopTimers() {
    if (this._timer) {
      clearInterval(this._timer);
      this._timer = null;
    }
    if (this._observer) {
      this._observer.disconnect();
      this._observer = null;
    }
  },

  ensureMutationGuard() {
    if (this._observer || typeof MutationObserver === "undefined") return;
    this._observer = new MutationObserver(() => {
      if (this._guardBusy || !window.authService?.isAuthenticated()) return;
      const overlay = document.getElementById("security-watermark-overlay");
      if (!overlay || overlay.style.display === "none" || overlay.style.visibility === "hidden" || overlay.style.opacity === "0") {
        this.sync();
      }
    });
    this._observer.observe(document.body, { childList: true, subtree: true, attributes: true, attributeFilter: ["style", "class"] });
  }
};

window.handleGateLoginSubmit = async function() {
  const userInput = document.getElementById("gate-username");
  const passInput = document.getElementById("gate-password");
  const errBox = document.getElementById("gate-error-msg");
  const username = userInput ? userInput.value.trim() : "";
  const password = passInput ? passInput.value : "";

  if (!username || !password) {
    if (errBox) {
      errBox.innerText = "Vui lòng nhập đầy đủ tên đăng nhập và mật khẩu!";
      errBox.style.display = "block";
    }
    return;
  }

  try {
    const res = await window.authService.login(username, password);
    if (res.success) {
      if (errBox) errBox.style.display = "none";
      if (userInput) userInput.value = "";
      if (passInput) passInput.value = "";
      updateAuthUI();
      if (res.mustChangePassword && typeof openForceChangePasswordModal === "function") {
        openForceChangePasswordModal();
      }
    } else if (errBox) {
      errBox.innerText = res.message;
      errBox.style.display = "block";
    }
  } catch (err) {
    if (errBox) {
      errBox.innerText = "Lỗi xử lý xác thực: " + (err.message || "Vui lòng thử lại!");
      errBox.style.display = "block";
    }
  }
};

window.toggleGatePasswordVisibility = function() {
  const inp = document.getElementById("gate-password");
  const icon = document.getElementById("gate-pw-eye-icon");
  if (!inp) return;
  const isPw = inp.type === "password";
  inp.type = isPw ? "text" : "password";
  if (icon) icon.className = isPw ? "fa-solid fa-eye-slash" : "fa-solid fa-eye";
};

window.switchAuthGateTab = function(tabName) {
  const isReg = tabName === "register";
  const tabLogin = document.getElementById("auth-tab-login");
  const tabReg = document.getElementById("auth-tab-register");
  const formLogin = document.getElementById("form-gate-login");
  const formReg = document.getElementById("form-gate-register");
  const errLogin = document.getElementById("gate-error-msg");
  const errReg = document.getElementById("reg-error-msg");
  const okReg = document.getElementById("reg-success-msg");

  if (tabLogin) tabLogin.classList.toggle("active", !isReg);
  if (tabReg) tabReg.classList.toggle("active", isReg);
  if (formLogin) formLogin.style.display = isReg ? "none" : "block";
  if (formReg) formReg.style.display = isReg ? "block" : "none";
  if (errLogin) errLogin.style.display = "none";
  if (errReg) errReg.style.display = "none";
  if (okReg) okReg.style.display = "none";

  if (isReg && typeof window.initRegistrationForm === "function") {
    window.initRegistrationForm();
  }
};

window.getWardDistrictMap = function() {
  const map = {};
  const wards = window.CDC_2026_MACRO_DATA && Array.isArray(window.CDC_2026_MACRO_DATA.wards)
    ? window.CDC_2026_MACRO_DATA.wards
    : [];
  wards.forEach((w) => {
    if (w && w.ward && w.district) map[w.ward] = w.district;
  });
  if (!map["Đặc khu Hoàng Sa"]) map["Đặc khu Hoàng Sa"] = "Hoàng Sa";
  return map;
};

window.initRegistrationForm = function() {
  const districtEl = document.getElementById("reg-district");
  const wardEl = document.getElementById("reg-ward");
  if (!districtEl || !wardEl) return;

  const districtMap = window.getWardDistrictMap();
  const prevDistrict = districtEl.value;
  if (districtEl.options.length <= 1) {
    const districts = Array.from(new Set(DANANG_WARDS_LIST.map((w) => districtMap[w]).filter(Boolean))).sort((a, b) => a.localeCompare(b, "vi"));
    districtEl.innerHTML = '<option value="ALL">-- Tất cả khu vực (94 Xã/Phường) --</option>';
    districts.forEach((d) => {
      const opt = document.createElement("option");
      opt.value = d;
      opt.innerText = d;
      districtEl.appendChild(opt);
    });
    if (prevDistrict) districtEl.value = prevDistrict;
  }

  window.filterRegisterWardsByDistrict();
};

window.filterRegisterWardsByDistrict = function() {
  const districtEl = document.getElementById("reg-district");
  const wardEl = document.getElementById("reg-ward");
  if (!wardEl) return;
  const chosenDistrict = districtEl ? districtEl.value : "ALL";
  const prevWard = wardEl.value;
  const districtMap = window.getWardDistrictMap();

  const list = (chosenDistrict && chosenDistrict !== "ALL"
    ? DANANG_WARDS_LIST.filter((w) => districtMap[w] === chosenDistrict)
    : DANANG_WARDS_LIST.slice()).sort((a, b) => a.localeCompare(b, "vi"));

  wardEl.innerHTML = '<option value="">-- Chọn Xã / Phường / Đặc khu --</option>';
  list.forEach((w) => {
    const opt = document.createElement("option");
    opt.value = w;
    opt.innerText = chosenDistrict === "ALL" && districtMap[w] ? `${w} - ${districtMap[w]}` : w;
    wardEl.appendChild(opt);
  });
  if (prevWard && list.includes(prevWard)) {
    wardEl.value = prevWard;
  }
  window.updateRegisterAccountPreview();
};

window.updateRegisterAccountPreview = function() {
  const ward = document.getElementById("reg-ward")?.value || "";
  const role = document.getElementById("reg-role")?.value || "TYT";
  const box = document.getElementById("reg-account-preview");
  if (!box) return;
  if (!ward) {
    box.innerHTML = `<i class="fa-solid fa-circle-info"></i> Chọn khu vực, Xã/Phường và cấp đơn vị (TYT / UBND) để xem mã tài khoản sẽ được cấp.`;
    return;
  }
  const uname = role === "UBND" ? getUBNDUsername(ward) : getTYTUsername(ward);
  const roleName = role === "UBND" ? `UBND ${ward}` : `Trạm Y Tế ${ward}`;
  box.innerHTML = `<i class="fa-solid fa-id-badge" style="color:var(--accent-cyan);"></i> Tài khoản đơn vị sẽ kích hoạt: <code>${uname}</code> • <b>${roleName}</b>`;
};

window.handleGateRegisterSubmit = async function() {
  const ward = document.getElementById("reg-ward")?.value || "";
  const districtSelect = document.getElementById("reg-district")?.value || "";
  const role = document.getElementById("reg-role")?.value || "TYT";
  const fullName = document.getElementById("reg-fullname")?.value.trim() || "";
  const phone = document.getElementById("reg-phone")?.value.trim() || "";
  const email = document.getElementById("reg-email")?.value.trim() || "";
  const errBox = document.getElementById("reg-error-msg");
  const okBox = document.getElementById("reg-success-msg");
  const btn = document.getElementById("btn-gate-register");

  if (errBox) errBox.style.display = "none";
  if (okBox) okBox.style.display = "none";

  const districtMap = window.getWardDistrictMap();
  const district = districtSelect && districtSelect !== "ALL" ? districtSelect : (districtMap[ward] || "");

  if (btn) {
    btn.disabled = true;
    btn.innerHTML = `<i class="fa-solid fa-spinner fa-spin"></i> Đang xử lý & gửi Email...`;
  }

  try {
    const res = await window.authService.registerUnitAccount({ ward, district, role, fullName, phone, email });
    if (res.success) {
      if (okBox) {
        okBox.innerHTML = `
          <div><i class="fa-solid fa-circle-check"></i> ${res.message}</div>
          <div style="margin-top:0.45rem; font-size:0.74rem;">
            Tài khoản: <code>${res.username}</code> &nbsp;|&nbsp;
            <button type="button" onclick="switchAuthGateTab('login')" style="background:none; border:none; color:inherit; text-decoration:underline; cursor:pointer; font-weight:700; padding:0;">Quay lại Đăng Nhập</button>
          </div>
        `;
        okBox.style.display = "block";
      }
      const gateUser = document.getElementById("gate-username");
      if (gateUser && res.username) gateUser.value = res.username;
      const formReg = document.getElementById("form-gate-register");
      if (formReg) formReg.reset();
      window.filterRegisterWardsByDistrict();
    } else if (errBox) {
      errBox.innerText = res.message || "Không thể đăng ký tài khoản!";
      errBox.style.display = "block";
    }
  } catch (err) {
    if (errBox) {
      errBox.innerText = "Lỗi đăng ký: " + (err.message || "Vui lòng thử lại!");
      errBox.style.display = "block";
    }
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.innerHTML = `<i class="fa-solid fa-paper-plane"></i> Đăng Ký & Gửi Thông Tin Về Email`;
    }
  }
};

window.handleResendUnitCredentials = async function(username, currentEmail = "") {
  if (!window.authService?.isAdmin()) return;
  const emailPrompt = prompt(
    `Nhập địa chỉ Email nhận thông tin đăng nhập cho tài khoản "${username}" (hệ thống sẽ tạo mật khẩu tạm mới):`,
    currentEmail || ""
  );
  if (emailPrompt === null) return;
  const res = await window.authService.resendUnitCredentials(username, emailPrompt);
  const msgBox = document.getElementById("user-mgmt-msg");
  if (msgBox) {
    msgBox.innerText = res.message || "Hoàn tất thao tác!";
    msgBox.style.display = "block";
    msgBox.style.background = res.success ? "rgba(16, 185, 129, 0.2)" : "rgba(239, 68, 68, 0.2)";
    msgBox.style.color = res.success ? "#6ee7b7" : "#fca5a5";
    msgBox.style.border = res.success ? "1px solid #10b981" : "1px solid #ef4444";
  }
  if (res.success && !res.emailSent && res.tempPassword) {
    alert(`Máy chủ chưa cấu hình SMTP gửi Email tự động.\n\nThông tin cấp cho đơn vị:\n• Tài khoản: ${res.username}\n• Mật khẩu tạm: ${res.tempPassword}\n\nVui lòng gửi thông tin này cho cán bộ đơn vị (sẽ yêu cầu đổi MK khi đăng nhập).`);
  }
  if (window.authService.serverMode) {
    const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
    if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
  }
  renderUsersTable(document.getElementById("user-search-filter")?.value || "");
};

window.openUnitContactModal = function(username) {
  if (!window.authService?.isAdmin()) return;
  const allUsers = (window.authService.serverMode && Array.isArray(window.authService._usersCache))
    ? window.authService._usersCache
    : window.authService.getUsers();
  const u = allUsers.find(x => (x.username || "").toLowerCase() === String(username || "").toLowerCase());
  if (!u) return;

  const summary = document.getElementById("unit-contact-summary");
  const regTimeStr = u.registeredAt ? window.authService.formatLocalDateTime(u.registeredAt) : "Chưa tự đăng ký trực tuyến";
  const stLabel = u.registrationStatus === "ACTIVE"
    ? "Đã kích hoạt qua đăng ký"
    : (u.registrationStatus === "PENDING_SMTP" ? "Chờ cấp Email" : "Chưa đăng ký (mặc định)");
  const phoneLink = u.registeredPhone
    ? `<a href="tel:${u.registeredPhone}" style="color:var(--accent-cyan); font-weight:700; text-decoration:none;"><i class="fa-solid fa-phone"></i> ${u.registeredPhone}</a>`
    : `<span style="opacity:0.65;">Chưa cập nhật</span>`;
  const emailLink = u.email
    ? `<a href="mailto:${u.email}" style="color:var(--accent-cyan); font-weight:700; text-decoration:none;"><i class="fa-solid fa-envelope"></i> ${u.email}</a>`
    : `<span style="opacity:0.65;">Chưa cập nhật</span>`;

  if (summary) {
    summary.innerHTML = `
      <div style="display:grid; gap:0.42rem; font-size:0.78rem;">
        <div><b>Đơn vị:</b> ${u.name} (<code>@${u.username}</code>)</div>
        <div><b>Địa bàn:</b> ${u.ward === "ALL" ? "Toàn TP Đà Nẵng" : u.ward} • <b>Cấp:</b> ${u.role}</div>
        <div><b>Trạng thái kích hoạt:</b> ${stLabel}</div>
        <div><b>Đầu mối đăng ký:</b> ${u.registeredBy ? `<b>${u.registeredBy}</b>` : '<span style="opacity:0.65;">Chưa có thông tin</span>'}</div>
        <div><b>Số điện thoại đầu mối:</b> ${phoneLink}</div>
        <div><b>Email nhận tài khoản:</b> ${emailLink}</div>
        <div><b>Thời điểm đăng ký:</b> ${regTimeStr}</div>
      </div>
    `;
  }
  const uEl = document.getElementById("contact-edit-username");
  const byEl = document.getElementById("contact-edit-name");
  const phoneEl = document.getElementById("contact-edit-phone");
  const mailEl = document.getElementById("contact-edit-email");
  const msgEl = document.getElementById("unit-contact-msg");
  if (uEl) uEl.value = u.username;
  if (byEl) byEl.value = u.registeredBy || "";
  if (phoneEl) phoneEl.value = u.registeredPhone || "";
  if (mailEl) mailEl.value = u.email || "";
  if (msgEl) msgEl.style.display = "none";

  const modal = document.getElementById("modal-unit-contact");
  if (modal) {
    modal.classList.add("active");
    modal.style.display = "flex";
  }
};

window.closeUnitContactModal = function() {
  const modal = document.getElementById("modal-unit-contact");
  if (modal) {
    modal.classList.remove("active");
    modal.style.display = "none";
  }
};

window.submitUnitContactUpdate = async function() {
  const username = document.getElementById("contact-edit-username")?.value || "";
  const registeredBy = document.getElementById("contact-edit-name")?.value || "";
  const registeredPhone = document.getElementById("contact-edit-phone")?.value || "";
  const email = document.getElementById("contact-edit-email")?.value || "";
  const msgEl = document.getElementById("unit-contact-msg");

  const res = await window.authService.updateUnitContact(username, { registeredBy, registeredPhone, email });
  if (msgEl) {
    msgEl.className = res.success ? "auth-feedback-success" : "auth-feedback-error";
    msgEl.innerText = res.message || "";
    msgEl.style.display = "block";
  }
  if (res.success) {
    if (window.authService.serverMode) {
      const resp = await window.authService.apiFetch("/api/users", { cache: "no-store" });
      if (resp.ok && Array.isArray(resp.data?.users)) window.authService._usersCache = resp.data.users;
    }
    renderUsersTable(document.getElementById("user-search-filter")?.value || "");
    window.openUnitContactModal(username);
    const reloadedMsg = document.getElementById("unit-contact-msg");
    if (reloadedMsg) {
      reloadedMsg.className = "auth-feedback-success";
      reloadedMsg.innerText = res.message;
      reloadedMsg.style.display = "block";
    }
  }
};

window.openMySessionModal = function() {
  const auth = window.authService;
  const user = auth?.getCurrentUser();
  if (!user) return;
  const meta = auth.getSessionMetadata();
  const body = document.getElementById("my-session-modal-body");
  if (body) {
    const roleLabel = user.role === "ADMIN"
      ? "Quản trị viên CDC (Toàn TP)"
      : (user.role === "SYT"
          ? "Sở Y Tế TP. Đà Nẵng (SYT - Toàn TP)"
          : (user.role === "UBND" ? "UBND Xã/Phường" : "Trạm Y tế Xã/Phường"));
    const loginStr = auth.formatLocalDateTime(meta?.loggedInAt || user.loggedInAt || Date.now());
    const expStr = meta?.expiresAt ? auth.formatLocalDateTime(meta.expiresAt) : "--";
    body.innerHTML = `
      <div style="background:rgba(14,165,233,0.1); border:1px solid rgba(56,189,248,0.35); border-radius:10px; padding:0.75rem 0.9rem; margin-bottom:0.85rem;">
        <div style="display:flex; justify-content:space-between; align-items:center; gap:0.5rem;">
          <b><i class="fa-solid fa-circle-check" style="color:#10b981;"></i> Trạng thái: Đang hoạt động (ONLINE)</b>
          <code style="color:var(--accent-cyan); font-weight:800;">${user.sessionId}</code>
        </div>
      </div>
      <div style="display:grid; gap:0.4rem;">
        <div><b>Đơn vị:</b> ${user.name}</div>
        <div><b>Tài khoản:</b> <code>@${user.username}</code></div>
        <div><b>Vai trò:</b> ${roleLabel}</div>
        <div><b>Địa bàn:</b> ${user.ward === "ALL" ? "Toàn TP Đà Nẵng" : user.ward}</div>
        ${(user.registeredBy || user.registeredPhone || user.email) ? `
          <div><b>Đầu mối đăng ký:</b> ${user.registeredBy || "--"}${user.registeredPhone ? ` • SĐT: <b>${user.registeredPhone}</b>` : ""}</div>
          ${user.email ? `<div><b>Email đơn vị:</b> ${user.email}</div>` : ""}
        ` : ""}
        <div><b>Quyền xem ca bệnh cá nhân:</b> ${auth.canViewCaseDetails() ? "<span style='color:#34d399;'>Được cấp quyền</span>" : "<span style='color:#fbbf24;'>Chỉ xem tổng hợp & ODN SXH</span>"}</div>
        <div><b>Thời điểm đăng nhập:</b> ${loginStr}</div>
        <div><b>Hiệu lực phiên đến:</b> ${expStr}</div>
        <div><b>Thiết bị truy cập:</b> ${auth.getDeviceSummary()}</div>
      </div>
      <div style="display:flex; gap:0.5rem; margin-top:1rem; justify-content:flex-end; flex-wrap:wrap;">
        ${auth.isAdmin() ? `<button type="button" class="btn-secondary" onclick="closeMySessionModal(); openAuditLogsModal();"><i class="fa-solid fa-clipboard-check"></i> Mở Nhật Ký Log</button>` : ""}
        <button type="button" class="btn-secondary" onclick="closeMySessionModal(); openForceChangePasswordModal();"><i class="fa-solid fa-key"></i> Đổi mật khẩu</button>
        <button type="button" class="btn-primary" style="background:#ef4444; border-color:#ef4444;" onclick="closeMySessionModal(); handleLogoutClick();"><i class="fa-solid fa-right-from-bracket"></i> Đăng xuất</button>
      </div>
    `;
  }
  const modal = document.getElementById("modal-my-session");
  if (modal) { modal.classList.add("active"); modal.style.display = "flex"; }
};

window.closeMySessionModal = function() {
  const modal = document.getElementById("modal-my-session");
  if (modal) { modal.classList.remove("active"); modal.style.display = "none"; }
};

window.openAuditLogsModal = function() {
  if (!window.authService?.isAdmin()) {
    alert("Chỉ Quản trị viên (Admin CDC) mới có quyền truy cập Nhật ký đăng nhập & truy vết!");
    return;
  }
  const modal = document.getElementById("modal-audit-logs");
  if (modal) { modal.classList.add("active"); modal.style.display = "flex"; }
  renderAuditLogsTable();
};

window.closeAuditLogsModal = function() {
  const modal = document.getElementById("modal-audit-logs");
  if (modal) { modal.classList.remove("active"); modal.style.display = "none"; }
};

window.renderAuditLogsTable = async function() {
  const auth = window.authService;
  const tbody = document.getElementById("audit-logs-tbody");
  const kpiRow = document.getElementById("audit-kpi-row");
  if (!auth || !tbody) return;

  const qRaw = (document.getElementById("audit-search-input")?.value || "").trim();
  const q = qRaw.toLowerCase();
  const typeFilter = document.getElementById("audit-type-filter")?.value || "ALL";
  const curUser = auth.getCurrentUser();

  let filtered = [];
  let okCount = 0;
  let failCount = 0;
  let totalCount = 0;
  let serverLabel = "Lưu cục bộ (Trình duyệt)";

  if (auth.serverMode) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1rem; color:var(--text-muted);"><i class="fa-solid fa-spinner fa-spin"></i> Đang truy vấn PostgreSQL 18...</td></tr>`;
    const qs = new URLSearchParams({ q: qRaw, type: typeFilter, limit: "200" });
    const resp = await auth.apiFetch(`/api/audit/logs?${qs.toString()}`, { cache: "no-store" });
    if (resp.ok && resp.data?.success) {
      filtered = resp.data.logs || [];
      okCount = resp.data.summary?.okCount || 0;
      failCount = resp.data.summary?.failCount || 0;
      totalCount = resp.data.summary?.totalCount || filtered.length;
      const activeSess = resp.data.summary?.activeSessions ?? 1;
      serverLabel = `PostgreSQL 18 • ${activeSess} phiên đang online`;
    }
  } else {
    const allLogs = auth.getAuditLogs();
    okCount = allLogs.filter(l => l.eventType === "LOGIN_SUCCESS").length;
    failCount = allLogs.filter(l => l.eventType === "LOGIN_FAILED" || l.eventType === "LOCKOUT").length;
    totalCount = allLogs.length;
    filtered = allLogs.filter(item => {
      if (typeFilter === "LOGIN_FAILED" && item.eventType !== "LOGIN_FAILED" && item.eventType !== "LOCKOUT") return false;
      else if (typeFilter === "LOGOUT" && item.eventType !== "LOGOUT" && item.eventType !== "SESSION_EXPIRED") return false;
      else if (typeFilter === "SECURITY_ADMIN" && !["USER_REGISTER", "USER_CONTACT_UPDATED", "FORCE_PW_CHANGE", "PW_RESET", "USER_CREATED", "USER_DELETED", "PERM_TOGGLED"].includes(item.eventType)) return false;
      else if (typeFilter === "LOGIN_SUCCESS" && item.eventType !== "LOGIN_SUCCESS") return false;
      else if (typeFilter === "VIEW_ACCESS" && item.eventType !== "VIEW_ACCESS") return false;

      if (q) {
        const hay = `${item.localTime} ${item.sessionId} ${item.username} ${item.name} ${item.ward} ${item.eventType} ${item.details} ${item.ipAddress || ""}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  if (kpiRow) {
    kpiRow.innerHTML = `
      <div class="audit-kpi-box">
        <div class="audit-kpi-lbl">Phiên hiện tại (${serverLabel})</div>
        <div class="audit-kpi-val" style="color:var(--accent-cyan); font-family:'Fira Code', monospace;">${curUser?.sessionId || "--"}</div>
      </div>
      <div class="audit-kpi-box">
        <div class="audit-kpi-lbl">Đăng nhập thành công</div>
        <div class="audit-kpi-val" style="color:#34d399;">${okCount}</div>
      </div>
      <div class="audit-kpi-box">
        <div class="audit-kpi-lbl">Cảnh báo sai MK / Khóa</div>
        <div class="audit-kpi-val" style="color:${failCount > 0 ? '#f87171' : 'var(--text-main)'};">${failCount}</div>
      </div>
      <div class="audit-kpi-box">
        <div class="audit-kpi-lbl">Tổng bản ghi nhật ký</div>
        <div class="audit-kpi-val">${totalCount}</div>
      </div>
    `;
  }

  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="6" style="text-align:center; padding:1.25rem; color:var(--text-muted);">Không tìm thấy bản ghi nhật ký phù hợp.</td></tr>`;
    return;
  }

  const eventLabels = {
    LOGIN_SUCCESS: "Đăng nhập",
    LOGIN_FAILED: "Sai mật khẩu",
    LOCKOUT: "Khóa tạm thời",
    LOGOUT: "Đăng xuất",
    SESSION_EXPIRED: "Hết phiên",
    USER_REGISTER: "Đăng ký đơn vị",
    USER_CONTACT_UPDATED: "Cập nhật đầu mối",
    FORCE_PW_CHANGE: "Đổi MK lần đầu",
    PW_RESET: "Đặt lại MK",
    USER_CREATED: "Tạo tài khoản",
    USER_DELETED: "Xóa tài khoản",
    PERM_TOGGLED: "Đổi phân quyền",
    VIEW_ACCESS: "Truy cập mục"
  };

  tbody.innerHTML = filtered.slice(0, 200).map(l => {
    const stClass = l.status === "ONLINE" ? "audit-st-online"
      : (l.status === "WARNING" ? "audit-st-warning"
        : (l.status === "BLOCKED" ? "audit-st-blocked"
          : (l.status === "UPDATED" ? "audit-st-updated" : "audit-st-offline")));
    return `
      <tr>
        <td style="white-space:nowrap; font-family:'Fira Code', monospace; font-size:0.7rem;">${l.localTime}</td>
        <td><code style="font-weight:700; color:var(--accent-cyan);">${l.sessionId}</code></td>
        <td>
          <div style="font-weight:700;">@${l.username} <span style="font-size:0.65rem; color:var(--text-muted);">(${l.role})</span></div>
          <div style="font-size:0.66rem; color:var(--text-muted);">${l.name}</div>
        </td>
        <td style="font-weight:600; font-size:0.72rem;">${eventLabels[l.eventType] || l.eventType}</td>
        <td style="text-align:center;"><span class="audit-status-badge ${stClass}">${l.status}</span></td>
        <td style="font-size:0.7rem;">
          <div>${l.details || "--"}</div>
          <div style="font-size:0.64rem; color:var(--text-muted);">${l.ipAddress ? `IP: ${l.ipAddress} • ` : ""}${l.device || ""}</div>
        </td>
      </tr>
    `;
  }).join("");
};

window.exportAuditLogsCsv = async function() {
  const auth = window.authService;
  if (!auth?.isAdmin()) return;
  if (auth.serverMode && auth.getToken()) {
    try {
      const res = await fetch("/api/audit/export.csv", {
        headers: { "Authorization": `Bearer ${auth.getToken()}` }
      });
      if (res.ok) {
        const blob = await res.blob();
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = `CDC_DaNang_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
        document.body.appendChild(a);
        a.click();
        a.remove();
        setTimeout(() => URL.revokeObjectURL(url), 1000);
        return;
      }
    } catch (_) {}
  }
  const logs = auth.getAuditLogs();
  const esc = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
  const header = ["Thoi gian", "Ma phien (Watermark)", "Tai khoan", "Don vi", "Vai tro", "Dia ban", "Su kien", "Trang thai", "Chi tiet", "IP Truy cap", "Thiet bi"];
  const rows = [header.join(",")];
  logs.forEach(l => {
    rows.push([
      esc(l.localTime), esc(l.sessionId), esc(l.username), esc(l.name),
      esc(l.role), esc(l.ward), esc(l.eventType), esc(l.status), esc(l.details), esc(l.ipAddress || ""), esc(l.device)
    ].join(","));
  });
  const blob = new Blob(["\uFEFF" + rows.join("\r\n")], { type: "text/csv;charset=utf-8;" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `CDC_DaNang_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv`;
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
};

window.updateAuthUI = function() {
  const auth = window.authService;
  const user = auth ? auth.getCurrentUser() : null;
  const gateEl = document.getElementById("auth-gate-overlay");
  const btnLogin = document.getElementById("btn-open-login");
  const profileBox = document.getElementById("user-profile-box");
  const btnManage = document.getElementById("btn-open-manage-users");
  const btnAuditLogs = document.getElementById("btn-open-audit-logs");
  const btnHeroAudit = document.getElementById("btn-hero-audit-logs");
  const btnLogout = document.getElementById("btn-logout");
  const btnSim = document.getElementById("btn-toggle-sim");
  const btnUpload = document.getElementById("btn-open-upload");
  const guestView = document.getElementById("guest-view");
  const mapEl = document.getElementById("map");
  const tvView = document.getElementById("tv-wallboard-view");

  const scopeBanner = document.getElementById("scope-banner");
  const scopeIcon = document.getElementById("scope-icon");
  const scopeTitle = document.getElementById("scope-title");
  const scopeDesc = document.getElementById("scope-desc");

  if (user) {
    document.body.classList.remove("auth-locked");
    if (gateEl) gateEl.style.display = "none";
    if (btnLogin) btnLogin.style.display = "none";
    if (profileBox) profileBox.style.display = "flex";
    if (btnLogout) btnLogout.style.display = "flex";

    // Kiểm tra nếu tài khoản bắt buộc đổi mật khẩu lần đầu
    if (user.mustChangePassword) {
      if (typeof openForceChangePasswordModal === "function") {
        openForceChangePasswordModal();
      }
    } else if (typeof closeForceChangePasswordModal === "function") {
      closeForceChangePasswordModal();
    }

    const nameEl = document.getElementById("user-display-name");
    if (nameEl) nameEl.innerText = user.name;

    const sidEl = document.getElementById("user-session-id-pill");
    if (sidEl) sidEl.innerText = `${user.sessionId || "SID-000000"} • ONLINE`;

    const meta = auth.getSessionMetadata();
    const heroUser = document.getElementById("hero-sec-username");
    const heroRole = document.getElementById("hero-sec-role");
    const heroWard = document.getElementById("hero-sec-ward");
    const heroSid = document.getElementById("hero-sec-sid");
    const heroLoginAt = document.getElementById("hero-sec-login-at");
    if (heroUser) heroUser.innerText = `@${user.username}`;
    if (heroRole) heroRole.innerText = user.role;
    if (heroWard) heroWard.innerText = user.ward === "ALL" ? "Toàn TP Đà Nẵng" : user.ward;
    if (heroSid) heroSid.innerText = user.sessionId || "SID-000000";
    if (heroLoginAt) heroLoginAt.innerText = auth.formatLocalDateTime(meta?.loggedInAt || user.loggedInAt || Date.now());

    const roleBadge = document.getElementById("user-display-role");
    const avatarBadge = document.getElementById("user-avatar-badge");

    if (user.role === "ADMIN" || user.role === "SYT") {
      const isSyt = user.role === "SYT";
      if (roleBadge) {
        roleBadge.innerText = isSyt ? "SYT (TOÀN TP)" : "ADMIN (TOÀN TP)";
        roleBadge.className = isSyt ? "user-role-badge role-syt" : "user-role-badge role-admin";
      }
      if (avatarBadge) {
        avatarBadge.className = isSyt ? "user-avatar avatar-syt" : "user-avatar avatar-admin";
        avatarBadge.innerHTML = isSyt ? `<i class="fa-solid fa-building-shield"></i>` : `<i class="fa-solid fa-user-shield"></i>`;
      }
      if (btnManage) btnManage.style.display = "flex";
      if (btnAuditLogs) btnAuditLogs.style.display = "flex";
      if (btnHeroAudit) btnHeroAudit.style.display = "flex";
      if (btnSim) btnSim.style.display = "flex";
      if (btnUpload) btnUpload.style.display = "flex";

      if (scopeBanner) {
        scopeBanner.className = "scope-alert-card scope-admin";
        if (scopeIcon) scopeIcon.className = isSyt ? "fa-solid fa-building-shield" : "fa-solid fa-shield-halved";
        if (scopeTitle) scopeTitle.innerText = isSyt
          ? "CHẾ ĐỘ SỞ Y TẾ TP. ĐÀ NẴNG — SYT (NGANG CẤP CDC • TOÀN THÀNH PHỐ)"
          : "CHẾ ĐỘ QUẢN TRỊ VIÊN CDC (TOÀN THÀNH PHỐ)";
        if (scopeDesc) scopeDesc.innerText = "Toàn quyền truy cập cả thành phố: Xem Ổ dịch nhỏ SXH (ODN), Chi tiết ca bệnh cá nhân, quản lý tài khoản & nhật ký truy vết.";
      }
    } else {
      const isUbnd = user.role === "UBND";
      const hasCasePerm = !!user.canViewCaseDetails;
      if (roleBadge) {
        roleBadge.innerText = `${isUbnd ? "UBND" : "TRẠM Y TẾ"}: ${user.ward}`;
        roleBadge.className = isUbnd ? "user-role-badge role-ubnd" : "user-role-badge role-tyt";
      }
      if (avatarBadge) {
        avatarBadge.className = "user-avatar avatar-tyt";
        avatarBadge.innerHTML = isUbnd ? `<i class="fa-solid fa-landmark"></i>` : `<i class="fa-solid fa-house-medical"></i>`;
      }
      if (btnManage) btnManage.style.display = "none";
      if (btnAuditLogs) btnAuditLogs.style.display = "none";
      if (btnHeroAudit) btnHeroAudit.style.display = "none";
      if (btnSim) btnSim.style.display = "none";
      if (btnUpload) btnUpload.style.display = "none";

      if (scopeBanner) {
        scopeBanner.className = "scope-alert-card scope-tyt";
        if (scopeIcon) scopeIcon.className = hasCasePerm ? "fa-solid fa-eye" : "fa-solid fa-house-medical-flag";
        if (scopeTitle) scopeTitle.innerText = `ĐỊA BÀN QUẢN LÝ: ${user.ward.toUpperCase()}`;
        if (scopeDesc) {
          scopeDesc.innerText = hasCasePerm
            ? `Đơn vị được phân quyền xem Ổ dịch nhỏ SXH & Chi tiết ca bệnh trên địa bàn ${user.ward}.`
            : `Chế độ Giám sát Ổ Dịch Nhỏ SXH (ODN): Xem toàn bộ biểu mẫu báo cáo & ổ dịch nhỏ SXH theo Tổ dân phố thuộc ${user.ward} (ẩn chi tiết ca bệnh).`;
        }
      }
    }
  } else {
    // CHƯA ĐĂNG NHẬP: KHÓA TOÀN BỘ HỆ THỐNG BẰNG CỔNG ĐĂNG NHẬP BẮT BUỘC
    document.body.classList.add("auth-locked");
    if (gateEl) gateEl.style.display = "flex";
    if (btnLogin) btnLogin.style.display = "flex";
    if (profileBox) profileBox.style.display = "none";
    if (btnManage) btnManage.style.display = "none";
    if (btnAuditLogs) btnAuditLogs.style.display = "none";
    if (btnHeroAudit) btnHeroAudit.style.display = "none";
    if (btnLogout) btnLogout.style.display = "none";
    if (btnSim) btnSim.style.display = "none";
    if (btnUpload) btnUpload.style.display = "none";
    if (guestView) guestView.style.display = "none";
    if (mapEl) mapEl.style.display = "none";
    if (tvView) tvView.style.display = "none";
    document.body.classList.remove("tv-mode-active");
    if (typeof closeUsersModal === "function") closeUsersModal();
    if (typeof closeAuditLogsModal === "function") closeAuditLogsModal();
    if (typeof closeMySessionModal === "function") closeMySessionModal();

    const gateUser = document.getElementById("gate-username");
    if (gateUser) setTimeout(() => gateUser.focus(), 60);
  }

  // Cập nhật chế độ hiển thị View Mode & đồng bộ Watermark
  if (typeof window.updateViewMode === "function") {
    window.updateViewMode();
  }
  if (window.cdcWatermark) {
    window.cdcWatermark.sync();
  }
};

// Cập nhật lại watermark ngay khi đổi Giao diện Sáng / Tối
window.addEventListener("theme:changed", () => {
  if (window.cdcWatermark) window.cdcWatermark.sync();
});

// Tự động khởi tạo ngay khi tài liệu sẵn sàng
if (document.readyState === "loading") {
  document.addEventListener("DOMContentLoaded", () => {
    updateAuthUI();
  });
} else {
  updateAuthUI();
}
