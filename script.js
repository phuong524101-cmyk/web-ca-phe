/* =========================================================
   COFFEE HOUSE - GIỎ HÀNG / THANH TOÁN / LỊCH SỬ ĐƠN HÀNG
   ========================================================= */

// Giỏ hàng (lưu vào localStorage để giữ khi tải lại trang)
let cart = JSON.parse(localStorage.getItem("cart")) || [];

// Voucher đang được áp dụng (chỉ tồn tại trong phiên thanh toán hiện tại)
let appliedVoucher = null;

// Mã đơn hàng tạm (sinh khi mở thanh toán, dùng cho nội dung CK và đơn hàng)
let pendingOrderCode = null;

// Thông tin tài khoản ngân hàng nhận chuyển khoản
const BANK_INFO = {
  bankId: "MB", // Mã ngân hàng theo chuẩn VietQR (MB Bank)
  accountNo: "0123456789",
  accountName: "COFFEE HOUSE",
};

// Danh sách voucher hợp lệ
const VOUCHERS = {
  COFFEE10: { type: "percent", value: 10, maxDiscount: 20000, minOrder: 0 },
  COFFEE20: {
    type: "percent",
    value: 20,
    maxDiscount: 50000,
    minOrder: 100000,
  },
  COFFEE30: {
    type: "percent",
    value: 30,
    maxDiscount: 70000,
    minOrder: 200000,
  },
  FREESHIP: {
    type: "fixed",
    value: 15000,
    maxDiscount: 15000,
    minOrder: 50000,
  },
  WELCOME15: {
    type: "percent",
    value: 15,
    maxDiscount: 30000,
    minOrder: 0,
  },
  SUMMER50K: {
    type: "fixed",
    value: 50000,
    maxDiscount: 50000,
    minOrder: 300000,
  },
  BIRTHDAY: {
    type: "percent",
    value: 25,
    maxDiscount: 40000,
    minOrder: 150000,
  },
};

function saveCart() {
  localStorage.setItem("cart", JSON.stringify(cart));
}

function calcOrderTotals() {
  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);
  let discount = 0;

  if (appliedVoucher) {
    const v = VOUCHERS[appliedVoucher];
    if (v && subtotal >= v.minOrder) {
      discount = v.type === "percent" ? (subtotal * v.value) / 100 : v.value;
      discount = Math.min(discount, v.maxDiscount);
    } else {
      // Giỏ hàng không còn đủ điều kiện áp dụng voucher này nữa
      appliedVoucher = null;
    }
  }

  const total = Math.max(subtotal - discount, 0);
  return { subtotal, discount, total };
}

/* ---------- TOAST THÔNG BÁO ---------- */
function showToast(message) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = message;
  toast.classList.add("show");
  setTimeout(() => toast.classList.remove("show"), 2000);
}

/* ---------- THÊM VÀO GIỎ ---------- */
function addCart(name, price) {
  let item = cart.find((p) => p.name === name);

  if (item) {
    item.quantity++;
  } else {
    cart.push({ name: name, price: price, quantity: 1 });
  }

  saveCart();
  updateCart();
  openCart();
  showToast(`Đã thêm "${name}" vào giỏ hàng`);
}

/* ---------- CẬP NHẬT GIAO DIỆN GIỎ HÀNG ---------- */
function updateCart() {
  const cartItemsEl = document.getElementById("cartItems");
  const totalPriceEl = document.getElementById("totalPrice");
  const cartCountEl = document.getElementById("cart-count");

  let html = "";
  let total = 0;
  let count = 0;

  if (cart.length === 0) {
    html = `<p class="empty-msg">Giỏ hàng trống. Hãy chọn món yêu thích của bạn!</p>`;
  }

  cart.forEach((item, index) => {
    count += item.quantity;
    total += item.price * item.quantity;

    html += `
      <div class="cart-item">
        <div>
          <h4>${item.name}</h4>
          <p>${item.price.toLocaleString()}đ</p>
        </div>
        <div>
          <button onclick="minus(${index})">-</button>
          ${item.quantity}
          <button onclick="plus(${index})">+</button>
        </div>
      </div>
    `;
  });

  if (cartItemsEl) cartItemsEl.innerHTML = html;
  if (totalPriceEl) totalPriceEl.innerHTML = total.toLocaleString() + "đ";
  if (cartCountEl) cartCountEl.innerHTML = count;
}

/* ---------- TĂNG / GIẢM SẢN PHẨM ---------- */
function plus(index) {
  cart[index].quantity++;
  saveCart();
  updateCart();
}

function minus(index) {
  if (cart[index].quantity > 1) {
    cart[index].quantity--;
  } else {
    cart.splice(index, 1);
  }
  saveCart();
  updateCart();
}

/* ---------- MỞ / ĐÓNG CÁC PANEL ---------- */
function openOverlay() {
  const overlay = document.getElementById("overlay");
  if (overlay) overlay.classList.add("active");
}

