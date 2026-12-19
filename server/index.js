/**
 * ============================================================================
 * CDC ĐÀ NẴNG - BACKEND API & POSTGRESQL 18 PERSISTENCE
 * Quản lý xác thực JWT, 190 tài khoản (Admin CDC / SYT / 94 TYT / 94 UBND),
 * Đăng ký đơn vị qua Email (SMTP) & Nhật ký truy vết tập trung
 * ============================================================================
 */
const crypto = require("crypto");
const express = require("express");
const { Pool } = require("pg");
const nodemailer = require("nodemailer");

const MAX_FAILED_ATTEMPTS = 5;
const LOCKOUT_DURATION_MS = 5 * 60 * 1000;
const SESSION_TTL_MS = 8 * 60 * 60 * 1000;
const REGISTER_WINDOW_MS = 15 * 60 * 1000;
const REGISTER_MAX_PER_IP = 20;
const ADMIN_ROLES = new Set(["ADMIN", "SYT"]);

function isAdminRole(role) {
  return ADMIN_ROLES.has(String(role || "").toUpperCase());
}

function generateTempPassword() {
  return "Cdc@" + crypto.randomBytes(3).toString("hex").toUpperCase();
}

function maskEmail(email) {
  const parts = String(email || "").trim().split("@");
  if (parts.length !== 2) return "***";
  const local = parts[0];
  const domain = parts[1];
  const shown = local.length <= 2 ? local[0] || "*" : local.slice(0, 2);
  return `${shown}***@${domain}`;
}

function escapeHtml(str) {
  return String(str || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function createMailTransporter(options = {}) {
  if (options.mailTransporter) return options.mailTransporter;
  const host = String(process.env.SMTP_HOST || "").trim();
  if (!host) return null;
  const port = parseInt(process.env.SMTP_PORT || "587", 10);
  const secure = String(process.env.SMTP_SECURE || "").toLowerCase() === "true" || port === 465;
  const user = String(process.env.SMTP_USER || "").trim();
  const pass = String(process.env.SMTP_PASS || "").trim();
  return nodemailer.createTransport({
    host,
    port,
    secure,
    auth: user ? { user, pass } : undefined
  });
}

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

const LEGACY_NON_DANANG_USERNAMES = [
  "tyt_binhson", "ubnd_binhson",
  "tyt_vantuong", "ubnd_vantuong",
  "tyt_binhminh", "ubnd_binhminh",
  "tyt_chanmaylangco", "ubnd_chanmaylangco",
  "tyt_nghialo", "ubnd_nghialo",
  "tyt_binhchuong", "ubnd_binhchuong"
];

function sha256Hex(str) {
  return crypto.createHash("sha256").update(String(str || ""), "utf8").digest("hex");
}

function safeEqualHex(a, b) {
  const bufA = Buffer.from(String(a || ""), "utf8");
  const bufB = Buffer.from(String(b || ""), "utf8");
  if (bufA.length !== bufB.length) return false;
  return crypto.timingSafeEqual(bufA, bufB);
}

function normalizeWardSlug(ward) {
  const clean = String(ward || "").replace(/^(Phường|Xã|Đặc khu)\s+/i, "");
  return clean
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/đ/g, "d")
    .replace(/Đ/g, "d")
    .toLowerCase()
    .replace(/[^a-z0-9]/g, "");
}

function buildPreseededUsers() {
  const sytSalt = sha256Hex("SALT_CDC_syt").substring(0, 32);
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
      registrationStatus: "ACTIVE"
    },
    {
      username: "syt",
      passwordHash: sha256Hex(`syt123:${sytSalt}`),
      salt: sytSalt,
      name: "Sở Y Tế TP. Đà Nẵng (SYT)",
      role: "SYT",
      ward: "ALL",
      district: "Toàn thành phố",
      canViewCaseDetails: true,
      mustChangePassword: false,
      registrationStatus: "ACTIVE"
    }
  ];

  DANANG_WARDS_LIST.forEach((ward) => {
    const slug = normalizeWardSlug(ward);
    const tytUser = `tyt_${slug}`;
    const tytSalt = sha256Hex(`SALT_CDC_${tytUser}`).substring(0, 32);
    users.push({
      username: tytUser,
      passwordHash: sha256Hex(`tyt123:${tytSalt}`),
      salt: tytSalt,
      name: `Trạm Y Tế ${ward}`,
      role: "TYT",
      ward,
      district: ward,
      canViewCaseDetails: false,
      mustChangePassword: true,
      registrationStatus: "UNCLAIMED"
    });

    const ubndUser = `ubnd_${slug}`;
    const ubndSalt = sha256Hex(`SALT_CDC_${ubndUser}`).substring(0, 32);
    users.push({
      username: ubndUser,
      passwordHash: sha256Hex(`ubnd123:${ubndSalt}`),
      salt: ubndSalt,
      name: `UBND ${ward}`,
      role: "UBND",
      ward,
      district: ward,
      canViewCaseDetails: false,
      mustChangePassword: true,
      registrationStatus: "UNCLAIMED"
    });
  });

  return users;
}

function formatVnDateTime(dateInput = new Date()) {
  const d = dateInput instanceof Date ? dateInput : new Date(dateInput);
  const parts = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Ho_Chi_Minh",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    second: "2-digit",
    hour12: false
  }).formatToParts(d);
  const map = {};
  parts.forEach((p) => { map[p.type] = p.value; });
  return `${map.day}/${map.month}/${map.year} ${map.hour}:${map.minute}:${map.second}`;
}

function getClientIp(req) {
  const xff = req.headers["x-forwarded-for"];
  const raw = Array.isArray(xff)
    ? xff[0]
    : (xff ? String(xff).split(",")[0] : (req.headers["x-real-ip"] || req.socket?.remoteAddress || ""));
  return String(raw || "").replace(/^::ffff:/, "").trim() || "unknown";
}

function summarizeDevice(req, clientDevice) {
  if (clientDevice && String(clientDevice).trim()) {
    return String(clientDevice).trim().slice(0, 120);
  }
  const ua = String(req.headers["user-agent"] || "");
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
  return `${browser}/${os}`;
}

function base64UrlEncode(input) {
  return Buffer.from(input).toString("base64url");
}

function base64UrlDecode(str) {
  return Buffer.from(str, "base64url").toString("utf8");
}

function signJwt(payload, secret) {
  const header = base64UrlEncode(JSON.stringify({ alg: "HS256", typ: "JWT" }));
  const body = base64UrlEncode(JSON.stringify(payload));
  const sig = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  return `${header}.${body}.${sig}`;
}

function verifyJwt(token, secret) {
  if (!token || typeof token !== "string") return null;
  const parts = token.split(".");
  if (parts.length !== 3) return null;
  const [header, body, sig] = parts;
  const expected = crypto.createHmac("sha256", secret).update(`${header}.${body}`).digest("base64url");
  if (!safeEqualHex(sig, expected)) return null;
  try {
    const payload = JSON.parse(base64UrlDecode(body));
    if (!payload.exp || Date.now() > payload.exp) return null;
    return payload;
  } catch (_) {
    return null;
  }
}

