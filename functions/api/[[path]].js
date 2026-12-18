const SESSION_COOKIE = "umucyo_session";
const SESSION_SECONDS = 60 * 60 * 24 * 7;
const PASSWORD_ITERATIONS = 600_000;

const json = (body, status = 200, headers = {}) =>
  new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json; charset=utf-8", "cache-control": "no-store", ...headers },
  });

const fail = (status, error) => json({ error }, status);
const nowSeconds = () => Math.floor(Date.now() / 1000);
const newId = () => crypto.randomUUID();
const toHex = (bytes) => Array.from(new Uint8Array(bytes), (byte) => byte.toString(16).padStart(2, "0")).join("");
const fromHex = (value) => new Uint8Array(value.match(/.{2}/g).map((part) => parseInt(part, 16)));

async function digest(value) {
  return toHex(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(value)));
}

function sameSecret(left, right) {
  if (typeof left !== "string" || typeof right !== "string" || left.length !== right.length) return false;
  let mismatch = 0;
  for (let i = 0; i < left.length; i++) mismatch |= left.charCodeAt(i) ^ right.charCodeAt(i);
  return mismatch === 0;
}

function cookieValue(request, name) {
  const cookie = request.headers.get("cookie") || "";
  const part = cookie.split(";").map((value) => value.trim()).find((value) => value.startsWith(`${name}=`));
  return part ? part.slice(name.length + 1) : "";
}

function sessionCookie(request, value, maxAge) {
  const secure = new URL(request.url).protocol === "https:" ? "; Secure" : "";
  return `${SESSION_COOKIE}=${encodeURIComponent(value)}; Path=/; HttpOnly; SameSite=Lax; Max-Age=${maxAge}${secure}`;
}

function validEmail(value) {
  return typeof value === "string" && value.length <= 254 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
}

function cleanText(value, maxLength) {
  return typeof value === "string" ? value.trim().slice(0, maxLength) : "";
}

async function readBody(request) {
  if (!request.headers.get("content-type")?.toLowerCase().includes("application/json")) {
    throw new HttpError(415, "Send data as JSON.");
  }
  const length = Number(request.headers.get("content-length") || 0);
  if (length > 16_384) throw new HttpError(413, "Request is too large.");
  const raw = await request.text();
  if (raw.length > 16_384) throw new HttpError(413, "Request is too large.");
  let body;
  try {
    body = JSON.parse(raw);
  } catch {
    throw new HttpError(400, "Invalid JSON.");
  }
  if (!body || typeof body !== "object" || Array.isArray(body)) throw new HttpError(400, "Invalid request body.");
  return body;
}

class HttpError extends Error {
  constructor(status, message) {
    super(message);
    this.status = status;
  }
}

async function hashPassword(password, saltHex) {
  const salt = saltHex ? fromHex(saltHex) : crypto.getRandomValues(new Uint8Array(16));
  const key = await crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveBits"]);
  const bits = await crypto.subtle.deriveBits(
    { name: "PBKDF2", hash: "SHA-256", salt, iterations: PASSWORD_ITERATIONS },
    key,
    256,
  );
  return { salt: toHex(salt), hash: toHex(bits) };
}

async function createUser(db, { name, email, password, role = "customer" }) {
  const { salt, hash } = await hashPassword(password);
  const id = newId();
  await db.prepare(
    "INSERT INTO users (id, name, email, password_salt, password_hash, role, status, created_at) VALUES (?, ?, ?, ?, ?, ?, 'active', ?)",
  ).bind(id, name, email, salt, hash, role, nowSeconds()).run();
  return { id, name, email, role, status: "active" };
}

async function createSession(db, userId) {
  await db.prepare("DELETE FROM sessions WHERE expires_at <= ?").bind(nowSeconds()).run();
  const token = toHex(crypto.getRandomValues(new Uint8Array(32)));
  const tokenHash = await digest(token);
  const expiresAt = nowSeconds() + SESSION_SECONDS;
  await db.prepare("INSERT INTO sessions (token_hash, user_id, expires_at) VALUES (?, ?, ?)")
    .bind(tokenHash, userId, expiresAt).run();
  return { token, expiresAt };
}

async function currentUser(request, db) {
  const token = cookieValue(request, SESSION_COOKIE);
  if (!/^[a-f0-9]{64}$/.test(token)) return null;
  const tokenHash = await digest(token);
  const row = await db.prepare(
    "SELECT u.id, u.name, u.email, u.role, u.status FROM sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ? AND s.expires_at > ?",
  ).bind(tokenHash, nowSeconds()).first();
  if (!row || row.status !== "active") return null;
  return row;
}

