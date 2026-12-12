import { initializeApp } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js";
import { getAuth, onAuthStateChanged, signOut } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-auth.js";
import { getFirestore, doc, getDoc, collection, query, where, getDocs, limit } from "https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js";

const firebaseConfig = {
  apiKey: "AIzaSyDpsMtyCLLzLHQ1tqdvgYczBqqNqTIuBUQ",
  authDomain: "notify-us-we-chat.firebaseapp.com",
  databaseURL: "https://notify-us-we-chat-default-rtdb.firebaseio.com",
  projectId: "notify-us-we-chat",
  storageBucket: "notify-us-we-chat.firebasestorage.app",
  messagingSenderId: "791536387032",
  appId: "1:791536387032:web:5a1aad497b4ebbc4a3e8ad",
  measurementId: "G-0PL9C5GG1W"
};

// Paste the approved Cloudinary logo URL here. Leave empty to show the wordmark text only.
const LOGO_URL = "https://res.cloudinary.com/dp81zzxlh/image/upload/v1796818932/NOTIFYUS_LOGO_pudqti.jpg"; 

const app = initializeApp(firebaseConfig);
const auth = getAuth(app);
const db = getFirestore(app);
const $ = (id) => document.getElementById(id);

/* ---------- helpers ---------- */
const esc = (s) => String(s ?? "").replace(/[&<>"']/g, (c) => ({ "&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;" }[c]));
const toDate = (v) => (v?.toDate ? v.toDate() : v ? new Date(v) : null);
const fmtDate = (v) => { const d = toDate(v); return d && !isNaN(d) ? d.toLocaleDateString(undefined, { day:"numeric", month:"short", year:"numeric" }) : ""; };
const initials = (n) => (n || "?").trim().split(/\s+/).slice(0, 2).map((w) => w[0]).join("").toUpperCase();
const greeting = () => { const h = new Date().getHours(); return h < 12 ? "Good morning" : h < 18 ? "Good afternoon" : "Good evening"; };
const state = (title, body, extra = "", cls = "") => `<div class="state ${cls}"><h3>${esc(title)}</h3><div>${esc(body)}</div>${extra}</div>`;
const loading = () => `<div class="state"><div class="spin" style="margin:auto"></div></div>`;

let toastTimer;
function toast(msg) { const t = $("toast"); t.textContent = msg; t.hidden = false; clearTimeout(toastTimer); toastTimer = setTimeout(() => (t.hidden = true), 3200); }

/* ---------- UI wiring ---------- */
function renderBrand() {
  $("brand").innerHTML = LOGO_URL ? `<img src="${esc(LOGO_URL)}" alt="NotifyUsWeChat Logo">` : `<b>NotifyUsWeChat</b>`;
}

function setNav(open) { 
  $("app").classList.toggle("nav-open", open); 
  $("menuBtn").setAttribute("aria-expanded", open); 
  $("scrim").hidden = !open;
}

function setMenu(open) { 
  $("profileMenu").hidden = !open; 
  $("profileBtn").setAttribute("aria-expanded", open); 
}

function wireUI() {
  $("menuBtn").addEventListener("click", () => setNav(!$("app").classList.contains("nav-open")));
  $("scrim").addEventListener("click", () => setNav(false));
  $("profileBtn").addEventListener("click", (e) => { e.stopPropagation(); setMenu($("profileMenu").hidden); });
  
  document.addEventListener("click", (e) => {
    if (!e.target.closest('.profile-wrap')) setMenu(false);
  });
  
  document.addEventListener("keydown", (e) => { 
    if (e.key === "Escape") { setMenu(false); setNav(false); } 
  });
  
  $("bellBtn").addEventListener("click", () => scrollToId("notifications"));

  document.body.addEventListener("click", (e) => {
    const el = e.target.closest("[data-soon],[data-scroll],[data-action],[data-route]");
    if (!el) return;
    if (el.dataset.soon) toast(`${el.dataset.soon} is coming soon to NotifyUsWeChat.`);
    if (el.dataset.scroll) scrollToId(el.dataset.scroll);
    if (el.dataset.route === "home") window.scrollTo({ top: 0, behavior: "smooth" });
    if (el.dataset.action === "logout") logout();
    setNav(false);
  });
}

function scrollToId(id) { $(id)?.scrollIntoView({ behavior: "smooth", block: "start" }); }

async function logout() {
  try { await signOut(auth); window.location.replace("login.html"); }
  catch (err) { console.error(err); toast("Log out failed. Check your connection and try again."); }
}

/* ---------- data ---------- */
async function loadProfile(user) {
  let p = {};
  try { const snap = await getDoc(doc(db, "users", user.uid)); if (snap.exists()) p = snap.data(); }
  catch (err) { console.error("Profile load failed:", err); toast("Your profile could not be loaded. Showing account details only."); }
  const name = p.fullName || user.displayName || user.email?.split("@")[0] || "there";
  const first = name.split(/\s+/)[0];
  $("greet").textContent = `${greeting()}, ${first}.`;
  $("pName").textContent = name;
  $("pNick").textContent = p.nickname ? `@${p.nickname}` : user.email || "";
  $("avatar").textContent = initials(name);
}

async function loadOrganisations(uid) {
  const box = $("orgs"); box.innerHTML = loading();
  try {
    const ms = await getDocs(query(collection(db, "memberships"), where("userId", "==", uid), limit(30)));
    if (ms.empty) {
      box.innerHTML = `<div class="panel" style="grid-column:1/-1">${state("You haven’t joined an organisation yet",
        "Discover organisations around you, or create one for your team, guild or community.",
        `<div class="row"><button class="btn primary" data-soon="Discover Organisations">Discover organisations</button><button class="btn" data-soon="Create organisation">Create an organisation</button></div>`)}</div>`;
      return [];
    }
    const rows = await Promise.all(ms.docs.map(async (m) => {
      const md = m.data(); const orgId = md.organisationId || md.orgId;
      if (!orgId) return null;
      try { const o = await getDoc(doc(db, "organisations", orgId)); return o.exists() ? { id: orgId, ...o.data(), position: md.position || md.role } : null; }
      catch { return null; }
    }));
    const orgs = rows.filter(Boolean);
    box.innerHTML = orgs.length ? orgs.map(orgCard).join("") : `<div class="panel" style="grid-column:1/-1">${state("Organisation details unavailable", "Your memberships were found, but their organisations could not be loaded.", "", "error")}</div>`;
    return orgs;
  } catch (err) {
    console.error("Memberships load failed:", err);
    box.innerHTML = `<div class="panel" style="grid-column:1/-1">${state("Organisations could not be loaded", "Check your connection and refresh the page.", "", "error")}</div>`;
    return [];
  }
}

function orgCard(o) {
  const logo = o.logoUrl ? `<img class="logo" src="${esc(o.logoUrl)}" alt="">` : `<span class="logo">${esc(initials(o.name))}</span>`;
  return `<article class="panel org"><div class="org-head">${logo}<div><h3>${esc(o.name || "Untitled organisation")}</h3><div class="meta">${esc(o.category || "")}</div></div></div>
  ${o.position ? `<div><span class="tag">${esc(o.position)}</span></div>` : ""}
  <button class="link-btn" data-soon="Organisation pages">Open organisation</button></article>`;
}

async function loadAnnouncements(orgs) {
  const box = $("ann");
  if (!orgs.length) { box.innerHTML = state("No announcements yet", "Notices from organisations you join will appear here."); return; }
  box.innerHTML = loading();
  try {
    const ids = orgs.map((o) => o.id).slice(0, 10);
    const snap = await getDocs(query(collection(db, "announcements"), where("organisationId", "in", ids), limit(20)));
    const byId = Object.fromEntries(orgs.map((o) => [o.id, o]));
    const items = snap.docs.map((d) => ({ id: d.id, ...d.data() }))
      .sort((a, b) => (toDate(b.publishedAt || b.createdAt) || 0) - (toDate(a.publishedAt || a.createdAt) || 0));
    if (!items.length) { box.innerHTML = state("No announcements yet", "Your organisations haven’t published any notices."); return; }
    box.innerHTML = `<ul class="feed">${items.map((a) => {
      const o = byId[a.organisationId] || {}; const imp = a.important || a.priority === "high";
      return `<li class="${imp ? "important-row" : ""}">${o.logoUrl ? `<img class="logo" src="${esc(o.logoUrl)}" alt="">` : `<span class="logo">${esc(initials(o.name))}</span>`}
      <div><div class="meta">${esc(o.name || "")} ${fmtDate(a.publishedAt || a.createdAt) ? "– " + fmtDate(a.publishedAt || a.createdAt) : ""}</div>
      <h3>${esc(a.title || "Untitled notice")}</h3><p>${esc((a.summary || a.body || "").slice(0, 180))}</p>
      ${a.category ? `<span class="tag ${imp ? "important" : ""}">${esc(a.category)}</span> ` : ""}<button class="link-btn" data-soon="Full announcement view">Read more</button></div></li>`;
    }).join("")}</ul>`;
  } catch (err) {
    console.error("Announcements load failed:", err);
    box.innerHTML = state("Announcements could not be loaded", "Refresh the page to try again.", "", "error");
  }
}

async function loadNotifications(uid) {
  const box = $("notif"); box.innerHTML = loading();
  try {
    const snap = await getDocs(query(collection(db, "notifications"), where("userId", "==", uid), limit(10)));
    const items = snap.docs.map((d) => d.data()).sort((a, b) => (toDate(b.createdAt) || 0) - (toDate(a.createdAt) || 0));
    $("bellDot").hidden = !items.some((n) => n.read === false);
    box.innerHTML = items.length
      ? `<ul class="feed">${items.map((n) => `<li><div><h3>${esc(n.title || "Notification")}</h3><p>${esc(n.message || "")}</p><div class="meta">${fmtDate(n.createdAt)}</div></div></li>`).join("")}</ul>`
      : `<div class="state">You’re all caught up.</div>`;
  } catch (err) {
    console.error("Notifications load failed:", err);
    box.innerHTML = `<div class="state error">Notifications could not be loaded.</div>`;
  }
}

/* ---------- boot ---------- */
renderBrand();
wireUI();
$("today").textContent = new Date().toLocaleDateString(undefined, { weekday:"long", day:"numeric", month:"long" });

onAuthStateChanged(auth, async (user) => {
  if (!user) { window.location.replace("login.html"); return; }
  $("app").hidden = false; 
  $("boot").remove();
  
  await loadProfile(user);
  const [orgs] = await Promise.all([loadOrganisations(user.uid), loadNotifications(user.uid)]);
  loadAnnouncements(orgs);
});