function closeOverlay() {
  const overlay = document.getElementById("overlay");
  if (overlay) overlay.classList.remove("active");
}

function openCart() {
  document.getElementById("cartPanel").classList.add("active");
  openOverlay();
}

function closeCart() {
  document.getElementById("cartPanel").classList.remove("active");
  closeOverlay();
}

function openOrderHistory() {
  renderOrderHistory();
  document.getElementById("orderHistoryPanel").classList.add("active");
  openOverlay();
}

function closeOrderHistory() {
  document.getElementById("orderHistoryPanel").classList.remove("active");
  closeOverlay();
}

function closeAllPanels() {
  document.getElementById("cartPanel").classList.remove("active");
  document.getElementById("orderHistoryPanel").classList.remove("active");
  document.getElementById("checkoutModal").classList.remove("active");
  closeOverlay();
}

/* ---------- THANH TOÁN ---------- */
function openCheckout() {
  if (cart.length === 0) {
    showToast("Giỏ hàng của bạn đang trống!");
    return;
  }

  renderCheckoutItems();
  renderVoucherUI();
  updateCheckoutSummary();

  pendingOrderCode = "CH" + Date.now().toString().slice(-8);
  document.querySelector('input[name="payment"][value="Tiền mặt"]').checked =
    true;
  togglePaymentMethod();

  document.getElementById("cartPanel").classList.remove("active");
  document.getElementById("checkoutModal").classList.add("active");
  openOverlay();
}

function renderCheckoutItems() {
  const checkoutItemsEl = document.getElementById("checkoutItems");
  let html = "";

  cart.forEach((item) => {
    html += `
      <div class="checkout-item">
        <span>${item.name} x${item.quantity}</span>
        <span>${(item.price * item.quantity).toLocaleString()}đ</span>
      </div>
    `;
  });

  checkoutItemsEl.innerHTML = html;
}

/* ---------- VOUCHER ---------- */
function updateCheckoutSummary() {
  const { subtotal, discount, total } = calcOrderTotals();

  document.getElementById("checkoutSubtotal").innerHTML =
    subtotal.toLocaleString() + "đ";
  document.getElementById("checkoutTotal").innerHTML =
    total.toLocaleString() + "đ";

  const discountRow = document.getElementById("checkoutDiscountRow");
  if (discount > 0) {
    discountRow.style.display = "flex";
    document.getElementById("checkoutDiscount").innerHTML =
      "-" + discount.toLocaleString() + "đ";
  } else {
    discountRow.style.display = "none";
  }

  updateBankQR();
}

function renderVoucherUI() {
  const inputRow = document.getElementById("voucherInputRow");
  const appliedBox = document.getElementById("voucherAppliedBox");
  const msgEl = document.getElementById("voucherMessage");

  if (appliedVoucher) {
    inputRow.style.display = "none";
    appliedBox.style.display = "flex";
    document.getElementById("voucherAppliedCode").innerText = appliedVoucher;
  } else {
    inputRow.style.display = "flex";
    appliedBox.style.display = "none";
    msgEl.innerText = "";
    msgEl.className = "voucher-msg";
  }
}

function applyVoucher() {
  const input = document.getElementById("voucherInput");
  const msgEl = document.getElementById("voucherMessage");
  const code = input.value.trim().toUpperCase();

  if (!code) {
    msgEl.innerText = "Vui lòng nhập mã voucher.";
    msgEl.className = "voucher-msg error";
    return;
  }

  const voucher = VOUCHERS[code];

  if (!voucher) {
    msgEl.innerText = "Mã voucher không hợp lệ.";
    msgEl.className = "voucher-msg error";
    return;
  }

  const subtotal = cart.reduce((sum, i) => sum + i.price * i.quantity, 0);

  if (subtotal < voucher.minOrder) {
    msgEl.innerText = `Đơn hàng tối thiểu ${voucher.minOrder.toLocaleString()}đ để dùng mã này.`;
    msgEl.className = "voucher-msg error";
    return;
  }

  appliedVoucher = code;
  input.value = "";
  msgEl.innerText = "Áp dụng voucher thành công!";
  msgEl.className = "voucher-msg success";

  renderVoucherUI();
  updateCheckoutSummary();
}

function removeVoucher() {
  appliedVoucher = null;
  renderVoucherUI();
  updateCheckoutSummary();
}

function closeCheckout() {
  document.getElementById("checkoutModal").classList.remove("active");
  closeOverlay();
}

/* ---------- CHUYỂN KHOẢN ---------- */
function togglePaymentMethod() {
  const method = document.querySelector('input[name="payment"]:checked');
  const box = document.getElementById("bankTransferBox");

  if (method && method.value === "Chuyển khoản") {
    box.style.display = "flex";
    updateBankQR();
  } else {
    box.style.display = "none";
  }
}