async function requireRole(request, db, roles) {
  const user = await currentUser(request, db);
  if (!user) throw new HttpError(401, "Please sign in to continue.");
  if (!roles.includes(user.role)) throw new HttpError(403, "You do not have permission to do that.");
  return user;
}

function requireSameOrigin(request) {
  const origin = request.headers.get("origin");
  if (!origin || origin !== new URL(request.url).origin) throw new HttpError(403, "Request origin was not accepted.");
}

async function limitLoginAttempts(request, db) {
  const ip = request.headers.get("cf-connecting-ip") || "local";
  const key = await digest(ip);
  const cutoff = nowSeconds() - 15 * 60;
  await db.prepare("DELETE FROM login_attempts WHERE attempted_at < ?").bind(cutoff).run();
  const count = await db.prepare("SELECT COUNT(*) AS count FROM login_attempts WHERE ip_hash = ? AND attempted_at >= ?")
    .bind(key, cutoff).first();
  if (count.count >= 10) throw new HttpError(429, "Too many sign-in attempts. Try again in 15 minutes.");
  await db.prepare("INSERT INTO login_attempts (ip_hash, attempted_at) VALUES (?, ?)").bind(key, nowSeconds()).run();
}

async function getBookings(db, user) {
  let query = `
    SELECT b.id, b.customer_id, b.seller_id, b.offer_id, b.location, b.preferred_date, b.notes,
      b.status, b.created_at, o.title AS service_title, c.name AS customer_name, s.name AS seller_name
    FROM bookings b
    JOIN service_offers o ON o.id = b.offer_id
    JOIN users c ON c.id = b.customer_id
    LEFT JOIN users s ON s.id = b.seller_id`;
  if (user.role === "customer") query += " WHERE b.customer_id = ?";
  else if (user.role === "seller") query += " WHERE b.seller_id = ?";
  query += " ORDER BY b.created_at DESC LIMIT 200";
  const result = user.role === "super_admin"
    ? await db.prepare(query).all()
    : await db.prepare(query).bind(user.id).all();
  return result.results;
}

function publicService(row) {
  return {
    id: row.id,
    title: row.title,
    category: row.category,
    description: row.description,
    price_label: row.price_label,
    location: row.location,
    seller_name: row.seller_name || "Umucyo",
    status: row.status,
    created_at: row.created_at,
  };
}

async function getServices(db, { admin = false, sellerId = null } = {}) {
  let query = `
    SELECT o.id, o.seller_id, o.title, o.category, o.description, o.price_label, o.location, o.status, o.created_at,
      u.name AS seller_name
    FROM service_offers o LEFT JOIN users u ON u.id = o.seller_id`;
  const params = [];
  if (sellerId) {
    query += " WHERE o.seller_id = ?";
    params.push(sellerId);
  } else if (!admin) {
    query += " WHERE o.status = 'active'";
  }
  query += " ORDER BY o.created_at DESC";
  const result = await db.prepare(query).bind(...params).all();
  return result.results;
}