async function initDatabase(pool) {
  await pool.query(`
    CREATE TABLE IF NOT EXISTS cdc_users (
      username TEXT PRIMARY KEY,
      password_hash TEXT NOT NULL,
      salt TEXT NOT NULL,
      name TEXT NOT NULL,
      role TEXT NOT NULL,
      ward TEXT NOT NULL,
      district TEXT NOT NULL DEFAULT '',
      can_view_case_details BOOLEAN NOT NULL DEFAULT FALSE,
      must_change_password BOOLEAN NOT NULL DEFAULT TRUE,
      email TEXT,
      registered_by TEXT NOT NULL DEFAULT '',
      registered_phone TEXT NOT NULL DEFAULT '',
      registered_at TIMESTAMPTZ,
      registration_status TEXT NOT NULL DEFAULT 'UNCLAIMED',
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      password_changed_at TIMESTAMPTZ
    );
  `);

  // Idempotent migration cho bảng cdc_users đã tồn tại từ bản trước
  await pool.query(`
    ALTER TABLE cdc_users ADD COLUMN IF NOT EXISTS email TEXT;
    ALTER TABLE cdc_users ADD COLUMN IF NOT EXISTS registered_by TEXT NOT NULL DEFAULT '';
    ALTER TABLE cdc_users ADD COLUMN IF NOT EXISTS registered_phone TEXT NOT NULL DEFAULT '';
    ALTER TABLE cdc_users ADD COLUMN IF NOT EXISTS registered_at TIMESTAMPTZ;
    ALTER TABLE cdc_users ADD COLUMN IF NOT EXISTS registration_status TEXT NOT NULL DEFAULT 'UNCLAIMED';
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cdc_sessions (
      session_id TEXT PRIMARY KEY,
      username TEXT NOT NULL,
      role TEXT NOT NULL,
      ward TEXT NOT NULL,
      token_jti TEXT NOT NULL,
      logged_in_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      last_seen_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      expires_at TIMESTAMPTZ NOT NULL,
      revoked BOOLEAN NOT NULL DEFAULT FALSE,
      last_view TEXT NOT NULL DEFAULT 'Trang chủ',
      ip_address TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL DEFAULT ''
    );
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cdc_audit_logs (
      id BIGSERIAL PRIMARY KEY,
      ts TIMESTAMPTZ NOT NULL DEFAULT NOW(),
      event_type TEXT NOT NULL,
      status TEXT NOT NULL,
      session_id TEXT NOT NULL DEFAULT '--',
      username TEXT NOT NULL DEFAULT '--',
      name TEXT NOT NULL DEFAULT '--',
      role TEXT NOT NULL DEFAULT '--',
      ward TEXT NOT NULL DEFAULT '--',
      details TEXT NOT NULL DEFAULT '',
      ip_address TEXT NOT NULL DEFAULT '',
      device TEXT NOT NULL DEFAULT ''
    );
  `);

  await pool.query(`
    CREATE INDEX IF NOT EXISTS idx_cdc_audit_ts ON cdc_audit_logs (ts DESC);
    CREATE INDEX IF NOT EXISTS idx_cdc_audit_sid ON cdc_audit_logs (session_id);
    CREATE INDEX IF NOT EXISTS idx_cdc_audit_user ON cdc_audit_logs (username);
    CREATE INDEX IF NOT EXISTS idx_cdc_sessions_user ON cdc_sessions (username);
  `);

  await pool.query(`
    CREATE TABLE IF NOT EXISTS cdc_login_attempts (
      attempt_key TEXT PRIMARY KEY,
      attempts INTEGER NOT NULL DEFAULT 0,
      last_failed_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    );
  `);

async function resetAllToDefaultUsers(pool, keepAdminSessionId = null) {
  const preseeded = buildPreseededUsers();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM cdc_users WHERE username = ANY($1)", [LEGACY_NON_DANANG_USERNAMES]);
    for (const u of preseeded) {
      await client.query(
        `INSERT INTO cdc_users (username, password_hash, salt, name, role, ward, district, can_view_case_details, must_change_password, registration_status, email, registered_by, registered_phone, registered_at, password_changed_at)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, NULL, '', '', NULL, NULL)
         ON CONFLICT (username) DO UPDATE SET
           password_hash = EXCLUDED.password_hash,
           salt = EXCLUDED.salt,
           name = EXCLUDED.name,
           role = EXCLUDED.role,
           can_view_case_details = EXCLUDED.can_view_case_details,
           must_change_password = EXCLUDED.must_change_password,
           registration_status = EXCLUDED.registration_status,
           email = NULL,
           registered_by = '',
           registered_phone = '',
           registered_at = NULL,
           password_changed_at = NULL`,
        [u.username, u.passwordHash, u.salt, u.name, u.role, u.ward, u.district, u.canViewCaseDetails, u.mustChangePassword, u.registrationStatus]
      );
    }
    await client.query("DELETE FROM cdc_login_attempts");
    if (keepAdminSessionId) {
      await client.query("UPDATE cdc_sessions SET revoked = TRUE WHERE session_id <> $1", [keepAdminSessionId]);
    } else {
      await client.query("UPDATE cdc_sessions SET revoked = TRUE");
    }
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
  return preseeded.length;
}

  // Seed 190 tài khoản chuẩn (Admin CDC + SYT + 94 TYT + 94 UBND) nếu chưa tồn tại (hoặc reset khi bật RESET_ALL_USERS_ON_BOOT=true)
  if (process.env.RESET_ALL_USERS_ON_BOOT === "true") {
    await resetAllToDefaultUsers(pool, null);
    console.log("RESET_ALL_USERS_ON_BOOT=true -> Reset all 190 accounts to defaults.");
    return;
  }
  const preseeded = buildPreseededUsers();
  const client = await pool.connect();
  try {
    await client.query("BEGIN");
    await client.query("DELETE FROM cdc_users WHERE username = ANY($1)", [LEGACY_NON_DANANG_USERNAMES]);
    for (const u of preseeded) {
      await client.query(
        `INSERT INTO cdc_users (username, password_hash, salt, name, role, ward, district, can_view_case_details, must_change_password, registration_status)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
         ON CONFLICT (username) DO NOTHING`,
        [u.username, u.passwordHash, u.salt, u.name, u.role, u.ward, u.district, u.canViewCaseDetails, u.mustChangePassword, u.registrationStatus]
      );
    }
    await client.query("UPDATE cdc_users SET registration_status = 'ACTIVE' WHERE role IN ('ADMIN', 'SYT') AND registration_status <> 'ACTIVE'");
    await client.query("COMMIT");
  } catch (err) {
    await client.query("ROLLBACK");
    throw err;
  } finally {
    client.release();
  }
}

