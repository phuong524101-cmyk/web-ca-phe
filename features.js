/* ==========================================================
   FEATURES.JS
   Bổ sung 3 tính năng: Chi tiết sản phẩm, Đánh giá sản phẩm,
   Đặt bàn. File này hoạt động độc lập, không sửa script.js/auth.js.
   ========================================================== */

/* ---------- Mô tả sản phẩm (mặc định) ---------- */
const PRODUCT_DESCRIPTIONS = {
  Espresso:
    "Cà phê nguyên chất rang xay đậm đà, chiết xuất áp suất cao giữ trọn hương vị đắng nhẹ và caffeine mạnh mẽ.",
  Americano:
    "Espresso pha loãng cùng nước nóng, vị thanh nhẹ, phù hợp cho người thích cà phê ít đậm.",
  Cappuccino:
    "Sự kết hợp hoàn hảo giữa espresso, sữa nóng và lớp bọt sữa mịn màng béo ngậy.",
  Latte:
    "Espresso hoà quyện cùng sữa tươi nóng, vị béo nhẹ nhàng, dễ uống cho mọi lứa tuổi.",
  "Bạc xỉu":
    "Phiên bản cà phê sữa đặc trưng Việt Nam, ít cà phê nhiều sữa, ngọt béo dịu nhẹ.",
  Mocha:
    "Espresso pha cùng socola và sữa nóng, vị ngọt đắng hoà quyện hấp dẫn.",
  "Trà đào cam sả":
    "Trà trái cây tươi mát với đào, cam và sả, giải khát tuyệt vời cho ngày nóng.",
  "Trà vải": "Trà thơm hương vải ngọt thanh, uống lạnh cực kỳ sảng khoái.",
  "Trà sen vàng":
    "Trà ô long ướp sen, vị thanh tao đặc trưng của trà sen truyền thống.",
  "Chocolate đá xay":
    "Đá xay socola đậm đà, phủ kem tươi, món giải nhiệt được yêu thích.",
  "Matcha đá xay":
    "Đá xay trà xanh Nhật Bản, vị đắng nhẹ thanh mát, phủ kem béo ngậy.",
};

const DEFAULT_DESC =
  "Sản phẩm chất lượng cao, được pha chế theo công thức chuẩn của Coffee House.";

/* ---------- Trạng thái hiện tại của modal chi tiết ---------- */
let currentDetail = { name: "", price: 0, qty: 1 };
let currentStarValue = 5;

/* ---------- Tiện ích ---------- */
function escapeHtml(str) {
  const div = document.createElement("div");
  div.textContent = str;
  return div.innerHTML;
}

function formatVND(num) {
  return num.toLocaleString("vi-VN") + "đ";
}

function showFeatureToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(window._featureToastTimer);
  window._featureToastTimer = setTimeout(() => {
    toast.classList.remove("show");
  }, 2500);
}

/* ==========================================================
   ĐÁNH GIÁ SẢN PHẨM (lưu trong localStorage theo tên sản phẩm)
   ========================================================== */
function seedDefaultReviews() {
  return [
    {
      name: "Minh Anh",
      rating: 5,
      comment: "Ngon, đúng vị, pha chuẩn, sẽ ủng hộ tiếp!",
      date: "2026-06-10",
    },
    {
      name: "Hoàng Long",
      rating: 4,
      comment: "Vị ổn, giá hợp lý, giao hàng nhanh.",
      date: "2026-06-02",
    },
  ];
}

function getReviews(name) {
  const store = JSON.parse(localStorage.getItem("ch_reviews") || "{}");
  if (!store[name]) {
    store[name] = seedDefaultReviews();
    localStorage.setItem("ch_reviews", JSON.stringify(store));
  }
  return store[name];
}

function saveReview(name, review) {
  const store = JSON.parse(localStorage.getItem("ch_reviews") || "{}");
  if (!store[name]) store[name] = seedDefaultReviews();
  store[name].unshift(review);
  localStorage.setItem("ch_reviews", JSON.stringify(store));
}

