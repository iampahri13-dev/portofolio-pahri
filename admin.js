function safeText(value = "") {
  return String(value).replace(/[&<>"']/g, char => ({
    "&": "&amp;",
    "<": "&lt;",
    ">": "&gt;",
    '"': "&quot;",
    "'": "&#39;"
  }[char]));
}

function showToast(message, type = "info") {
  const container = document.getElementById("toastContainer");
  if (!container) return;
  const toast = document.createElement("div");
  toast.className = `toast ${type}`;
  toast.textContent = message;
  container.appendChild(toast);
  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transform = "translateY(8px)";
    toast.style.transition = "opacity 0.2s ease, transform 0.2s ease";
    setTimeout(() => toast.remove(), 220);
  }, 3400);
}

function setButtonLoading(button, isLoading, loadingText, defaultHTML) {
  if (!button) return;
  button.disabled = isLoading;
  if (isLoading) {
    button.textContent = loadingText;
  } else {
    button.innerHTML = defaultHTML;
  }
}

/* ===== AUTH SESSION ===== */
const authStatus = document.getElementById("authStatus");
const logoutBtn = document.getElementById("logoutBtn");
const loginPanel = document.getElementById("loginPanel");

function updateAuthUI(session) {
  if (session?.user) {
    authStatus.textContent = session.user.email || "Login aktif";
    authStatus.classList.add("online");
    logoutBtn.hidden = false;
    if (loginPanel) loginPanel.style.opacity = "0.72";
  } else {
    authStatus.textContent = "Belum login";
    authStatus.classList.remove("online");
    logoutBtn.hidden = true;
    if (loginPanel) loginPanel.style.opacity = "1";
  }
}

async function initAuth() {
  if (typeof supabaseClient === "undefined") return;
  const { data } = await supabaseClient.auth.getSession();
  updateAuthUI(data?.session);
  supabaseClient.auth.onAuthStateChange((_event, session) => {
    updateAuthUI(session);
  });
}

logoutBtn?.addEventListener("click", async () => {
  await supabaseClient.auth.signOut();
  showToast("Berhasil keluar dari sesi admin.", "info");
});

async function login() {
  const email = document.getElementById("email").value.trim();
  const password = document.getElementById("password").value;
  const loginBtn = document.getElementById("loginBtn");

  if (!email || !password) {
    showToast("Isi email dan password terlebih dahulu.", "error");
    return;
  }

  setButtonLoading(loginBtn, true, "Memproses...", 'Login <span aria-hidden="true">↗</span>');
  const { error } = await supabaseClient.auth.signInWithPassword({ email, password });
  setButtonLoading(loginBtn, false, "", 'Login <span aria-hidden="true">↗</span>');

  if (error) {
    showToast("Login gagal: " + error.message, "error");
    return;
  }

  showToast("Login berhasil! Selamat datang kembali.", "success");
  loadAdminProjects();
}

/* ===== DROPZONE PREVIEW ===== */
const fileInput = document.getElementById("file");
const dropzone = document.getElementById("dropzone");
const dropzoneEmpty = document.getElementById("dropzoneEmpty");
const dropzonePreview = document.getElementById("dropzonePreview");
const previewImg = document.getElementById("previewImg");
const previewName = document.getElementById("previewName");
const previewSize = document.getElementById("previewSize");

function updateFilePreview(file) {
  if (!file) {
    dropzoneEmpty.hidden = false;
    dropzonePreview.hidden = true;
    previewImg.src = "";
    return;
  }
  const sizeMB = (file.size / (1024 * 1024)).toFixed(2);
  previewName.textContent = file.name;
  previewSize.textContent = `${sizeMB} MB · ${file.type || "image"}`;
  const reader = new FileReader();
  reader.onload = event => {
    previewImg.src = event.target.result;
    dropzoneEmpty.hidden = true;
    dropzonePreview.hidden = false;
  };
  reader.readAsDataURL(file);
}

fileInput?.addEventListener("change", () => {
  updateFilePreview(fileInput.files[0]);
});

