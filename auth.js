/* =========================================================
   COFFEE HOUSE - TÀI KHOẢN (ĐĂNG KÝ / ĐĂNG NHẬP / ĐĂNG XUẤT)
   ========================================================= */

function getUsers() {
  return JSON.parse(localStorage.getItem("users")) || [];
}

function saveUsers(users) {
  localStorage.setItem("users", JSON.stringify(users));
}

function getCurrentUser() {
  return JSON.parse(localStorage.getItem("currentUser")) || null;
}

function setCurrentUser(user) {
  localStorage.setItem("currentUser", JSON.stringify(user));
}

function logout() {
  localStorage.removeItem("currentUser");
  window.location.href = "index.html";
}

/* ---------- ĐĂNG KÝ ---------- */
function registerUser(event) {
  event.preventDefault();

  const name = document.getElementById("regName").value.trim();
  const email = document.getElementById("regEmail").value.trim().toLowerCase();
  const phone = document.getElementById("regPhone").value.trim();
  const password = document.getElementById("regPassword").value;
  const confirmPassword = document.getElementById("regConfirmPassword").value;
  const errorEl = document.getElementById("authError");

  errorEl.innerText = "";

  if (!name || !email || !phone || !password) {
    errorEl.innerText = "Vui lòng điền đầy đủ thông tin.";
    return;
  }

  if (!/^\S+@\S+\.\S+$/.test(email)) {
    errorEl.innerText = "Email không hợp lệ.";
    return;
  }

  if (password.length < 6) {
    errorEl.innerText = "Mật khẩu phải có ít nhất 6 ký tự.";
    return;
  }

  if (password !== confirmPassword) {
    errorEl.innerText = "Mật khẩu nhập lại không khớp.";
    return;
  }

  const users = getUsers();

  if (users.some((u) => u.email === email)) {
    errorEl.innerText = "Email này đã được đăng ký.";
    return;
  }

  users.push({ name, email, phone, password });
  saveUsers(users);

  // Tự động đăng nhập sau khi đăng ký
  setCurrentUser({ name, email, phone });
  window.location.href = "index.html";
}

/* ---------- ĐĂNG NHẬP ---------- */
function loginUser(event) {
  event.preventDefault();

  const email = document
    .getElementById("loginEmail")
    .value.trim()
    .toLowerCase();
  const password = document.getElementById("loginPassword").value;
  const errorEl = document.getElementById("authError");

  errorEl.innerText = "";

  if (!email || !password) {
    errorEl.innerText = "Vui lòng nhập email và mật khẩu.";
    return;
  }

  const users = getUsers();
  const user = users.find((u) => u.email === email && u.password === password);

  if (!user) {
    errorEl.innerText = "Email hoặc mật khẩu không đúng.";
    return;
  }

  setCurrentUser({ name: user.name, email: user.email, phone: user.phone });
  window.location.href = "index.html";
}

/* ---------- HIỂN THỊ KHU VỰC TÀI KHOẢN TRÊN HEADER ---------- */
function renderAuthArea() {
  const authArea = document.getElementById("authArea");
  if (!authArea) return;

  const user = getCurrentUser();

  if (user) {
    authArea.innerHTML = `
      <div class="account-menu">
        <a href="#" class="login account-btn" onclick="toggleAccountDropdown(event)">
          <i class="fa-solid fa-circle-user"></i> ${user.name}
        </a>
        <div class="account-dropdown" id="accountDropdown">
          <a href="#" onclick="event.preventDefault(); if (typeof openOrderHistory === 'function') openOrderHistory();">
            📦 Đơn hàng của tôi
          </a>
          <a href="#" onclick="event.preventDefault(); logout();">🚪 Đăng xuất</a>
        </div>
      </div>
    `;
  } else {
    authArea.innerHTML = `
      <a href="login.html" class="login">
        <i class="fa-solid fa-user"></i>
        Đăng nhập
      </a>
      <a href="register.html" class="register">Đăng ký</a>
    `;
  }
}

function toggleAccountDropdown(event) {
  event.preventDefault();
  const dropdown = document.getElementById("accountDropdown");
  if (dropdown) dropdown.classList.toggle("show");
}

document.addEventListener("click", (e) => {
  const dropdown = document.getElementById("accountDropdown");
  if (dropdown && !e.target.closest(".account-menu")) {
    dropdown.classList.remove("show");
  }
});

document.addEventListener("DOMContentLoaded", renderAuthArea);