function renderReviews(name) {
  const reviews = getReviews(name);
  const list = document.getElementById("reviewsList");
  const avg = reviews.length
    ? reviews.reduce((s, r) => s + r.rating, 0) / reviews.length
    : 0;
  const rounded = Math.round(avg);

  document.getElementById("detailStars").textContent =
    "★".repeat(rounded) + "☆".repeat(5 - rounded);
  document.getElementById("detailRatingText").textContent =
    avg.toFixed(1) + "/5 (" + reviews.length + " đánh giá)";

  if (!reviews.length) {
    list.innerHTML =
      '<p class="empty-msg">Chưa có đánh giá nào cho sản phẩm này.</p>';
    return;
  }

  list.innerHTML = reviews
    .map(
      (r) => `
    <div class="review-item">
      <div class="review-top">
        <span class="review-name">${escapeHtml(r.name)}</span>
        <span class="review-date">${escapeHtml(r.date)}</span>
      </div>
      <div class="stars">${"★".repeat(r.rating)}${"☆".repeat(5 - r.rating)}</div>
      <div class="review-comment">${escapeHtml(r.comment)}</div>
    </div>`,
    )
    .join("");
}

function updateStarInputUI() {
  document.querySelectorAll("#starInput .star-input").forEach((el) => {
    el.classList.toggle(
      "active",
      parseInt(el.dataset.val, 10) <= currentStarValue,
    );
  });
}

function submitReview(e) {
  e.preventDefault();
  const nameInput = document.getElementById("reviewName");
  const commentInput = document.getElementById("reviewComment");
  const name = nameInput.value.trim();
  const comment = commentInput.value.trim();
  if (!name || !comment) return;

  const today = new Date().toISOString().slice(0, 10);
  saveReview(currentDetail.name, {
    name,
    rating: currentStarValue,
    comment,
    date: today,
  });

  document.getElementById("reviewForm").reset();
  currentStarValue = 5;
  updateStarInputUI();
  renderReviews(currentDetail.name);
  showFeatureToast("Cảm ơn bạn đã đánh giá sản phẩm!");
}

/* ==========================================================
   CHI TIẾT SẢN PHẨM
   ========================================================== */
function openProductDetail(name, price, img) {
  currentDetail = { name, price, qty: 1 };

  document.getElementById("detailName").textContent = name;
  document.getElementById("detailImg").src = img;
  document.getElementById("detailImg").alt = name;
  document.getElementById("detailPrice").textContent = formatVND(price);
  document.getElementById("detailDesc").textContent =
    PRODUCT_DESCRIPTIONS[name] || DEFAULT_DESC;
  document.getElementById("detailQty").textContent = "1";

  renderReviews(name);

  document.getElementById("productDetailModal").classList.add("active");
  document.getElementById("detailOverlay").classList.add("active");
}

function closeProductDetail() {
  document.getElementById("productDetailModal").classList.remove("active");
  document.getElementById("detailOverlay").classList.remove("active");
}

function changeDetailQty(delta) {
  currentDetail.qty = Math.max(1, currentDetail.qty + delta);
  document.getElementById("detailQty").textContent = currentDetail.qty;
}

function addDetailToCart() {
  if (typeof addCart === "function") {
    for (let i = 0; i < currentDetail.qty; i++) {
      addCart(currentDetail.name, currentDetail.price);
    }
  }
  showFeatureToast(
    "Đã thêm " +
      currentDetail.qty +
      " " +
      currentDetail.name +
      " vào giỏ hàng!",
  );
  closeProductDetail();
}

/* ==========================================================
   ĐẶT BÀN
   ========================================================== */
function openReservation() {
  // luôn mở lại ở mặt form, ẩn vé xác nhận cũ (nếu có)
  document.getElementById("rsvFormView").style.display = "block";
  document.getElementById("rsvTicketView").style.display = "none";

  document.getElementById("reservationModal").classList.add("active");
  document.getElementById("rsvOverlay").classList.add("active");

  const dateInput = document.getElementById("rsvDate");
  if (dateInput) dateInput.min = new Date().toISOString().slice(0, 10);
}

function closeReservation() {
  document.getElementById("reservationModal").classList.remove("active");
  document.getElementById("rsvOverlay").classList.remove("active");
}

function selectGuestPill(pill) {
  document
    .querySelectorAll("#rsvGuestPicker .rsv-guest-pill")
    .forEach((p) => p.classList.remove("active"));
  pill.classList.add("active");
  document.getElementById("rsvGuests").value = pill.dataset.val;
}