export async function handleApi(request, env) {
  const { pathname } = new URL(request.url);
  const db = env.DB;
  const method = request.method.toUpperCase();

  if (method === "GET" && pathname === "/api/setup") {
    const admin = await db.prepare("SELECT 1 FROM users WHERE role = 'super_admin' LIMIT 1").first();
    return json({ bootstrapAvailable: Boolean(env.BOOTSTRAP_ADMIN_KEY) && !admin });
  }

  if (method === "POST") requireSameOrigin(request);

  if (method === "POST" && pathname === "/api/auth/register") {
    const body = await readBody(request);
    const name = cleanText(body.name, 100);
    const email = cleanText(body.email, 254).toLowerCase();
    if (name.length < 2 || !validEmail(email)) throw new HttpError(400, "Enter a valid name and email address.");
    if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 200) {
      throw new HttpError(400, "Use a password between 12 and 200 characters.");
    }
    try {
      const user = await createUser(db, { name, email, password: body.password });
      const session = await createSession(db, user.id);
      return json({ user }, 201, { "set-cookie": sessionCookie(request, session.token, SESSION_SECONDS) });
    } catch (error) {
      if (error?.cause?.message?.includes("UNIQUE") || error?.message?.includes("UNIQUE")) {
        throw new HttpError(409, "An account with that email already exists.");
      }
      throw error;
    }
  }

  if (method === "POST" && pathname === "/api/auth/login") {
    await limitLoginAttempts(request, db);
    const body = await readBody(request);
    const email = cleanText(body.email, 254).toLowerCase();
    const password = typeof body.password === "string" ? body.password : "";
    if (!validEmail(email) || password.length > 200) throw new HttpError(401, "Email or password is incorrect.");
    const account = await db.prepare("SELECT * FROM users WHERE email = ?").bind(email).first();
    const candidate = await hashPassword(password, account?.password_salt || "00000000000000000000000000000000");
    if (!account || !sameSecret(candidate.hash, account.password_hash) || account.status !== "active") {
      throw new HttpError(401, "Email or password is incorrect.");
    }
    const session = await createSession(db, account.id);
    return json(
      { user: { id: account.id, name: account.name, email: account.email, role: account.role, status: account.status } },
      200,
      { "set-cookie": sessionCookie(request, session.token, SESSION_SECONDS) },
    );
  }

  if (method === "POST" && pathname === "/api/auth/bootstrap-admin") {
    if (!env.BOOTSTRAP_ADMIN_KEY || !sameSecret(request.headers.get("x-bootstrap-key") || "", env.BOOTSTRAP_ADMIN_KEY)) {
      throw new HttpError(403, "Administrator setup is unavailable.");
    }
    const existing = await db.prepare("SELECT 1 FROM users WHERE role = 'super_admin' LIMIT 1").first();
    if (existing) throw new HttpError(409, "An administrator is already set up.");
    const body = await readBody(request);
    const name = cleanText(body.name, 100);
    const email = cleanText(body.email, 254).toLowerCase();
    if (name.length < 2 || !validEmail(email)) throw new HttpError(400, "Enter a valid name and email address.");
    if (typeof body.password !== "string" || body.password.length < 12 || body.password.length > 200) {
      throw new HttpError(400, "Use a password between 12 and 200 characters.");
    }
    const user = await createUser(db, { name, email, password: body.password, role: "super_admin" });
    const session = await createSession(db, user.id);
    return json({ user }, 201, { "set-cookie": sessionCookie(request, session.token, SESSION_SECONDS) });
  }

  if (method === "POST" && pathname === "/api/auth/logout") {
    const token = cookieValue(request, SESSION_COOKIE);
    if (token) await db.prepare("DELETE FROM sessions WHERE token_hash = ?").bind(await digest(token)).run();
    return json({ ok: true }, 200, { "set-cookie": sessionCookie(request, "", 0) });
  }

  if (method === "GET" && pathname === "/api/me") {
    const user = await currentUser(request, db);
    if (!user) return fail(401, "Please sign in to continue.");
    return json({ user });
  }

  if (method === "GET" && pathname === "/api/services") {
    return json({ services: (await getServices(db)).map(publicService) });
  }

  if (method === "POST" && pathname === "/api/bookings") {
    const user = await requireRole(request, db, ["customer"]);
    const body = await readBody(request);
    const offerId = cleanText(body.offer_id, 36);
    const location = cleanText(body.location, 300);
    const preferredDate = cleanText(body.preferred_date, 10);
    const notes = cleanText(body.notes, 2000);
    if (!offerId || location.length < 3) throw new HttpError(400, "Choose a service and enter your location.");
    if (preferredDate && !/^\d{4}-\d{2}-\d{2}$/.test(preferredDate)) throw new HttpError(400, "Enter a valid preferred date.");
    const offer = await db.prepare("SELECT id, seller_id FROM service_offers WHERE id = ? AND status = 'active'")
      .bind(offerId).first();
    if (!offer) throw new HttpError(404, "That service is no longer available.");
    const id = newId();
    await db.prepare(
      "INSERT INTO bookings (id, customer_id, offer_id, seller_id, location, preferred_date, notes, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'requested', ?, ?)",
    ).bind(id, user.id, offer.id, offer.seller_id, location, preferredDate || null, notes, nowSeconds(), nowSeconds()).run();
    return json({ id, status: "requested" }, 201);
  }

  if (method === "GET" && pathname === "/api/bookings") {
    const user = await requireRole(request, db, ["customer", "seller", "super_admin"]);
    return json({ bookings: await getBookings(db, user) });
  }

  if (method === "POST" && pathname === "/api/seller/services") {
    const user = await requireRole(request, db, ["seller"]);
    const body = await readBody(request);
    const title = cleanText(body.title, 120);
    const category = cleanText(body.category, 80);
    const description = cleanText(body.description, 2000);
    const priceLabel = cleanText(body.price_label, 100) || "Request a quote";
    const location = cleanText(body.location, 200);
    if (title.length < 3 || !category || description.length < 10 || !location) {
      throw new HttpError(400, "Add a title, category, detailed description, and service location.");
    }
    const id = newId();
    const timestamp = nowSeconds();
    await db.prepare(
      "INSERT INTO service_offers (id, seller_id, title, category, description, price_label, location, status, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, 'active', ?, ?)",
    ).bind(id, user.id, title, category, description, priceLabel, location, timestamp, timestamp).run();
    return json({ id, status: "active" }, 201);
  }

  if (method === "GET" && pathname === "/api/seller/services") {
    const user = await requireRole(request, db, ["seller"]);
    return json({ services: (await getServices(db, { admin: true, sellerId: user.id })).map(publicService) });
  }

  if (method === "POST" && pathname === "/api/seller/services/status") {
    const user = await requireRole(request, db, ["seller"]);
    const body = await readBody(request);
    const id = cleanText(body.id, 36);
    const status = cleanText(body.status, 20);
    if (!["active", "suspended"].includes(status)) throw new HttpError(400, "Choose a valid service status.");
    const result = await db.prepare("UPDATE service_offers SET status = ?, updated_at = ? WHERE id = ? AND seller_id = ?")
      .bind(status, nowSeconds(), id, user.id).run();
    if (!result.meta.changes) throw new HttpError(404, "Service not found.");
    return json({ ok: true });
  }

  const bookingStatusMatch = pathname.match(/^\/api\/bookings\/([a-f0-9-]+)\/status$/i);
  if (method === "POST" && bookingStatusMatch) {
    const user = await requireRole(request, db, ["customer", "seller", "super_admin"]);
    const body = await readBody(request);
    const status = cleanText(body.status, 20);
    const booking = await db.prepare("SELECT id, customer_id, seller_id, status FROM bookings WHERE id = ?")
      .bind(bookingStatusMatch[1]).first();
    if (!booking) throw new HttpError(404, "Booking not found.");
    const allowed = user.role === "super_admin"
      ? ["requested", "accepted", "declined", "in_progress", "completed", "cancelled"]
      : user.role === "seller" && booking.seller_id === user.id
        ? ["accepted", "declined", "in_progress", "completed"]
        : user.role === "customer" && booking.customer_id === user.id && booking.status === "requested"
          ? ["cancelled"]
          : [];
    if (!allowed.includes(status)) throw new HttpError(403, "You cannot set that booking status.");
    await db.prepare("UPDATE bookings SET status = ?, updated_at = ? WHERE id = ?")
      .bind(status, nowSeconds(), booking.id).run();
    return json({ ok: true });
  }

  if (method === "GET" && pathname === "/api/admin/users") {
    await requireRole(request, db, ["super_admin"]);
    const users = await db.prepare("SELECT id, name, email, role, status, created_at FROM users ORDER BY created_at DESC LIMIT 500").all();
    return json({ users: users.results });
  }

  if (method === "POST" && pathname === "/api/admin/users/update") {
    const admin = await requireRole(request, db, ["super_admin"]);
    const body = await readBody(request);
    const id = cleanText(body.id, 36);
    const role = cleanText(body.role, 20);
    const status = cleanText(body.status, 20);
    if (!["customer", "seller", "super_admin"].includes(role) || !["active", "suspended"].includes(status)) {
      throw new HttpError(400, "Choose a valid role and account status.");
    }
    if (id === admin.id && (role !== "super_admin" || status !== "active")) {
      throw new HttpError(400, "You cannot remove your own administrator access.");
    }
    const result = await db.prepare("UPDATE users SET role = ?, status = ? WHERE id = ?")
      .bind(role, status, id).run();
    if (!result.meta.changes) throw new HttpError(404, "Account not found.");
    if (status === "suspended") await db.prepare("DELETE FROM sessions WHERE user_id = ?").bind(id).run();
    return json({ ok: true });
  }

  if (method === "GET" && pathname === "/api/admin/services") {
    await requireRole(request, db, ["super_admin"]);
    const services = await getServices(db, { admin: true });
    return json({ services: services.map(publicService) });
  }

  if (method === "POST" && pathname === "/api/admin/services/status") {
    await requireRole(request, db, ["super_admin"]);
    const body = await readBody(request);
    const id = cleanText(body.id, 36);
    const status = cleanText(body.status, 20);
    if (!["active", "suspended"].includes(status)) throw new HttpError(400, "Choose a valid service status.");
    const result = await db.prepare("UPDATE service_offers SET status = ?, updated_at = ? WHERE id = ?")
      .bind(status, nowSeconds(), id).run();
    if (!result.meta.changes) throw new HttpError(404, "Service not found.");
    return json({ ok: true });
  }

  return fail(404, "API route not found.");
}

export async function onRequest(context) {
  try {
    return await handleApi(context.request, context.env);
  } catch (error) {
    if (error instanceof HttpError) return fail(error.status, error.message);
    if (error?.cause?.message?.includes("UNIQUE") || error?.message?.includes("UNIQUE")) {
      return fail(409, "An account with that email already exists.");
    }
    console.error("API request failed", error);
    return fail(500, "Something went wrong. Please try again.");
  }
}
