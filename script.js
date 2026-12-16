let allProjects = [];
let filteredProjects = [];
let currentCategory = "Semua";
let activeLightboxIndex = -1;

const projectsContainer = document.getElementById("projects");
const projectCount = document.getElementById("projectCount");
const navbar = document.getElementById("navbar");


function extractFirstUrl(text = "") {
  const match = String(text).match(/https?:\/\/[^\s<>"')]+/i);
  return match ? match[0] : "";
}

function escapeHTML(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}


function populateHeroShowcase(projects) {
  const valid = (projects || []).filter(p => p && p.image_url);
  if (!valid.length) return;

  const shuffled = [...valid].sort(() => Math.random() - 0.5);
  const frontProj = shuffled[0];
  const backProj = shuffled[1] || shuffled[0];

  const frontCard = document.getElementById("heroCardFront");
  const frontImg = document.getElementById("heroCardFrontImg");
  const frontBadge = document.getElementById("heroCardFrontBadge");
  const frontTitle = document.getElementById("heroCardFrontTitle");

  if (frontCard && frontImg && frontProj) {
    frontImg.src = frontProj.image_url;
    frontImg.alt = frontProj.title || "Karya pilihan";
    frontImg.hidden = false;
    frontCard.classList.add("has-photo");
    if (frontBadge) frontBadge.textContent = (frontProj.category || "PORTFOLIO").toUpperCase();
    if (frontTitle) frontTitle.textContent = frontProj.title || "SELECTED WORK";
    frontCard.onclick = () => {
      const idx = filteredProjects.findIndex(p => p.id === frontProj.id);
      if (idx !== -1) {
        openLightbox(idx);
      } else {
        filteredProjects = [frontProj, ...filteredProjects];
        openLightbox(0);
      }
    };
  }

  const backCard = document.getElementById("heroCardBack");
  const backImg = document.getElementById("heroCardBackImg");
  const backCat = document.getElementById("heroCardBackCat");
  const backTitle = document.getElementById("heroCardBackTitle");

  if (backCard && backImg && backProj) {
    backImg.src = backProj.image_url;
    backImg.alt = backProj.title || "Arsip karya";
    backImg.hidden = false;
    backCard.classList.add("has-photo");
    if (backCat) backCat.textContent = (backProj.category || "ARCHIVE").toUpperCase();
    if (backTitle) backTitle.textContent = backProj.title || "SELECTED";
  }
}

async function loadProjects() {
  if (typeof supabaseClient === "undefined") {
    projectsContainer.innerHTML =
      '<div class="empty-state"><strong>Portfolio belum terhubung.</strong>Periksa konfigurasi Supabase di file supabase.js.</div>';
    return;
  }

  const { data, error } = await supabaseClient
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error("Gagal memuat project:", error);
    projectsContainer.innerHTML =
      '<div class="empty-state"><strong>Project belum dapat dimuat.</strong>Silakan coba lagi beberapa saat.</div>';
    return;
  }

  allProjects = data || [];
  renderProjects();
  populateHeroShowcase(allProjects);
}

function renderProjects() {
  filteredProjects =
    currentCategory === "Semua"
      ? allProjects
      : allProjects.filter(project => project.category === currentCategory);

  projectCount.textContent = String(filteredProjects.length).padStart(2, "0");

  if (!filteredProjects.length) {
    projectsContainer.innerHTML = `
      <div class="empty-state">
        <strong>${allProjects.length ? "Belum ada karya di kategori ini." : "Karya sedang disiapkan."}</strong>
        ${allProjects.length ? "Coba pilih kategori lainnya." : "Project yang diunggah akan tampil di sini."}
      </div>`;
    return;
  }

  projectsContainer.innerHTML = filteredProjects
    .map((project, index) => {
      const title = escapeHTML(project.title || "Untitled project");
      const category = escapeHTML(project.category || "Project");
      const imageUrl = escapeHTML(project.image_url || "");
      const description = project.description ? `<p>${escapeHTML(project.description)}</p>` : "";
      const demoUrl = extractFirstUrl(project.description || "");
      const demoLink = demoUrl ? `<a class="project-demo-link" href="${escapeHTML(demoUrl)}" target="_blank" rel="noopener noreferrer">Kunjungi Web <span aria-hidden="true">↗</span></a>` : "";

      return `
        <article class="project-card" style="animation-delay:${Math.min(index * 60, 320)}ms">
          <div class="project-image-wrap" data-index="${index}" role="button" tabindex="0" aria-label="Lihat detail ${title}">
            <img src="${imageUrl}" alt="${title}" loading="lazy" onerror="this.style.opacity='0.25'">
            <div class="project-image-overlay" aria-hidden="true"></div>
            <button class="project-open" type="button" aria-label="Perbesar gambar ${title}">↗</button>
          </div>
          <div class="project-info">
            <span class="project-category">${category}</span>
            <h3>${title}</h3>
            ${description}
            ${demoLink}
          </div>
        </article>`;
    })
    .join("");

  projectsContainer.querySelectorAll(".project-image-wrap").forEach(wrap => {
    const idx = Number(wrap.dataset.index);
    wrap.addEventListener("click", () => openLightbox(idx));
    wrap.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openLightbox(idx);
      }
    });
  });
}

document.querySelectorAll(".filter button").forEach(button => {
  button.addEventListener("click", () => {
    document.querySelectorAll(".filter button").forEach(item => item.classList.remove("active"));
    button.classList.add("active");
    currentCategory = button.dataset.category;
    renderProjects();
  });
});