function submitReservation(e) {
  e.preventDefault();

  const name = document.getElementById("rsvName").value.trim();
  const phone = document.getElementById("rsvPhone").value.trim();
  const date = document.getElementById("rsvDate").value;
  const time = document.getElementById("rsvTime").value;
  const guests = document.getElementById("rsvGuests").value;
  const note = document.getElementById("rsvNote").value.trim();

  const code = "RS" + Date.now().toString().slice(-6);
  const reservations = JSON.parse(
    localStorage.getItem("ch_reservations") || "[]",
  );
  reservations.unshift({ code, name, phone, date, time, guests, note });
  localStorage.setItem("ch_reservations", JSON.stringify(reservations));

  // Định dạng ngày kiểu vi-VN (dd/mm/yyyy)
  let displayDate = date;
  if (date) {
    const [y, m, d] = date.split("-");
    displayDate = `${d}/${m}/${y}`;
  }

  document.getElementById("tkName").textContent = name;
  document.getElementById("tkPhone").textContent = phone;
  document.getElementById("tkDateTime").textContent =
    displayDate + " · " + time;
  document.getElementById("tkGuests").textContent =
    guests === "6+" ? "6+ người" : guests + " người";
  document.getElementById("tkCode").textContent = code;

  document.getElementById("reservationForm").reset();
  // đặt lại pill số khách mặc định về 2
  document
    .querySelectorAll("#rsvGuestPicker .rsv-guest-pill")
    .forEach((p) => p.classList.toggle("active", p.dataset.val === "2"));
  document.getElementById("rsvGuests").value = "2";

  document.getElementById("rsvFormView").style.display = "none";
  document.getElementById("rsvTicketView").style.display = "block";
}

/* ==========================================================
   LỊCH SỬ ĐẶT BÀN
   ========================================================== */
function openReservationHistory() {
  renderReservationHistory();
  document.getElementById("reservationHistoryPanel").classList.add("active");
  document.getElementById("rsvHistOverlay").classList.add("active");
}

function closeReservationHistory() {
  document.getElementById("reservationHistoryPanel").classList.remove("active");
  document.getElementById("rsvHistOverlay").classList.remove("active");
}

function formatReservationDate(dateStr) {
  if (!dateStr) return "";
  const [y, m, d] = dateStr.split("-");
  return `${d}/${m}/${y}`;
}

function renderReservationHistory() {
  const list = document.getElementById("reservationHistoryList");
  const reservations = JSON.parse(
    localStorage.getItem("ch_reservations") || "[]",
  );

  if (!reservations.length) {
    list.innerHTML = '<p class="empty-msg">Bạn chưa đặt bàn nào.</p>';
    return;
  }

  const now = new Date();

  list.innerHTML = reservations
    .map((r) => {
      const dt = new Date(`${r.date}T${r.time || "00:00"}`);
      const isPast = !isNaN(dt.getTime()) && dt < now;
      const guestsLabel =
        r.guests === "6+" ? "6+ người" : (r.guests || "?") + " người";

      return `
      <div class="order-card">
        <div class="order-top">
          <b>#${escapeHtml(r.code)}</b>
          <span class="order-status ${isPast ? "confirmed" : ""}">${
            isPast ? "Đã qua" : "Sắp tới"
          }</span>
        </div>
        <div class="order-date">📅 ${formatReservationDate(r.date)} · 🕒 ${escapeHtml(
          r.time || "",
        )}</div>
        <div class="order-items">👤 ${escapeHtml(r.name)} &nbsp;·&nbsp; 📞 ${escapeHtml(
          r.phone,
        )}</div>
        <div class="order-items">🪑 ${guestsLabel}${
          r.note ? " &nbsp;·&nbsp; 📝 " + escapeHtml(r.note) : ""
        }</div>
      </div>`;
    })
    .join("");
}

/* ==========================================================
   KHỞI TẠO
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  // Gắn sự kiện mở "Chi tiết sản phẩm" cho mọi thẻ sản phẩm có data-name
  document.querySelectorAll(".card[data-name]").forEach((card) => {
    const name = card.dataset.name;
    const priceEl = card.querySelector("p");
    const price = priceEl
      ? parseInt(priceEl.textContent.replace(/[^\d]/g, ""), 10) || 0
      : 0;
    const imgEl = card.querySelector("img");
    const img = imgEl ? imgEl.src : "";
    const nameEl = card.querySelector("h3");

    [imgEl, nameEl].forEach((el) => {
      if (el) {
        el.style.cursor = "pointer";
        el.addEventListener("click", () => openProductDetail(name, price, img));
      }
    });
  });

  // Gắn sự kiện chọn số sao đánh giá
  document.querySelectorAll("#starInput .star-input").forEach((el) => {
    el.addEventListener("click", () => {
      currentStarValue = parseInt(el.dataset.val, 10);
      updateStarInputUI();
    });
  });
  updateStarInputUI();

  // Gắn sự kiện chọn số lượng khách (pill) cho đặt bàn
  document
    .querySelectorAll("#rsvGuestPicker .rsv-guest-pill")
    .forEach((pill) => {
      pill.addEventListener("click", () => selectGuestPill(pill));
    });
});