function createApp(pool, options = {}) {
  const jwtSecret = options.jwtSecret || process.env.JWT_SECRET || crypto.randomBytes(32).toString("hex");
  const mailTransporter = createMailTransporter(options);
  const registerRateMap = new Map();
  const app = express();
  app.set("trust proxy", true);
  app.use(express.json({ limit: "256kb" }));

  function isSmtpConfigured() {
    return !!mailTransporter;
  }

  async function sendUnitCredentialsEmail({ to, unitName, username, tempPassword, role, ward, fullName, publicUrl, isResend = false }) {
    if (!mailTransporter) return { sent: false, smtpConfigured: false };
    const from = String(process.env.SMTP_FROM || process.env.SMTP_USER || "noreply@cdcdanang.vn").trim();
    const roleLabel = role === "UBND" ? "UBND Xã/Phường" : "Trạm Y tế (TYT)";
    const appUrl = String(publicUrl || process.env.APP_PUBLIC_URL || "").trim();
    const subject = isResend
      ? `[CDC Đà Nẵng] Cấp lại thông tin đăng nhập ${username} (${unitName})`
      : `[CDC Đà Nẵng] Kích hoạt tài khoản Giám sát Dịch tễ — ${unitName}`;
    const safeUrlHtml = appUrl
      ? `<p style="margin:12px 0 0;">Truy cập hệ thống tại: <a href="${escapeHtml(appUrl)}" style="color:#0284c7;font-weight:600;">${escapeHtml(appUrl)}</a></p>`
      : "";
    const html = `
      <div style="font-family:Arial,Helvetica,sans-serif;max-width:600px;margin:0 auto;border:1px solid #e2e8f0;border-radius:12px;overflow:hidden;background:#ffffff;color:#0f172a;">
        <div style="background:linear-gradient(135deg,#0f172a,#0369a1);color:#ffffff;padding:20px 24px;">
          <div style="font-size:12px;letter-spacing:0.8px;text-transform:uppercase;opacity:0.85;">Trung Tâm Kiểm Soát Bệnh Tật TP. Đà Nẵng</div>
          <h2 style="margin:6px 0 0;font-size:18px;">Thông Tin Tài Khoản Bản Đồ Dịch Tễ Số</h2>
        </div>
        <div style="padding:22px 24px;font-size:14px;line-height:1.6;">
          <p style="margin-top:0;">Kính gửi <strong>${escapeHtml(fullName || unitName)}</strong>,</p>
          <p>Hệ thống đã tiếp nhận đăng ký và kích hoạt tài khoản cho đơn vị <strong>${escapeHtml(unitName)}</strong> (${escapeHtml(roleLabel)} — Địa bàn: <strong>${escapeHtml(ward)}</strong>).</p>
          <div style="background:#f8fafc;border:1px solid #cbd5e1;border-radius:10px;padding:14px 18px;margin:16px 0;">
            <div><strong>Tên đăng nhập:</strong> <code style="font-size:15px;color:#0369a1;font-weight:700;">${escapeHtml(username)}</code></div>
            <div style="margin-top:6px;"><strong>Mật khẩu tạm thời:</strong> <code style="font-size:15px;color:#dc2626;font-weight:700;">${escapeHtml(tempPassword)}</code></div>
          </div>
          <p style="color:#475569;font-size:13px;">Lưu ý bảo mật: Khi đăng nhập lần đầu, hệ thống sẽ yêu cầu đổi sang mật khẩu riêng của đơn vị (tối thiểu 6 ký tự). Không chia sẻ thông tin đăng nhập cho cá nhân không có thẩm quyền.</p>
          ${safeUrlHtml}
        </div>
        <div style="background:#f1f5f9;padding:12px 24px;font-size:12px;color:#64748b;">
          Email tự động từ Hệ thống Giám sát Dịch tễ CDC Đà Nẵng. Vui lòng không trả lời thư này.
        </div>
      </div>
    `;
    const text = [
      `CDC DA NANG - THONG TIN TAI KHOAN GIAM SAT DICH TE`,
      `Don vi: ${unitName} (${roleLabel} - ${ward})`,
      `Nguoi dang ky: ${fullName || unitName}`,
      `Ten dang nhap: ${username}`,
      `Mat khau tam thoi: ${tempPassword}`,
      appUrl ? `Duong dan he thong: ${appUrl}` : "",
      `Luu y: Vui long doi mat khau ngay khi dang nhap lan dau.`
    ].filter(Boolean).join("\n");

    await mailTransporter.sendMail({ from, to, subject, text, html });
    return { sent: true, smtpConfigured: true };
  }

  async function writeAudit({ eventType, status, sessionId = "--", username = "--", name = "--", role = "--", ward = "--", details = "", ipAddress = "", device = "" }) {
    try {
      await pool.query(
        `INSERT INTO cdc_audit_logs (event_type, status, session_id, username, name, role, ward, details, ip_address, device)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)`,
        [eventType, status, sessionId, username, name, role, ward, details, ipAddress, device]
      );
    } catch (err) {
      console.error("Audit log insert error:", err.message);
    }
  }

  async function requireAuth(req, res, next) {
    const authHeader = String(req.headers.authorization || "");
    const token = authHeader.startsWith("Bearer ") ? authHeader.slice(7).trim() : "";
    const payload = verifyJwt(token, jwtSecret);
    if (!payload || !payload.sid || !payload.jti) {
      return res.status(401).json({ success: false, message: "Phiên đăng nhập không hợp lệ hoặc đã hết hạn!" });
    }
    try {
      const { rows } = await pool.query(
        `SELECT s.session_id, s.username, s.logged_in_at, s.expires_at, s.revoked, s.last_view,
                u.name, u.role, u.ward, u.district, u.can_view_case_details, u.must_change_password,
                u.email, u.registered_by, u.registered_phone, u.registered_at, u.registration_status
         FROM cdc_sessions s
         JOIN cdc_users u ON u.username = s.username
         WHERE s.session_id = $1 AND s.token_jti = $2`,
        [payload.sid, payload.jti]
      );
      const row = rows[0];
      if (!row || row.revoked || new Date(row.expires_at).getTime() <= Date.now()) {
        return res.status(401).json({ success: false, message: "Phiên đăng nhập đã kết thúc!" });
      }
      req.authUser = {
        username: row.username,
        name: row.name,
        role: row.role,
        ward: row.ward,
        district: row.district || "",
        canViewCaseDetails: isAdminRole(row.role) ? true : !!row.can_view_case_details,
        mustChangePassword: !!row.must_change_password,
        email: row.email || "",
        registeredBy: row.registered_by || "",
        registeredPhone: row.registered_phone || "",
        registeredAt: row.registered_at || null,
        registrationStatus: row.registration_status || (isAdminRole(row.role) ? "ACTIVE" : "UNCLAIMED"),
        sessionId: row.session_id,
        loggedInAt: new Date(row.logged_in_at).getTime(),
        expiresAt: new Date(row.expires_at).getTime(),
        lastView: row.last_view
      };
      next();
    } catch (err) {
      console.error("requireAuth error:", err);
      return res.status(500).json({ success: false, message: "Lỗi kiểm tra phiên máy chủ!" });
    }
  }

  function requireAdmin(req, res, next) {
    if (!req.authUser || !isAdminRole(req.authUser.role)) {
      return res.status(403).json({ success: false, message: "Chỉ Quản trị viên CDC Đà Nẵng / Sở Y Tế (SYT) mới có quyền thực hiện!" });
    }
    next();
  }

  // 1. HEALTHCHECK
  app.get("/api/health", async (req, res) => {
    try {
      const r = await pool.query("SELECT version() AS ver, NOW() AS now");
      res.json({
        ok: true,
        db: "connected",
        smtpConfigured: isSmtpConfigured(),
        postgresVersion: r.rows[0]?.ver || "PostgreSQL",
        serverTime: r.rows[0]?.now || new Date().toISOString()
      });
    } catch (err) {
      res.status(503).json({ ok: false, db: "error", message: err.message });
    }
  });

  // 2. LOGIN
  app.post("/api/auth/login", async (req, res) => {
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    const trimmedUser = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const attemptKey = `${ip}|${trimmedUser || "*"}`;

    try {
      // Kiểm tra khóa Brute-force
      const lockRes = await pool.query(
        "SELECT attempts, last_failed_at FROM cdc_login_attempts WHERE attempt_key = $1",
        [attemptKey]
      );
      if (lockRes.rows[0]) {
        const { attempts, last_failed_at } = lockRes.rows[0];
        const elapsed = Date.now() - new Date(last_failed_at).getTime();
        if (attempts >= MAX_FAILED_ATTEMPTS && elapsed < LOCKOUT_DURATION_MS) {
          const remainingSec = Math.ceil((LOCKOUT_DURATION_MS - elapsed) / 1000);
          await writeAudit({
            eventType: "LOCKOUT",
            status: "BLOCKED",
            username: trimmedUser || "(trống)",
            details: `Từ chối do đang bị khóa tạm thời (${remainingSec}s)`,
            ipAddress: ip,
            device
          });
          return res.status(429).json({
            success: false,
            message: `Hệ thống tạm khóa do nhập sai quá nhiều lần. Thử lại sau ${remainingSec} giây!`
          });
        }
        if (elapsed >= LOCKOUT_DURATION_MS) {
          await pool.query("DELETE FROM cdc_login_attempts WHERE attempt_key = $1", [attemptKey]);
        }
      }

      const userRes = await pool.query(
        `SELECT username, password_hash, salt, name, role, ward, district, can_view_case_details, must_change_password,
                email, registered_by, registered_phone, registered_at, registration_status
         FROM cdc_users WHERE LOWER(username) = $1`,
        [trimmedUser]
      );
      const user = userRes.rows[0];

      const recordFailure = async (foundUser, reasonPrefix) => {
        const up = await pool.query(
          `INSERT INTO cdc_login_attempts (attempt_key, attempts, last_failed_at)
           VALUES ($1, 1, NOW())
           ON CONFLICT (attempt_key) DO UPDATE
           SET attempts = CASE WHEN EXTRACT(EPOCH FROM (NOW() - cdc_login_attempts.last_failed_at)) * 1000 >= $2 THEN 1 ELSE cdc_login_attempts.attempts + 1 END,
               last_failed_at = NOW()
           RETURNING attempts`,
          [attemptKey, LOCKOUT_DURATION_MS]
        );
        const attempts = up.rows[0]?.attempts || 1;
        const remaining = MAX_FAILED_ATTEMPTS - attempts;
        await writeAudit({
          eventType: remaining > 0 ? "LOGIN_FAILED" : "LOCKOUT",
          status: remaining > 0 ? "WARNING" : "BLOCKED",
          username: foundUser ? foundUser.username : (trimmedUser || "(trống)"),
          name: foundUser ? foundUser.name : "--",
          role: foundUser ? foundUser.role : "--",
          ward: foundUser ? foundUser.ward : "--",
          details: `${reasonPrefix} (Lần thử ${attempts}/${MAX_FAILED_ATTEMPTS})`,
          ipAddress: ip,
          device
        });
        return remaining > 0
          ? `Tên đăng nhập hoặc mật khẩu không đúng! (Còn ${remaining} lần thử)`
          : "Bạn đã nhập sai 5 lần. Tạm khóa 5 phút để bảo vệ hệ thống!";
      };

      if (!user) {
        const msg = await recordFailure(null, "Tài khoản không tồn tại");
        return res.status(401).json({ success: false, message: msg });
      }

      const candidateHash = sha256Hex(`${password}:${user.salt}`);
      if (!safeEqualHex(candidateHash, user.password_hash)) {
        const msg = await recordFailure(user, "Sai mật khẩu");
        return res.status(401).json({ success: false, message: msg });
      }

      // Đăng nhập thành công
      await pool.query("DELETE FROM cdc_login_attempts WHERE attempt_key = $1", [attemptKey]);
      const sessionId = `SID-${crypto.randomBytes(3).toString("hex").toUpperCase()}`;
      const jti = crypto.randomBytes(16).toString("hex");
      const nowMs = Date.now();
      const expiresAt = new Date(nowMs + SESSION_TTL_MS);

      await pool.query(
        `INSERT INTO cdc_sessions (session_id, username, role, ward, token_jti, logged_in_at, last_seen_at, expires_at, ip_address, device)
         VALUES ($1, $2, $3, $4, $5, $6, $6, $7, $8, $9)`,
        [sessionId, user.username, user.role, user.ward, jti, new Date(nowMs), expiresAt, ip, device]
      );

      const sessionUser = {
        username: user.username,
        name: user.name,
        role: user.role,
        ward: user.ward,
        district: user.district || "",
        canViewCaseDetails: isAdminRole(user.role) ? true : !!user.can_view_case_details,
        mustChangePassword: !!user.must_change_password,
        email: user.email || "",
        registeredBy: user.registered_by || "",
        registeredPhone: user.registered_phone || "",
        registeredAt: user.registered_at || null,
        registrationStatus: user.registration_status || (isAdminRole(user.role) ? "ACTIVE" : "UNCLAIMED"),
        sessionId,
        loggedInAt: nowMs
      };

      const token = signJwt(
        { sub: user.username, role: user.role, sid: sessionId, jti, exp: expiresAt.getTime() },
        jwtSecret
      );

      await writeAudit({
        eventType: "LOGIN_SUCCESS",
        status: "ONLINE",
        sessionId,
        username: sessionUser.username,
        name: sessionUser.name,
        role: sessionUser.role,
        ward: sessionUser.ward,
        details: `Đăng nhập thành công qua PostgreSQL (${sessionUser.mustChangePassword ? "Cần đổi MK lần đầu" : "Đã kích hoạt"})`,
        ipAddress: ip,
        device
      });

      res.json({
        success: true,
        token,
        user: sessionUser,
        mustChangePassword: sessionUser.mustChangePassword,
        expiresAt: expiresAt.getTime()
      });
    } catch (err) {
      console.error("Login error:", err);
      res.status(500).json({ success: false, message: "Lỗi xác thực máy chủ CSDL!" });
    }
  });

  // 2B. SELF-REGISTRATION FOR UNIT ACCOUNTS (UBND / TYT -> SEND CREDENTIALS TO EMAIL)
  app.post("/api/auth/register", async (req, res) => {
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    const ward = String(req.body?.ward || "").trim();
    const district = String(req.body?.district || "").trim();
    const role = String(req.body?.role || "").trim().toUpperCase();
    const fullName = String(req.body?.fullName || "").trim();
    const phone = String(req.body?.phone || "").trim().slice(0, 30);
    const email = String(req.body?.email || "").trim().toLowerCase();

    // Giới hạn tốc độ đăng ký theo IP
    const now = Date.now();
    const recent = (registerRateMap.get(ip) || []).filter((t) => now - t < REGISTER_WINDOW_MS);
    if (recent.length >= REGISTER_MAX_PER_IP) {
      return res.status(429).json({
        success: false,
        message: "Bạn đã gửi quá nhiều yêu cầu đăng ký trong thời gian ngắn. Vui lòng thử lại sau ít phút!"
      });
    }
    recent.push(now);
    registerRateMap.set(ip, recent);

    if (!DANANG_WARDS_LIST.includes(ward)) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn đúng Xã / Phường / Đặc khu thuộc TP. Đà Nẵng!" });
    }
    if (!["TYT", "UBND"].includes(role)) {
      return res.status(400).json({ success: false, message: "Vui lòng chọn cấp đơn vị là Trạm Y tế (TYT) hoặc UBND!" });
    }
    if (fullName.length < 2) {
      return res.status(400).json({ success: false, message: "Vui lòng nhập họ tên cán bộ phụ trách (tối thiểu 2 ký tự)!" });
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ success: false, message: "Địa chỉ Email nhận tài khoản không hợp lệ!" });
    }

    const targetUsername = `${role.toLowerCase()}_${normalizeWardSlug(ward)}`;

    try {
      const found = await pool.query(
        `SELECT username, name, role, ward, district, email, registration_status
         FROM cdc_users WHERE LOWER(username) = $1`,
        [targetUsername]
      );
      const unitRow = found.rows[0];
      if (!unitRow) {
        return res.status(404).json({
          success: false,
          message: `Không tìm thấy tài khoản đơn vị "${targetUsername}" trong danh mục hệ thống!`
        });
      }

      if (String(unitRow.registration_status || "").toUpperCase() === "ACTIVE") {
        await writeAudit({
          eventType: "USER_REGISTER",
          status: "BLOCKED",
          username: unitRow.username,
          name: unitRow.name,
          role: unitRow.role,
          ward: unitRow.ward,
          details: `Từ chối đăng ký trùng do tài khoản đã kích hoạt (${maskEmail(unitRow.email)})`,
          ipAddress: ip,
          device
        });
        return res.status(409).json({
          success: false,
          message: `Tài khoản @${unitRow.username} (${unitRow.name}) đã được đăng ký kích hoạt trước đó (${maskEmail(unitRow.email)}). Nếu quên mật khẩu, vui lòng liên hệ Admin CDC Đà Nẵng để cấp lại!`
        });
      }

      const publicOrigin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : "");

      if (!mailTransporter) {
        await pool.query(
          `UPDATE cdc_users
           SET district = CASE WHEN $1 <> '' THEN $1 ELSE district END,
               email = $2,
               registered_by = $3,
               registered_phone = $4,
               registered_at = NOW(),
               registration_status = 'PENDING_SMTP'
           WHERE username = $5`,
          [district, email, fullName, phone, unitRow.username]
        );
        await writeAudit({
          eventType: "USER_REGISTER",
          status: "PENDING_SMTP",
          username: unitRow.username,
          name: unitRow.name,
          role: unitRow.role,
          ward: unitRow.ward,
          details: `Đăng ký đơn vị @${unitRow.username} (${fullName} • ${email}) — chờ Admin/SMTP gửi thông tin`,
          ipAddress: ip,
          device
        });
        return res.status(202).json({
          success: true,
          emailSent: false,
          smtpConfigured: false,
          pendingAdmin: true,
          username: unitRow.username,
          unitName: unitRow.name,
          maskedEmail: maskEmail(email),
          message: `Đã ghi nhận đăng ký cho ${unitRow.name} (${unitRow.username}) với email ${maskEmail(email)}. Tuy nhiên máy chủ chưa cấu hình SMTP gửi thư tự động — vui lòng liên hệ Tổ CNTT CDC Đà Nẵng để kích hoạt hoặc bấm Cấp lại mật khẩu!`
        });
      }

      const tempPassword = generateTempPassword();
      const newSalt = crypto.randomBytes(16).toString("hex");
      const newHash = sha256Hex(`${tempPassword}:${newSalt}`);

      try {
        await sendUnitCredentialsEmail({
          to: email,
          unitName: unitRow.name,
          username: unitRow.username,
          tempPassword,
          role: unitRow.role,
          ward: unitRow.ward,
          fullName,
          publicUrl: publicOrigin,
          isResend: false
        });
      } catch (mailErr) {
        console.error("Registration email delivery failed:", mailErr);
        await writeAudit({
          eventType: "USER_REGISTER",
          status: "EMAIL_FAILED",
          username: unitRow.username,
          name: unitRow.name,
          role: unitRow.role,
          ward: unitRow.ward,
          details: `Lỗi gửi email tới ${email}: ${String(mailErr.message || "").slice(0, 140)}`,
          ipAddress: ip,
          device
        });
        return res.status(502).json({
          success: false,
          smtpConfigured: true,
          emailSent: false,
          message: `Không gửi được email xác nhận tới ${email}: ${mailErr.message}`
        });
      }

      await pool.query(
        `UPDATE cdc_users
         SET salt = $1,
             password_hash = $2,
             must_change_password = TRUE,
             district = CASE WHEN $3 <> '' THEN $3 ELSE district END,
             email = $4,
             registered_by = $5,
             registered_phone = $6,
             registered_at = NOW(),
             registration_status = 'ACTIVE'
         WHERE username = $7`,
        [newSalt, newHash, district, email, fullName, phone, unitRow.username]
      );

      await writeAudit({
        eventType: "USER_REGISTER",
        status: "ACTIVATED",
        username: unitRow.username,
        name: unitRow.name,
        role: unitRow.role,
        ward: unitRow.ward,
        details: `Đăng ký & gửi thông tin TK @${unitRow.username} tới ${maskEmail(email)} (${fullName}${phone ? " • " + phone : ""})`,
        ipAddress: ip,
        device
      });

      return res.json({
        success: true,
        emailSent: true,
        smtpConfigured: true,
        username: unitRow.username,
        unitName: unitRow.name,
        maskedEmail: maskEmail(email),
        message: `Đăng ký thành công! Thông tin đăng nhập tài khoản "${unitRow.username}" đã được gửi về email ${maskEmail(email)}.`
      });
    } catch (err) {
      console.error("Register error:", err);
      return res.status(500).json({ success: false, message: "Lỗi máy chủ khi xử lý đăng ký tài khoản!" });
    }
  });

  // 3. CURRENT SESSION CHECK
  app.get("/api/auth/me", requireAuth, async (req, res) => {
    try {
      await pool.query("UPDATE cdc_sessions SET last_seen_at = NOW() WHERE session_id = $1", [req.authUser.sessionId]);
      res.json({ success: true, user: req.authUser });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 4. HEARTBEAT
  app.post("/api/auth/heartbeat", requireAuth, async (req, res) => {
    const viewLabel = String(req.body?.viewLabel || "").trim().slice(0, 120);
    try {
      if (viewLabel) {
        await pool.query("UPDATE cdc_sessions SET last_seen_at = NOW(), last_view = $2 WHERE session_id = $1", [
          req.authUser.sessionId,
          viewLabel
        ]);
      } else {
        await pool.query("UPDATE cdc_sessions SET last_seen_at = NOW() WHERE session_id = $1", [req.authUser.sessionId]);
      }
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false });
    }
  });

  // 5. LOGOUT
  app.post("/api/auth/logout", requireAuth, async (req, res) => {
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    const durMin = Math.max(0, Math.round((Date.now() - req.authUser.loggedInAt) / 60000));
    try {
      await pool.query("UPDATE cdc_sessions SET revoked = TRUE, last_seen_at = NOW() WHERE session_id = $1", [
        req.authUser.sessionId
      ]);
      await writeAudit({
        eventType: "LOGOUT",
        status: "OFFLINE",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Đăng xuất hệ thống (Thời gian phiên: ${durMin} phút)`,
        ipAddress: ip,
        device
      });
      res.json({ success: true });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 6. CHANGE OWN PASSWORD
  app.post("/api/auth/change-password", requireAuth, async (req, res) => {
    const newPassword = String(req.body?.newPassword || "");
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    if (!newPassword || newPassword.length < 6) {
      return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 6 ký tự!" });
    }
    if (["tyt123", "ubnd123", "admin123", "syt123"].includes(newPassword)) {
      return res.status(400).json({ success: false, message: "Mật khẩu mới không được trùng với mật khẩu mặc định!" });
    }
    try {
      const newSalt = crypto.randomBytes(16).toString("hex");
      const newHash = sha256Hex(`${newPassword}:${newSalt}`);
      await pool.query(
        "UPDATE cdc_users SET salt = $1, password_hash = $2, must_change_password = FALSE, password_changed_at = NOW() WHERE username = $3",
        [newSalt, newHash, req.authUser.username]
      );
      await writeAudit({
        eventType: "FORCE_PW_CHANGE",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Tài khoản @${req.authUser.username} đã đổi mật khẩu an toàn`,
        ipAddress: ip,
        device
      });
      res.json({ success: true, message: "Đổi mật khẩu thành công! Tài khoản của bạn đã được kích hoạt an toàn." });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 7. USERS MANAGEMENT (ADMIN & SYT)
  app.get("/api/users", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT username, name, role, ward, district, can_view_case_details, must_change_password,
                email, registered_by, registered_phone, registered_at, registration_status, created_at
         FROM cdc_users
         ORDER BY CASE WHEN role = 'ADMIN' THEN 0 WHEN role = 'SYT' THEN 1 WHEN role = 'TYT' THEN 2 ELSE 3 END, username ASC`
      );
      res.json({
        success: true,
        smtpConfigured: isSmtpConfigured(),
        users: rows.map((r) => ({
          username: r.username,
          name: r.name,
          role: r.role,
          ward: r.ward,
          district: r.district,
          canViewCaseDetails: isAdminRole(r.role) ? true : !!r.can_view_case_details,
          mustChangePassword: !!r.must_change_password,
          email: r.email || "",
          registeredBy: r.registered_by || "",
          registeredPhone: r.registered_phone || "",
          registeredAt: r.registered_at || null,
          registrationStatus: r.registration_status || (isAdminRole(r.role) ? "ACTIVE" : "UNCLAIMED"),
          createdAt: r.created_at
        }))
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post("/api/users", requireAuth, requireAdmin, async (req, res) => {
    const trimmedUser = String(req.body?.username || "").trim().toLowerCase();
    const password = String(req.body?.password || "");
    const name = String(req.body?.name || "").trim();
    const ward = String(req.body?.ward || "").trim();
    const district = String(req.body?.district || "").trim();
    const role = ["SYT", "TYT", "UBND"].includes(req.body?.role) ? req.body.role : "TYT";
    const canViewCaseDetails = role === "SYT" ? true : !!req.body?.canViewCaseDetails;
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);

    if (!trimmedUser || trimmedUser.length < 3) {
      return res.status(400).json({ success: false, message: "Tên đăng nhập phải có ít nhất 3 ký tự!" });
    }
    if (!password || password.length < 6) {
      return res.status(400).json({ success: false, message: "Mật khẩu phải có ít nhất 6 ký tự!" });
    }
    if (!name || !ward) {
      return res.status(400).json({ success: false, message: "Vui lòng điền tên đơn vị và chọn địa bàn phụ trách!" });
    }

    try {
      const exists = await pool.query("SELECT 1 FROM cdc_users WHERE LOWER(username) = $1", [trimmedUser]);
      if (exists.rows.length > 0) {
        return res.status(409).json({ success: false, message: `Tên đăng nhập "${trimmedUser}" đã tồn tại trên hệ thống!` });
      }
      const salt = crypto.randomBytes(16).toString("hex");
      const passwordHash = sha256Hex(`${password}:${salt}`);
      await pool.query(
        `INSERT INTO cdc_users (username, password_hash, salt, name, role, ward, district, can_view_case_details, must_change_password)
         VALUES ($1, $2, $3, $4, $5, $6, $7, $8, TRUE)`,
        [trimmedUser, passwordHash, salt, name, role, ward, district, canViewCaseDetails]
      );
      await writeAudit({
        eventType: "USER_CREATED",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Tạo tài khoản @${trimmedUser} (${role} • ${ward})`,
        ipAddress: ip,
        device
      });
      res.json({ success: true, message: `Đã tạo tài khoản cho "${name}" thành công!` });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.patch("/api/users/:username/case-permission", requireAuth, requireAdmin, async (req, res) => {
    const targetUser = String(req.params.username || "").trim().toLowerCase();
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    try {
      const found = await pool.query("SELECT username, role, can_view_case_details FROM cdc_users WHERE LOWER(username) = $1", [targetUser]);
      if (!found.rows[0]) {
        return res.status(404).json({ success: false, message: `Không tìm thấy tài khoản "${targetUser}"!` });
      }
      if (isAdminRole(found.rows[0].role)) {
        return res.status(400).json({ success: false, message: "Tài khoản CDC / Sở Y Tế (SYT) mặc định có toàn quyền xem chi tiết ca bệnh!" });
      }
      const nextVal = !found.rows[0].can_view_case_details;
      await pool.query("UPDATE cdc_users SET can_view_case_details = $1 WHERE username = $2", [nextVal, found.rows[0].username]);
      const stateLabel = nextVal ? "ĐÃ CẤP QUYỀN" : "ĐÃ THU HỒI QUYỀN";
      await writeAudit({
        eventType: "PERM_TOGGLED",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `${stateLabel} xem chi tiết ca bệnh cho @${found.rows[0].username}`,
        ipAddress: ip,
        device
      });
      res.json({
        success: true,
        enabled: nextVal,
        message: `${stateLabel} xem chi tiết ca bệnh cho tài khoản "${found.rows[0].username}"!`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.patch("/api/users/:username/contact", requireAuth, requireAdmin, async (req, res) => {
    const targetUser = String(req.params.username || "").trim().toLowerCase();
    const registeredBy = String(req.body?.registeredBy || "").trim().slice(0, 120);
    const registeredPhone = String(req.body?.registeredPhone || "").trim().slice(0, 30);
    const email = String(req.body?.email || "").trim().toLowerCase().slice(0, 150);
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);

    if (email && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email)) {
      return res.status(400).json({ success: false, message: "Địa chỉ Email không hợp lệ!" });
    }
    try {
      const found = await pool.query("SELECT username, name FROM cdc_users WHERE LOWER(username) = $1", [targetUser]);
      if (!found.rows[0]) {
        return res.status(404).json({ success: false, message: `Không tìm thấy tài khoản "${targetUser}"!` });
      }
      await pool.query(
        `UPDATE cdc_users
         SET registered_by = $1,
             registered_phone = $2,
             email = NULLIF($3, '')
         WHERE username = $4`,
        [registeredBy, registeredPhone, email, found.rows[0].username]
      );
      await writeAudit({
        eventType: "USER_CONTACT_UPDATED",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Cập nhật đầu mối @${found.rows[0].username}: ${registeredBy || "--"} • SĐT: ${registeredPhone || "--"} • Email: ${email || "--"}`,
        ipAddress: ip,
        device
      });
      res.json({
        success: true,
        message: `Đã lưu thông tin đầu mối liên hệ cho tài khoản "${found.rows[0].username}"!`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post("/api/users/:username/reset-password", requireAuth, requireAdmin, async (req, res) => {
    const targetUser = String(req.params.username || "").trim().toLowerCase();
    const newPassword = String(req.body?.newPassword || "");
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    if (!newPassword || newPassword.length < 4) {
      return res.status(400).json({ success: false, message: "Mật khẩu mới phải có ít nhất 4 ký tự!" });
    }
    try {
      const found = await pool.query("SELECT username FROM cdc_users WHERE LOWER(username) = $1", [targetUser]);
      if (!found.rows[0]) {
        return res.status(404).json({ success: false, message: `Không tìm thấy tài khoản "${targetUser}"!` });
      }
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = sha256Hex(`${newPassword}:${salt}`);
      await pool.query(
        "UPDATE cdc_users SET salt = $1, password_hash = $2, must_change_password = TRUE WHERE username = $3",
        [salt, hash, found.rows[0].username]
      );
      await writeAudit({
        eventType: "PW_RESET",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Admin đặt lại mật khẩu cho tài khoản @${found.rows[0].username}`,
        ipAddress: ip,
        device
      });
      res.json({
        success: true,
        message: `Đã đặt lại mật khẩu cho tài khoản "${found.rows[0].username}" thành công (Đơn vị sẽ phải đổi mật khẩu khi đăng nhập)!`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post("/api/users/:username/resend-credentials", requireAuth, requireAdmin, async (req, res) => {
    const targetUser = String(req.params.username || "").trim().toLowerCase();
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    try {
      const found = await pool.query(
        "SELECT username, name, role, ward, email, registered_by FROM cdc_users WHERE LOWER(username) = $1",
        [targetUser]
      );
      const u = found.rows[0];
      if (!u) {
        return res.status(404).json({ success: false, message: `Không tìm thấy tài khoản "${targetUser}"!` });
      }
      const targetEmail = String(req.body?.email || u.email || "").trim().toLowerCase();
      if (mailTransporter && !/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(targetEmail)) {
        return res.status(400).json({ success: false, message: "Vui lòng nhập địa chỉ Email hợp lệ để gửi thông tin tài khoản!" });
      }

      const tempPassword = generateTempPassword();
      const salt = crypto.randomBytes(16).toString("hex");
      const hash = sha256Hex(`${tempPassword}:${salt}`);
      const publicOrigin = req.headers.origin || (req.headers.host ? `${req.protocol}://${req.headers.host}` : "");

      if (mailTransporter) {
        await sendUnitCredentialsEmail({
          to: targetEmail,
          unitName: u.name,
          username: u.username,
          tempPassword,
          role: u.role,
          ward: u.ward,
          fullName: u.registered_by || u.name,
          publicUrl: publicOrigin,
          isResend: true
        });
      }

      await pool.query(
        `UPDATE cdc_users
         SET salt = $1,
             password_hash = $2,
             must_change_password = TRUE,
             email = CASE WHEN $3 <> '' THEN $3 ELSE email END,
             registered_at = COALESCE(registered_at, NOW()),
             registration_status = 'ACTIVE'
         WHERE username = $4`,
        [salt, hash, targetEmail, u.username]
      );

      await writeAudit({
        eventType: "PW_RESET",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: mailTransporter
          ? `Cấp lại mật khẩu tạm & gửi email @${u.username} -> ${maskEmail(targetEmail)}`
          : `Tạo mật khẩu tạm cho @${u.username} (chưa cấu hình SMTP)`,
        ipAddress: ip,
        device
      });

      if (mailTransporter) {
        return res.json({
          success: true,
          emailSent: true,
          smtpConfigured: true,
          maskedEmail: maskEmail(targetEmail),
          message: `Đã cấp mật khẩu tạm mới và gửi email cho "${u.username}" (${maskEmail(targetEmail)})!`
        });
      }

      return res.json({
        success: true,
        emailSent: false,
        smtpConfigured: false,
        username: u.username,
        tempPassword,
        email: targetEmail,
        message: `Máy chủ chưa cấu hình SMTP. Đã tạo mật khẩu tạm "${tempPassword}" cho "${u.username}" để gửi trực tiếp cho đơn vị!`
      });
    } catch (err) {
      return res.status(500).json({ success: false, message: err.message });
    }
  });

  app.delete("/api/users/:username", requireAuth, requireAdmin, async (req, res) => {
    const targetUser = String(req.params.username || "").trim().toLowerCase();
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    if (req.authUser.username.toLowerCase() === targetUser) {
      return res.status(400).json({ success: false, message: "Không thể tự xóa tài khoản quản trị đang đăng nhập!" });
    }
    try {
      const found = await pool.query("SELECT username, role FROM cdc_users WHERE LOWER(username) = $1", [targetUser]);
      if (!found.rows[0]) {
        return res.status(404).json({ success: false, message: "Không tìm thấy tài khoản cần xóa!" });
      }
      if (isAdminRole(found.rows[0].role)) {
        return res.status(400).json({ success: false, message: "Không thể xóa tài khoản Quản trị viên CDC / Sở Y Tế (SYT) gốc!" });
      }
      await pool.query("DELETE FROM cdc_users WHERE username = $1", [found.rows[0].username]);
      await pool.query("UPDATE cdc_sessions SET revoked = TRUE WHERE username = $1", [found.rows[0].username]);
      await writeAudit({
        eventType: "USER_DELETED",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Xóa tài khoản @${found.rows[0].username}`,
        ipAddress: ip,
        device
      });
      res.json({ success: true, message: `Đã xóa tài khoản "${found.rows[0].username}" thành công!` });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.post("/api/users/reset-all-defaults", requireAuth, requireAdmin, async (req, res) => {
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    try {
      const count = await resetAllToDefaultUsers(pool, req.authUser.sessionId);
      await writeAudit({
        eventType: "PW_RESET",
        status: "UPDATED",
        sessionId: req.authUser.sessionId,
        username: req.authUser.username,
        name: req.authUser.name,
        role: req.authUser.role,
        ward: req.authUser.ward,
        details: `Admin đặt lại toàn bộ ${count} tài khoản (admin123 / syt123 / tyt123 / ubnd123) về mặc định`,
        ipAddress: ip,
        device
      });
      res.json({
        success: true,
        count,
        message: `Đã khôi phục toàn bộ ${count} tài khoản (admin123, syt123, tyt123, ubnd123) về mật khẩu & phân quyền mặc định!`
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  // 8. CENTRALIZED AUDIT EVENTS & LOG QUERY
  app.post("/api/audit/event", requireAuth, async (req, res) => {
    const ip = getClientIp(req);
    const device = summarizeDevice(req, req.body?.device);
    const allowed = ["VIEW_ACCESS", "SYNC_DATA", "EXPORT_ACTION"];
    const eventType = allowed.includes(req.body?.eventType) ? req.body.eventType : "VIEW_ACCESS";
    const details = String(req.body?.details || "").trim().slice(0, 300);
    await writeAudit({
      eventType,
      status: "ONLINE",
      sessionId: req.authUser.sessionId,
      username: req.authUser.username,
      name: req.authUser.name,
      role: req.authUser.role,
      ward: req.authUser.ward,
      details,
      ipAddress: ip,
      device
    });
    res.json({ success: true });
  });

  app.get("/api/audit/logs", requireAuth, requireAdmin, async (req, res) => {
    const q = String(req.query?.q || "").trim().toLowerCase();
    const typeFilter = String(req.query?.type || "ALL").trim();
    const limit = Math.max(1, Math.min(500, parseInt(req.query?.limit, 10) || 200));

    try {
      const kpiRes = await pool.query(`
        SELECT
          COUNT(*) FILTER (WHERE event_type = 'LOGIN_SUCCESS') AS ok_count,
          COUNT(*) FILTER (WHERE event_type IN ('LOGIN_FAILED', 'LOCKOUT')) AS fail_count,
          COUNT(*) AS total_count
        FROM cdc_audit_logs
      `);
      const activeSessRes = await pool.query(
        `SELECT COUNT(*) AS active_sessions FROM cdc_sessions WHERE revoked = FALSE AND expires_at > NOW() AND last_seen_at > NOW() - INTERVAL '15 minutes'`
      );

      const conditions = [];
      const params = [];
      if (typeFilter === "LOGIN_FAILED") {
        conditions.push(`event_type IN ('LOGIN_FAILED', 'LOCKOUT')`);
      } else if (typeFilter === "LOGOUT") {
        conditions.push(`event_type IN ('LOGOUT', 'SESSION_EXPIRED')`);
      } else if (typeFilter === "SECURITY_ADMIN") {
        conditions.push(`event_type IN ('USER_REGISTER', 'USER_CONTACT_UPDATED', 'FORCE_PW_CHANGE', 'PW_RESET', 'USER_CREATED', 'USER_DELETED', 'PERM_TOGGLED')`);
      } else if (typeFilter === "LOGIN_SUCCESS" || typeFilter === "VIEW_ACCESS") {
        params.push(typeFilter);
        conditions.push(`event_type = $${params.length}`);
      }

      if (q) {
        params.push(`%${q}%`);
        const p = `$${params.length}`;
        conditions.push(`(LOWER(session_id) LIKE ${p} OR LOWER(username) LIKE ${p} OR LOWER(name) LIKE ${p} OR LOWER(ward) LIKE ${p} OR LOWER(details) LIKE ${p} OR LOWER(ip_address) LIKE ${p})`);
      }

      const whereSql = conditions.length > 0 ? `WHERE ${conditions.join(" AND ")}` : "";
      params.push(limit);
      const { rows } = await pool.query(
        `SELECT id, ts, event_type, status, session_id, username, name, role, ward, details, ip_address, device
         FROM cdc_audit_logs ${whereSql} ORDER BY ts DESC LIMIT $${params.length}`,
        params
      );

      const k = kpiRes.rows[0] || {};
      res.json({
        success: true,
        summary: {
          okCount: parseInt(k.ok_count || 0, 10),
          failCount: parseInt(k.fail_count || 0, 10),
          totalCount: parseInt(k.total_count || 0, 10),
          activeSessions: parseInt(activeSessRes.rows[0]?.active_sessions || 0, 10)
        },
        logs: rows.map((r) => ({
          id: r.id,
          ts: new Date(r.ts).getTime(),
          localTime: formatVnDateTime(r.ts),
          eventType: r.event_type,
          status: r.status,
          sessionId: r.session_id,
          username: r.username,
          name: r.name,
          role: r.role,
          ward: r.ward,
          details: r.details,
          ipAddress: r.ip_address,
          device: r.device
        }))
      });
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  app.get("/api/audit/export.csv", requireAuth, requireAdmin, async (req, res) => {
    try {
      const { rows } = await pool.query(
        `SELECT ts, session_id, username, name, role, ward, event_type, status, details, ip_address, device
         FROM cdc_audit_logs ORDER BY ts DESC LIMIT 2000`
      );
      const esc = (v) => `"${String(v || "").replace(/"/g, '""')}"`;
      const header = ["Thoi gian", "Ma phien (Watermark)", "Tai khoan", "Don vi", "Vai tro", "Dia ban", "Su kien", "Trang thai", "Chi tiet", "IP Truy cap", "Thiet bi"];
      const lines = [header.join(",")];
      rows.forEach((r) => {
        lines.push([
          esc(formatVnDateTime(r.ts)),
          esc(r.session_id),
          esc(r.username),
          esc(r.name),
          esc(r.role),
          esc(r.ward),
          esc(r.event_type),
          esc(r.status),
          esc(r.details),
          esc(r.ip_address),
          esc(r.device)
        ].join(","));
      });
      res.setHeader("Content-Type", "text/csv; charset=utf-8");
      res.setHeader("Content-Disposition", `attachment; filename="CDC_DaNang_Audit_Log_${new Date().toISOString().slice(0, 10)}.csv"`);
      res.send("\uFEFF" + lines.join("\r\n"));
    } catch (err) {
      res.status(500).json({ success: false, message: err.message });
    }
  });

  return app;
}

async function startServer() {
  const dbUrl = process.env.DATABASE_URL;
  if (!dbUrl) {
    console.error("FATAL: DATABASE_URL environment variable is missing!");
    process.exit(1);
  }
  if (!process.env.JWT_SECRET) {
    console.warn("WARNING: JWT_SECRET not set; using ephemeral secret (set JWT_SECRET in Coolify for persistent sessions across restarts).");
  }

  const pool = new Pool({
    connectionString: dbUrl,
    ssl: process.env.PGSSL === "true" ? { rejectUnauthorized: false } : false,
    max: 15,
    idleTimeoutMillis: 30000
  });

  // Thử kết nối tối đa 15 lần khi container vừa khởi động cùng Postgres
  for (let attempt = 1; attempt <= 15; attempt++) {
    try {
      await initDatabase(pool);
      console.log("PostgreSQL 18 schema & 190 users seeded/verified successfully.");
      break;
    } catch (err) {
      console.warn(`PostgreSQL connection attempt ${attempt}/15 failed:`, err.message);
      if (attempt === 15) process.exit(1);
      await new Promise((r) => setTimeout(r, 2000));
    }
  }

  const port = parseInt(process.env.PORT || "3001", 10);
  const app = createApp(pool);
  app.listen(port, "0.0.0.0", () => {
    console.log(`CDC Da Nang Auth & Audit API listening on port ${port}`);
  });
}

if (require.main === module) {
  startServer();
}

module.exports = { createApp, initDatabase, buildPreseededUsers, sha256Hex };
