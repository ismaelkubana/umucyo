/* ============================================================
   SITE CONFIG — change the name, phone and email here ONCE.
   Every page reads from this file (header, footer, forms).
   ============================================================ */
const SITE = {
  name: "Umucyo",
  tagline: "Service Hub",
  phone: "+250 782 877 247",          // shown on the site
  whatsapp: "250782877247",           // digits only, with country code
  email: "ismaelkubana@gmail.com",
  city: "Kigali, Rwanda",
};

const SERVICES = [
  {
    id: "car-wash", tag: "Auto Care", icon: "🚗", img: "assets/car-wash.svg",
    title: "Car Wash & Detailing",
    desc: "Keep your car looking its best with a careful exterior wash, interior refresh and finishing touches, for daily drivers, family cars and company vehicles.",
    points: ["Gentle exterior wash and hand dry", "Interior vacuum, dashboard and seat wipe-down", "Wheels, tyres and windows cleaned", "Final polish for a showroom feel"],
  },
  {
    id: "laundry", tag: "Fabric Care", icon: "🧺", img: "assets/laundry.svg",
    title: "Laundry & Dry Cleaning",
    desc: "Fresh, neatly folded clothes without the stress. We sort, wash and finish every garment with care, whether it is a single suit or a family's weekly load.",
    points: ["Sorting, washing, drying and folding", "Gentle care for delicate fabrics and uniforms", "Ironing and tidy packaging", "Pickup and delivery options"],
  },
  {
    id: "house-cleaning", tag: "Home Care", icon: "🏠", img: "assets/house-cleaning.svg",
    title: "House Cleaning",
    desc: "A cleaner, calmer home. Choose regular upkeep, a deep clean, or a one-time refresh before guests arrive or when you move.",
    points: ["Kitchen, bathrooms, bedrooms and living areas", "Dusting, mopping and surface care", "Deep cleaning for move-in, move-out and events", "A trained, respectful and trusted team"],
  },
  {
    id: "restaurant-cleaning", tag: "Business Hygiene", icon: "🍽️", img: "assets/restaurant-cleaning.svg",
    title: "Restaurant Cleaning",
    desc: "A spotless space builds customer trust. We support restaurants and cafés with hygiene-focused cleaning for dining rooms and service areas.",
    points: ["Dining area, tables and floors", "Kitchen surfaces and sanitation support", "High-touch areas wiped and disinfected", "Flexible hours before or after opening"],
  },
  {
    id: "tourism-transport", tag: "Travel Support", icon: "🚐", img: "assets/tourism-transport.svg",
    title: "Tourism & Transport",
    desc: "Comfortable, punctual rides for visitors, business guests and families, from airport pickups to day trips across Rwanda.",
    points: ["Airport, hotel and city transfers", "Day trips, tours and meetings", "Clean vehicles and punctual drivers", "Friendly local tips for guests and groups"],
  },
  {
    id: "hair-salon", tag: "Beauty Care", icon: "💇", img: "assets/hair-salon.svg",
    title: "Hair Salon & Styling",
    desc: "Confident, polished hair for everyday life and special days, in a clean, relaxed space with personal attention.",
    points: ["Wash, blow-dry and styling", "Braiding and protective styles", "Bridal and event looks", "Hygienic, comfortable salon experience"],
  },
];

/* Real photos (free Unsplash License). If one fails to load, the SVG in assets/ is shown instead.
   To use your own photos, replace a URL below with a file path such as "assets/my-car-wash.jpg". */