function updateBankQR() {
  const box = document.getElementById("bankTransferBox");
  if (!box || box.style.display === "none") return;

  const { total } = calcOrderTotals();
  const content = `${pendingOrderCode || "DONHANG"} thanh toan`;

  document.getElementById("bankTransferContent").innerText = content;
  document.getElementById("bankAccountNo").innerText = BANK_INFO.accountNo;

  const qrUrl =
    `https://img.vietqr.io/image/${BANK_INFO.bankId}-${BANK_INFO.accountNo}-compact2.png` +
    `?amount=${total}` +
    `&addInfo=${encodeURIComponent(content)}` +
    `&accountName=${encodeURIComponent(BANK_INFO.accountName)}`;

  document.getElementById("bankQr").src = qrUrl;
}

function copyBankInfo(elementId) {
  const text = document.getElementById(elementId).innerText;
  navigator.clipboard
    .writeText(text)
    .then(() => showToast("Đã sao chép: " + text))
    .catch(() => showToast("Không thể sao chép, vui lòng chọn thủ công."));
}

function submitOrder(event) {
  event.preventDefault();

  const name = document.getElementById("custName").value.trim();
  const phone = document.getElementById("custPhone").value.trim();
  const address = document.getElementById("custAddress").value.trim();
  const paymentEl = document.querySelector('input[name="payment"]:checked');

  if (!name || !phone || !address) {
    showToast("Vui lòng điền đầy đủ thông tin giao hàng.");
    return;
  }

  const { total } = calcOrderTotals();
  const orderCode = pendingOrderCode || "CH" + Date.now().toString().slice(-8);

  // Lưu vào lịch sử đơn hàng
  const orders = JSON.parse(localStorage.getItem("orders")) || [];
  orders.unshift({
    code: orderCode,
    date: new Date().toLocaleString("vi-VN"),
    timestamp: Date.now(),
    name: name,
    phone: phone,
    items: cart.map((i) => ({
      name: i.name,
      quantity: i.quantity,
      price: i.price,
    })),
    voucher: appliedVoucher,
    total: total,
    payment: paymentEl ? paymentEl.value : "Tiền mặt",
    address: address,
    status: "Đang xử lý",
    statusHistory: [{ status: "Đang xử lý", time: Date.now() }],
  });
  localStorage.setItem("orders", JSON.stringify(orders));

  // Xoá giỏ hàng và voucher
  cart = [];
  appliedVoucher = null;
  pendingOrderCode = null;
  saveCart();

  // Chuyển sang trang chờ xử lý đơn hàng
  window.location.href =
    "order-status.html?code=" + encodeURIComponent(orderCode);
}

/* ---------- TRẠNG THÁI ĐƠN HÀNG ---------- */
// Danh sách trạng thái theo đúng thứ tự luồng xử lý đơn hàng
const ORDER_STATUS_FLOW = [
  "Đang xử lý",
  "Đã xác nhận",
  "Đang pha chế",
  "Đang giao",
  "Hoàn thành",
];

function statusToClass(status) {
  const map = {
    "Đang xử lý": "pending",
    "Đã xác nhận": "confirmed",
    "Đang pha chế": "preparing",
    "Đang giao": "delivering",
    "Hoàn thành": "completed",
    "Đã huỷ": "cancelled",
  };
  return map[status] || "pending";
}

/* ---------- LỊCH SỬ ĐƠN HÀNG ---------- */
function renderOrderHistory() {
  const listEl = document.getElementById("orderHistoryList");
  if (!listEl) return;

  const orders = JSON.parse(localStorage.getItem("orders")) || [];

  if (orders.length === 0) {
    listEl.innerHTML = `<p class="empty-msg">Bạn chưa có đơn hàng nào.</p>`;
    return;
  }

  let html = "";
  orders.forEach((order) => {
    const itemsText = order.items
      .map((i) => `${i.name} x${i.quantity}`)
      .join(", ");
    const status = order.status || "Đang xử lý";
    const statusClass = statusToClass(status);

    html += `
      <div class="order-card">
        <div class="order-top">
          <b>${order.code}</b>
          <span class="order-status ${statusClass}">${status}</span>
        </div>
        <p class="order-date">${order.date}</p>
        <p class="order-items">${itemsText}</p>
        <p class="order-total">Tổng: ${order.total.toLocaleString()}đ</p>
        <a class="order-track-link" href="order-status.html?code=${encodeURIComponent(order.code)}">🔎 Theo dõi đơn hàng</a>
      </div>
    `;
  });

  listEl.innerHTML = html;
}

/* ---------- TÌM KIẾM SẢN PHẨM ---------- */
function searchProduct() {
  const keyword = document
    .getElementById("searchInput")
    .value.trim()
    .toLowerCase();

  document.querySelectorAll(".card[data-name]").forEach((card) => {
    const name = card.getAttribute("data-name").toLowerCase();
    card.style.display = name.includes(keyword) ? "" : "none";
  });
}

/* ---------- KHỞI TẠO ---------- */
document.addEventListener("DOMContentLoaded", () => {
  updateCart();

  const params = new URLSearchParams(window.location.search);
  if (params.get("history") === "1") {
    openOrderHistory();
  }
});