/* ===== LIGHTBOX MODAL ===== */
const lightbox = document.getElementById("lightbox");
const lightboxImg = document.getElementById("lightbox-img");
const lightboxCategory = document.getElementById("lightbox-category");
const lightboxTitle = document.getElementById("lightbox-title");
const lightboxDesc = document.getElementById("lightbox-desc");
const lightboxLink = document.getElementById("lightbox-link");
const lightboxPrev = document.querySelector(".lightbox-prev");
const lightboxNext = document.querySelector(".lightbox-next");

function updateLightboxContent() {
  const project = filteredProjects[activeLightboxIndex];
  if (!project) return;

  lightboxImg.src = project.image_url || "";
  lightboxImg.alt = project.title || "Preview project";
  lightboxCategory.textContent = project.category || "Project";
  lightboxTitle.textContent = project.title || "Untitled project";
  lightboxDesc.textContent = project.description || "";
  lightboxDesc.style.display = project.description ? "block" : "none";

  const demoUrl = extractFirstUrl(project.description || "");
  if (lightboxLink) {
    if (demoUrl) {
      lightboxLink.href = demoUrl;
      lightboxLink.hidden = false;
    } else {
      lightboxLink.hidden = true;
      lightboxLink.removeAttribute("href");
    }
  }

  const hasMultiple = filteredProjects.length > 1;
  lightboxPrev.style.display = hasMultiple ? "grid" : "none";
  lightboxNext.style.display = hasMultiple ? "grid" : "none";
}

function openLightbox(index) {
  if (!filteredProjects[index]) return;
  activeLightboxIndex = index;
  updateLightboxContent();
  lightbox.classList.add("open");
  lightbox.setAttribute("aria-hidden", "false");
  document.body.style.overflow = "hidden";
}

function closeLightbox() {
  lightbox.classList.remove("open");
  lightbox.setAttribute("aria-hidden", "true");
  lightboxImg.src = "";
  activeLightboxIndex = -1;
  document.body.style.overflow = "";
}

function stepLightbox(direction) {
  if (!filteredProjects.length) return;
  activeLightboxIndex =
    (activeLightboxIndex + direction + filteredProjects.length) % filteredProjects.length;
  updateLightboxContent();
}

document.querySelector(".lightbox-close").addEventListener("click", closeLightbox);
lightboxPrev.addEventListener("click", () => stepLightbox(-1));
lightboxNext.addEventListener("click", () => stepLightbox(1));

lightbox.addEventListener("click", event => {
  if (event.target === lightbox) closeLightbox();
});

document.addEventListener("keydown", event => {
  if (!lightbox.classList.contains("open")) return;
  if (event.key === "Escape") closeLightbox();
  if (event.key === "ArrowLeft") stepLightbox(-1);
  if (event.key === "ArrowRight") stepLightbox(1);
});

/* ===== NAVIGATION & SCROLL ===== */
const menuToggle = document.querySelector(".menu-toggle");
const navLinks = document.querySelector(".nav-links");

menuToggle.addEventListener("click", () => {
  const expanded = menuToggle.getAttribute("aria-expanded") === "true";
  menuToggle.setAttribute("aria-expanded", String(!expanded));
  navLinks.classList.toggle("open", !expanded);
});

document.querySelectorAll(".nav-links a").forEach(link => {
  link.addEventListener("click", () => {
    navLinks.classList.remove("open");
    menuToggle.setAttribute("aria-expanded", "false");
  });
});

window.addEventListener(
  "scroll",
  () => {
    navbar.classList.toggle("scrolled", window.scrollY > 24);
  },
  { passive: true }
);

const sections = [...document.querySelectorAll("main section[id]")];
if ("IntersectionObserver" in window) {
  const navObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          document.querySelectorAll(".nav-link").forEach(link => {
            link.classList.toggle("active", link.getAttribute("href") === `#${entry.target.id}`);
          });
        }
      });
    },
    { rootMargin: "-35% 0px -55% 0px" }
  );
  sections.forEach(section => navObserver.observe(section));

  const revealObserver = new IntersectionObserver(
    entries => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
          revealObserver.unobserve(entry.target);
        }
      });
    },
    { threshold: 0.12 }
  );
  document.querySelectorAll(".reveal").forEach(el => revealObserver.observe(el));
} else {
  document.querySelectorAll(".reveal").forEach(el => el.classList.add("is-visible"));
}

/* ===== SUBTLE HERO CARD TILT (DESKTOP) ===== */
const heroArt = document.querySelector(".hero-art");
const cardFront = document.querySelector(".card-front");
const cardBack = document.querySelector(".card-back");
const prefersReducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const isFinePointer = window.matchMedia("(pointer: fine)").matches;

if (heroArt && cardFront && cardBack && !prefersReducedMotion && isFinePointer) {
  heroArt.addEventListener("mousemove", event => {
    const rect = heroArt.getBoundingClientRect();
    const x = (event.clientX - rect.left) / rect.width - 0.5;
    const y = (event.clientY - rect.top) / rect.height - 0.5;
    cardFront.style.transform = `translate(${-24 + x * 18}px, ${12 + y * 14}px) rotate(${-6 + x * 4}deg)`;
    cardBack.style.transform = `translate(${48 - x * 14}px, ${-16 - y * 10}px) rotate(${9 - x * 3}deg)`;
  });

  heroArt.addEventListener("mouseleave", () => {
    cardFront.style.transform = "";
    cardBack.style.transform = "";
  });
}

document.getElementById("year").textContent = new Date().getFullYear();
loadProjects();