const unsplash = (id, w = 1000) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=${w}&q=80`;
const PHOTOS = {
  "car-wash": unsplash("1760827797819-4361cd5cd353"),            // Andrew Lvov
  "laundry": unsplash("1635274605638-d44babc08a4f"),              // Dan LeFebvre
  "house-cleaning": unsplash("1758273238415-01ec03d9ef27"),       // Vitaly Gariev
  "restaurant-cleaning": unsplash("1765021097487-6da56c1ce412"),  // Joseph Sung
  "tourism-transport": unsplash("1735423366959-c875a84a5a10"),    // Collins Lesulie
  "hair-salon": unsplash("1763048208932-cbe149724374"),           // Tosan Dudun
};
SERVICES.forEach(s => { s.photo = PHOTOS[s.id]; });

const STEPS = [
  ["Choose a service", "Pick the category that fits your home, vehicle, business, travel or beauty needs."],
  ["Share the details", "Tell us your location, preferred date and time, and any special requests."],
  ["We confirm", "Our team replies quickly to confirm availability and the exact details."],
  ["Enjoy the result", "Our professionals arrive prepared and deliver with care and attention."],
];

(function () {
  const $ = (s, r = document) => r.querySelector(s);

  /* ---------- header & footer ---------- */
  function renderChrome() {
    const page = document.body.dataset.page;
    const links = [["index.html", "Home", "home"], ["services.html", "Services", "services"], ["about.html", "About", "about"], ["contact.html", "Contact", "contact"], ["portal.html", "User Portal", "portal"]];
    const nav = links.map(l => `<a href="${l[0]}" class="${page === l[2] || (l[2] === "portal" && page.endsWith("-portal")) ? "active" : ""}">${l[1]}</a>`).join("");
    const wa = `https://wa.me/${SITE.whatsapp}`;
    document.title = document.title.replace("{{name}}", `${SITE.name} ${SITE.tagline}`);

    const header = $("#site-header");
    if (header) {
      header.className = "site-header";
      header.innerHTML = `
        <div class="topbar"><div class="container"><span>📍 ${SITE.city}</span><span>${SITE.phone} · ${SITE.email}</span></div></div>
        <div class="container nav-wrap">
          <a class="brand" href="index.html"><span class="brand-mark">${SITE.name[0]}</span>
            <span class="brand-text">${SITE.name}<small>${SITE.tagline}</small></span></a>
          <nav class="nav" id="nav">${nav}<a class="nav-book" href="contact.html#booking">Book Now</a></nav>
          <div class="nav-cta">
            <a class="btn btn-ghost" href="${wa}" target="_blank" rel="noopener">WhatsApp</a>
            <a class="btn btn-primary" href="contact.html#booking">Book Now</a>
          </div>
          <button class="menu-btn" id="menuBtn" aria-label="Toggle menu" aria-expanded="false">☰</button>
        </div>`;
      $("#menuBtn").addEventListener("click", e => {
        const open = $("#nav").classList.toggle("open");
        e.currentTarget.setAttribute("aria-expanded", open);
      });
    }

    const footer = $("#site-footer");
    if (footer) {
      footer.className = "footer";
      footer.innerHTML = `
        <div class="container">
          <div class="footer-grid">
            <div>
              <a class="brand" href="index.html"><span class="brand-mark">${SITE.name[0]}</span>
                <span class="brand-text">${SITE.name}<small>${SITE.tagline}</small></span></a>
              <p>Premium lifestyle, cleaning, beauty and travel services for homes, businesses and visitors across Rwanda.</p>
            </div>
            <div><h4>Services</h4><ul>${SERVICES.map(s => `<li><a href="services.html#${s.id}">${s.title}</a></li>`).join("")}</ul></div>
            <div><h4>Company</h4><ul>
              <li><a href="index.html">Home</a></li><li><a href="services.html">Services</a></li>
              <li><a href="about.html">About Us</a></li><li><a href="contact.html">Contact</a></li>
              <li><a href="portal.html">User Portal</a></li>
              <li><a href="contact.html#booking">Book a Service</a></li></ul></div>
            <div><h4>Get in touch</h4><ul>
              <li><a href="tel:${SITE.phone.replace(/\s/g, "")}">${SITE.phone}</a></li>
              <li><a href="mailto:${SITE.email}">${SITE.email}</a></li>
              <li><a href="${wa}" target="_blank" rel="noopener">WhatsApp chat</a></li>
              <li>${SITE.city}</li></ul></div>
          </div>
          <div class="copyright"><span>© ${new Date().getFullYear()} ${SITE.name} ${SITE.tagline}. All rights reserved.</span><span>Photos via <a href="https://unsplash.com" target="_blank" rel="noopener">Unsplash</a></span></div>
        </div>`;
    }
  }

  /* ---------- service cards ---------- */
  function cardHTML(s, i, compact) {
    const book = `contact.html?service=${encodeURIComponent(s.title)}#booking`;
    return `<article class="card reveal" id="${s.id}">
      <div class="card-img"><img src="${s.photo || s.img}" alt="${s.title}" loading="lazy" onerror="this.onerror=null;this.src='${s.img}'"><span class="badge">0${i + 1} · ${s.tag}</span></div>
      <div class="card-body">
        <div class="icon">${s.icon}</div>
        <h3>${s.title}</h3>
        <p>${s.desc}</p>
        ${compact ? "" : `<ul>${s.points.map(p => `<li>${p}</li>`).join("")}</ul>`}
        <a class="link" href="${compact ? "services.html#" + s.id : book}">${compact ? "Learn more" : "Book this service"} →</a>
      </div></article>`;
  }
  function renderServices() {
    document.querySelectorAll("[data-services]").forEach(el => {
      const compact = el.dataset.services === "compact";
      el.innerHTML = SERVICES.map((s, i) => cardHTML(s, i, compact)).join("");
    });
    document.querySelectorAll("[data-steps]").forEach(el => {
      el.innerHTML = STEPS.map((s, i) => `<div class="step reveal"><div class="num">0${i + 1}</div><h3>${s[0]}</h3><p>${s[1]}</p></div>`).join("");
    });
    document.querySelectorAll("[data-site]").forEach(el => { el.textContent = SITE[el.dataset.site]; });
  }

  /* ---------- booking form -> WhatsApp ---------- */
  function bookingForm() {
    const form = $("#bookingForm");
    if (!form) return;
    const sel = $("#service");
    sel.innerHTML = `<option value="">Choose a service…</option>` + SERVICES.map(s => `<option>${s.title}</option>`).join("");
    const wanted = new URLSearchParams(location.search).get("service");
    if (wanted) sel.value = wanted;
    form.addEventListener("submit", e => {
      e.preventDefault();
      const d = Object.fromEntries(new FormData(form));
      const msg = [
        `Hello ${SITE.name}, I would like to book a service.`,
        `Service: ${d.service}`, `Name: ${d.name}`, `Phone: ${d.phone}`,
        `Location: ${d.location}`, `Date: ${d.date || "-"}`, `Time: ${d.time || "-"}`,
        d.notes ? `Notes: ${d.notes}` : "",
      ].filter(Boolean).join("\n");
      window.open(`https://wa.me/${SITE.whatsapp}?text=${encodeURIComponent(msg)}`, "_blank", "noopener");
    });
  }

  /* ---------- reveal on scroll ---------- */
  function reveal() {
    const items = document.querySelectorAll(".reveal");
    if (!("IntersectionObserver" in window)) { items.forEach(i => i.classList.add("in")); return; }
    const io = new IntersectionObserver(es => es.forEach(e => { if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); } }), { threshold: .12 });
    items.forEach(i => io.observe(i));
  }

  document.addEventListener("DOMContentLoaded", () => {
    renderChrome(); renderServices(); bookingForm(); reveal();
    if (location.hash) { const t = document.getElementById(location.hash.slice(1)); if (t) setTimeout(() => t.scrollIntoView(), 50); }
  });
})();