dropzone?.addEventListener("dragover", event => {
  event.preventDefault();
  dropzone.classList.add("dragover");
});

dropzone?.addEventListener("dragleave", () => {
  dropzone.classList.remove("dragover");
});

dropzone?.addEventListener("drop", event => {
  event.preventDefault();
  dropzone.classList.remove("dragover");
  const droppedFile = event.dataTransfer?.files?.[0];
  if (droppedFile && fileInput) {
    const dt = new DataTransfer();
    dt.items.add(droppedFile);
    fileInput.files = dt.files;
    updateFilePreview(droppedFile);
  }
});

/* ===== UPLOAD & DELETE ===== */
async function uploadProject() {
  const title = document.getElementById("title").value.trim();
  const description = document.getElementById("desc").value.trim();
  const category = document.getElementById("category").value;
  const file = fileInput.files[0];
  const uploadBtn = document.getElementById("uploadBtn");

  if (!title) return showToast("Isi judul project terlebih dahulu.", "error");
  if (!file) return showToast("Pilih gambar terlebih dahulu.", "error");
  if (!file.type.startsWith("image/")) return showToast("File harus berupa gambar.", "error");
  if (file.size > 8 * 1024 * 1024) return showToast("Ukuran gambar maksimal 8 MB.", "error");

  setButtonLoading(uploadBtn, true, "Mengunggah...", 'Upload project <span aria-hidden="true">↑</span>');

  const filename = `${Date.now()}-${file.name.replace(/[^a-zA-Z0-9._-]/g, "-")}`;
  const { error: uploadError } = await supabaseClient.storage.from("portofolio").upload(filename, file);
  if (uploadError) {
    setButtonLoading(uploadBtn, false, "", 'Upload project <span aria-hidden="true">↑</span>');
    return showToast(uploadError.message, "error");
  }

  const imageUrl = supabaseClient.storage.from("portofolio").getPublicUrl(filename).data.publicUrl;
  const { error } = await supabaseClient.from("projects").insert({
    title,
    description,
    category,
    image_url: imageUrl
  });

  setButtonLoading(uploadBtn, false, "", 'Upload project <span aria-hidden="true">↑</span>');
  if (error) return showToast(error.message, "error");

  showToast("Project berhasil diupload!", "success");
  document.getElementById("title").value = "";
  document.getElementById("desc").value = "";
  fileInput.value = "";
  updateFilePreview(null);
  loadAdminProjects();
}

async function deleteProject(id) {
  if (!confirm("Yakin ingin menghapus project ini?")) return;
  const { error } = await supabaseClient.from("projects").delete().eq("id", id);
  if (error) return showToast(error.message, "error");
  showToast("Project berhasil dihapus.", "success");
  loadAdminProjects();
}

async function loadAdminProjects() {
  const box = document.getElementById("adminProjects");
  const countLabel = document.getElementById("adminProjectCount");
  const { data, error } = await supabaseClient
    .from("projects")
    .select("*")
    .order("created_at", { ascending: false });

  if (error) {
    console.error(error);
    box.innerHTML =
      '<p class="admin-note">Project tidak dapat dimuat. Pastikan sudah login dan konfigurasi Supabase benar.</p>';
    return;
  }

  if (countLabel) {
    countLabel.textContent = `${data?.length || 0} PROJECT`;
  }

  if (!data?.length) {
    box.innerHTML = '<p class="admin-note">Belum ada project yang diunggah.</p>';
    return;
  }

  box.innerHTML = data
    .map(
      project => `
        <article class="card">
          <img src="${safeText(project.image_url || "")}" alt="${safeText(project.title || "Project")}" loading="lazy">
          <h3>${safeText(project.title || "Untitled project")}</h3>
          <p>${safeText(project.description || "Tanpa deskripsi.")}</p>
          <small>${safeText(project.category || "Tanpa kategori")}</small>
          <button type="button" onclick="deleteProject('${safeText(project.id)}')">Hapus project</button>
        </article>`
    )
    .join("");
}

initAuth();
loadAdminProjects();
