/* =========================================================
   COFFEE HOUSE - TRANG QUẢN TRỊ
   Quản lý trạng thái đơn hàng (dạng Kanban theo "sắc độ rang")
   + Thống kê doanh thu chi tiết.
   File hoạt động độc lập, chỉ đọc/ghi chung localStorage
   key "orders" mà script.js đã dùng để lưu đơn hàng.
   ========================================================= */

/* Mật khẩu quản trị demo (phía client, chỉ để giới hạn truy cập
   thông thường - không phải cơ chế bảo mật thực sự). */
const ADMIN_PASSWORD = "admin123";

const ORDER_STATUS_FLOW = [
  "Đang xử lý",
  "Đã xác nhận",
  "Đang pha chế",
  "Đang giao",
  "Hoàn thành",
];
const ALL_STATUSES = [...ORDER_STATUS_FLOW, "Đã huỷ"];

/* Mỗi trạng thái ứng với một "sắc độ rang" — biến CSS, icon,
   nhãn ngắn dùng xuyên suốt Kanban + modal chi tiết. */
const STATUS_META = {
  "Đang xử lý": {
    css: "roast-0",
    icon: "fa-seedling",
    roast: "Hạt xanh",
    cls: "pending",
  },
  "Đã xác nhận": {
    css: "roast-1",
    icon: "fa-check",
    roast: "Rang nhạt",
    cls: "confirmed",
  },
  "Đang pha chế": {
    css: "roast-2",
    icon: "fa-mug-hot",
    roast: "Rang vừa",
    cls: "preparing",
  },
  "Đang giao": {
    css: "roast-3",
    icon: "fa-motorcycle",
    roast: "Rang đậm",
    cls: "delivering",
  },
  "Hoàn thành": {
    css: "roast-4",
    icon: "fa-flag-checkered",
    roast: "Espresso",
    cls: "completed",
  },
  "Đã huỷ": {
    css: "cancel",
    icon: "fa-ban",
    roast: "Đã huỷ",
    cls: "cancelled",
  },
};

let currentModalCode = null;

/* ---------- TIỆN ÍCH ---------- */
function formatVND(n) {
  return (n || 0).toLocaleString("vi-VN") + "đ";
}

function getOrders() {
  return JSON.parse(localStorage.getItem("orders") || "[]");
}

function saveOrders(orders) {
  localStorage.setItem("orders", JSON.stringify(orders));
}

function getOrderTime(order) {
  if (order.timestamp) return new Date(order.timestamp);
  const d = new Date(order.date);
  return isNaN(d.getTime()) ? new Date() : d;
}

function statusToClass(status) {
  return (STATUS_META[status] || STATUS_META["Đang xử lý"]).cls;
}

function timeAgo(date) {
  const diffMs = Date.now() - date.getTime();
  const min = Math.floor(diffMs / 60000);
  if (min < 1) return "vừa xong";
  if (min < 60) return `${min} phút trước`;
  const hr = Math.floor(min / 60);
  if (hr < 24) return `${hr} giờ trước`;
  const day = Math.floor(hr / 24);
  return `${day} ngày trước`;
}

function showAdminToast(msg) {
  const toast = document.getElementById("toast");
  if (!toast) return;
  toast.textContent = msg;
  toast.classList.add("show");
  clearTimeout(window._adminToastTimer);
  window._adminToastTimer = setTimeout(
    () => toast.classList.remove("show"),
    2200,
  );
}

function dateInputValue(d) {
  return d.toISOString().slice(0, 10);
}

function escapeHtml(str) {
  return String(str ?? "").replace(
    /[&<>"']/g,
    (c) =>
      ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[
        c
      ],
  );
}

/* ==========================================================
   ĐĂNG NHẬP QUẢN TRỊ (demo, phía client)
   ========================================================== */
function isAdminLoggedIn() {
  return sessionStorage.getItem("ch_admin_session") === "1";
}

function adminLogin(event) {
  event.preventDefault();
  const input = document.getElementById("adminPassword");
  const errorEl = document.getElementById("adminLoginError");
  if (input.value === ADMIN_PASSWORD) {
    sessionStorage.setItem("ch_admin_session", "1");
    showAdminApp();
  } else {
    errorEl.textContent = "Sai mật khẩu. Vui lòng thử lại.";
    input.value = "";
    input.focus();
  }
}

function adminLogout() {
  sessionStorage.removeItem("ch_admin_session");
  document.getElementById("adminShell").style.display = "none";
  document.getElementById("adminLoginWrap").style.display = "flex";
  document.getElementById("adminPassword").value = "";
  stopLiveClock();
}

function showAdminApp() {
  document.getElementById("adminLoginWrap").style.display = "none";
  document.getElementById("adminShell").style.display = "flex";
  renderOrdersPanel();
  renderRevenuePanel();
  startLiveClock();
  openRequestedTab();
}

/* Cho phép liên kết trực tiếp tới một tab cụ thể, ví dụ từ trang
   chủ: adm.html?tab=revenue hoặc adm.html?tab=orders */
function openRequestedTab() {
  const params = new URLSearchParams(window.location.search);
  const tab = params.get("tab");
  if (tab === "revenue" || tab === "orders") {
    switchAdminPanel(tab);
  }
}

/* ==========================================================
   ĐỒNG HỒ TRỰC TIẾP
   ========================================================== */
function startLiveClock() {
  updateLiveClock();
  stopLiveClock();
  window._clockTimer = setInterval(updateLiveClock, 1000);
}
function stopLiveClock() {
  clearInterval(window._clockTimer);
}
function updateLiveClock() {
  const el = document.getElementById("liveClock");
  if (!el) return;
  const now = new Date();
  el.textContent = now.toLocaleTimeString("vi-VN", { hour12: false });
}

/* ==========================================================
   ĐIỀU HƯỚNG TAB
   ========================================================== */
function switchAdminPanel(name) {
  document
    .querySelectorAll(".admin-panel")
    .forEach((p) => p.classList.remove("active"));
  document
    .querySelectorAll(".admin-nav a")
    .forEach((a) => a.classList.remove("active"));
  document.getElementById("panel-" + name).classList.add("active");
  document.getElementById("nav-" + name).classList.add("active");
  if (name === "orders") renderOrdersPanel();
  if (name === "revenue") renderRevenuePanel();
}

/* ==========================================================
   TAB: QUẢN LÝ TRẠNG THÁI ĐƠN HÀNG (KANBAN)
   ========================================================== */
function renderOrdersPanel() {
  const orders = getOrders();

  document.getElementById("orderStatusFilter").innerHTML =
    `<option value="">Tất cả trạng thái</option>` +
    ALL_STATUSES.map((s) => `<option value="${s}">${s}</option>`).join("");

  const pendingCount = orders.filter(
    (o) => (o.status || "Đang xử lý") === "Đang xử lý",
  ).length;
  const badge = document.getElementById("navOrdersBadge");
  if (badge) {
    badge.textContent = pendingCount;
    badge.style.display = pendingCount > 0 ? "inline-flex" : "none";
  }

  applyOrderFilters();
}

function applyOrderFilters() {
  const statusFilter = document.getElementById("orderStatusFilter").value;
  const keyword = document
    .getElementById("orderSearchInput")
    .value.trim()
    .toLowerCase();

  let orders = getOrders();

  if (keyword) {
    orders = orders.filter((o) =>
      [o.code, o.name, o.phone]
        .filter(Boolean)
        .some((f) => f.toLowerCase().includes(keyword)),
    );
  }

  orders.sort((a, b) => getOrderTime(b) - getOrderTime(a));

  renderKanban(orders, statusFilter);

  const badge = document.getElementById("navOrdersBadge");
  if (badge) {
    const pendingCount = getOrders().filter(
      (o) => (o.status || "Đang xử lý") === "Đang xử lý",
    ).length;
    badge.textContent = pendingCount;
    badge.style.display = pendingCount > 0 ? "inline-flex" : "none";
  }
}

function renderKanban(orders, statusFilter) {
  const kanbanEl = document.getElementById("ordersKanban");
  const emptyEl = document.getElementById("ordersEmpty");

  if (!orders.length) {
    kanbanEl.innerHTML = "";
    kanbanEl.classList.remove("single-col");
    emptyEl.style.display = "block";
    return;
  }
  emptyEl.style.display = "none";

  const columns = statusFilter ? [statusFilter] : ALL_STATUSES;
  kanbanEl.classList.toggle("single-col", columns.length === 1);

  kanbanEl.innerHTML = columns
    .map((status) => {
      const meta = STATUS_META[status];
      const colOrders = orders.filter(
        (o) => (o.status || "Đang xử lý") === status,
      );
      const nextIndex = ORDER_STATUS_FLOW.indexOf(status) + 1;
      const nextStatus =
        nextIndex > 0 && nextIndex < ORDER_STATUS_FLOW.length
          ? ORDER_STATUS_FLOW[nextIndex]
          : null;

      const cardsHtml = colOrders.length
        ? colOrders.map((o) => renderOrderCard(o, meta, nextStatus)).join("")
        : `<div class="kb-empty">Không có đơn ở trạng thái này.</div>`;

      return `
        <div class="kb-col">
          <div class="kb-col-head">
            <span class="rd" style="background:var(--${meta.css})"></span>
            <span class="name">${status}</span>
            <span class="count">${colOrders.length}</span>
          </div>
          <div class="kb-col-body">${cardsHtml}</div>
        </div>`;
    })
    .join("");
}

function renderOrderCard(o, meta, nextStatus) {
  const itemsText = (o.items || [])
    .map((i) => `${escapeHtml(i.name)} x${i.quantity}`)
    .join(", ");
  const statusClass = statusToClass(o.status || "Đang xử lý");

  return `
    <div class="order-card st-${statusClass}" style="border-left-color:var(--${meta.css})" onclick="openOrderDetail('${o.code}')">
      <div class="oc-top">
        <span class="oc-code">#${escapeHtml(o.code)}</span>
        <span class="oc-time">${timeAgo(getOrderTime(o))}</span>
      </div>
      <div class="oc-name">${escapeHtml(o.name || "—")}</div>
      <div class="oc-items">${itemsText || "—"}</div>
      <div class="oc-bottom">
        <span class="oc-total">${formatVND(o.total)}</span>
        ${
          nextStatus
            ? `<button class="oc-advance" onclick="event.stopPropagation(); advanceOrderStatus('${o.code}', '${nextStatus}')">
                 <i class="fa-solid fa-arrow-right"></i> ${nextStatus}
               </button>`
            : ""
        }
      </div>
    </div>`;
}

function advanceOrderStatus(code, nextStatus) {
  updateOrderStatus(code, nextStatus);
}

function cancelOrder(code) {
  if (!confirm(`Huỷ đơn hàng #${code}? Hành động này không thể hoàn tác.`))
    return;
  updateOrderStatus(code, "Đã huỷ");
}

function updateOrderStatus(code, newStatus) {
  const orders = getOrders();
  const order = orders.find((o) => o.code === code);
  if (!order) return;

  order.status = newStatus;
  order.statusHistory = order.statusHistory || [];
  order.statusHistory.push({ status: newStatus, time: Date.now() });

  saveOrders(orders);
  showAdminToast(`Đã cập nhật đơn ${code} → "${newStatus}"`);
  applyOrderFilters();
  renderRevenuePanel();
  if (currentModalCode === code) openOrderDetail(code);
}

/* ==========================================================
   MODAL CHI TIẾT ĐƠN HÀNG
   ========================================================== */
function openOrderDetail(code) {
  const order = getOrders().find((o) => o.code === code);
  if (!order) return;
  currentModalCode = code;

  const status = order.status || "Đang xử lý";
  const meta = STATUS_META[status];
  const overlay = document.getElementById("orderModalOverlay");
  const body = document.getElementById("orderModalBody");

  const itemsHtml =
    (order.items || [])
      .map(
        (i) => `
      <div class="om-item-row">
        <span>${escapeHtml(i.name)} <span style="color:var(--ink-soft)">x${i.quantity}</span></span>
        ${i.price ? `<b>${formatVND(i.price * i.quantity)}</b>` : ""}
      </div>`,
      )
      .join("") ||
    `<p style="font-size:12.5px;color:var(--ink-soft)">Không có món.</p>`;

  const history =
    (order.statusHistory || [])
      .slice()
      .reverse()
      .map(
        (h) => `
      <div class="om-tl-row">
        <span class="tl-dot"></span>
        <div>
          <div><b>${escapeHtml(h.status)}</b></div>
          <div class="tl-time">${new Date(h.time).toLocaleString("vi-VN")}</div>
        </div>
      </div>`,
      )
      .join("") ||
    `<p style="font-size:12.5px;color:var(--ink-soft)">Chưa có lịch sử cập nhật.</p>`;

  const roastTrack =
    status === "Đã huỷ"
      ? `<div class="om-badge" style="background:rgba(168,68,47,0.12);color:var(--cancel)"><i class="fa-solid fa-ban"></i> Đơn hàng đã huỷ</div>`
      : `<div class="om-badge" style="background:rgba(191,109,52,0.12);color:var(--accent)"><i class="fa-solid ${meta.icon}"></i> ${status} · ${meta.roast}</div>
         <div class="om-roast-track">
           ${ORDER_STATUS_FLOW.map((s, i) => {
             const stepIdx = ORDER_STATUS_FLOW.indexOf(status);
             const done = i <= stepIdx;
             const m = STATUS_META[s];
             return `
               <div class="om-roast-step ${done ? "done" : ""}">
                 <span class="rline"></span>
                 <div class="rdot" style="background:${done ? `var(--${m.css})` : ""}">
                   ${done ? '<i class="fa-solid fa-check"></i>' : ""}
                 </div>
                 <div class="rlabel">${s}</div>
               </div>`;
           }).join("")}
         </div>`;

  body.innerHTML = `
    <div class="om-head">
      <div>
        <div class="om-code">#${escapeHtml(order.code)}</div>
      </div>
      <button class="om-close" onclick="closeOrderDetail()"><i class="fa-solid fa-xmark"></i></button>
    </div>
    ${roastTrack}

    <div class="om-section">
      <h4>Khách hàng</h4>
      <div class="om-row"><span>Tên</span><b>${escapeHtml(order.name || "—")}</b></div>
      <div class="om-row"><span>SĐT</span><b>${escapeHtml(order.phone || "—")}</b></div>
      <div class="om-row"><span>Địa chỉ</span><b>${escapeHtml(order.address || "—")}</b></div>
      <div class="om-row"><span>Thời gian đặt</span><b>${escapeHtml(order.date || "—")}</b></div>
      <div class="om-row"><span>Thanh toán</span><b>${escapeHtml(order.payment || "—")}</b></div>
    </div>

    <div class="om-section">
      <h4>Món đã đặt</h4>
      ${itemsHtml}
      <div class="om-total-row"><span>Tổng cộng</span><b>${formatVND(order.total)}</b></div>
    </div>

    <div class="om-section">
      <h4>Lịch sử cập nhật</h4>
      <div class="om-timeline">${history}</div>
    </div>

    <div class="om-actions">
      <select id="modalStatusSelect" onchange="updateOrderStatus('${order.code}', this.value)">
        ${ALL_STATUSES.map(
          (s) =>
            `<option value="${s}" ${s === status ? "selected" : ""}>${s}</option>`,
        ).join("")}
      </select>
      ${
        status !== "Đã huỷ"
          ? `<button class="om-cancel-btn" onclick="cancelOrder('${order.code}')">Huỷ đơn</button>`
          : ""
      }
    </div>
  `;

  overlay.classList.add("show");
}

function closeOrderDetail() {
  document.getElementById("orderModalOverlay").classList.remove("show");
  currentModalCode = null;
}

/* ==========================================================
   TAB: QUẢN LÝ DOANH THU
   ========================================================== */
function initRevenueFilters() {
  const toEl = document.getElementById("revenueTo");
  const fromEl = document.getElementById("revenueFrom");
  if (!toEl.value) {
    const today = new Date();
    const from = new Date();
    from.setDate(today.getDate() - 6);
    toEl.value = dateInputValue(today);
    fromEl.value = dateInputValue(from);
  }
}

function applyRevenuePreset(preset) {
  const today = new Date();
  const fromEl = document.getElementById("revenueFrom");
  const toEl = document.getElementById("revenueTo");
  let from = new Date(today);

  if (preset === "today") {
    from = new Date(today);
  } else if (preset === "7") {
    from.setDate(today.getDate() - 6);
  } else if (preset === "30") {
    from.setDate(today.getDate() - 29);
  } else if (preset === "month") {
    from = new Date(today.getFullYear(), today.getMonth(), 1);
  }

  fromEl.value = dateInputValue(from);
  toEl.value = dateInputValue(today);

  document
    .querySelectorAll(".preset-btn")
    .forEach((b) => b.classList.toggle("active", b.dataset.preset === preset));

  computeAndRenderRevenue();
}

function renderRevenuePanel() {
  initRevenueFilters();
  computeAndRenderRevenue();
}

function trendHtml(current, previous) {
  if (!previous) {
    return `<span class="stat-trend flat"><i class="fa-solid fa-minus"></i> Chưa có kỳ trước</span>`;
  }
  const diff = current - previous;
  const pct = previous ? Math.round((diff / previous) * 100) : 0;
  if (diff === 0) {
    return `<span class="stat-trend flat"><i class="fa-solid fa-minus"></i> Không đổi so với kỳ trước</span>`;
  }
  const up = diff > 0;
  return `<span class="stat-trend ${up ? "up" : "down"}">
    <i class="fa-solid ${up ? "fa-arrow-trend-up" : "fa-arrow-trend-down"}"></i>
    ${up ? "+" : ""}${pct}% so với kỳ trước
  </span>`;
}

function computeAndRenderRevenue() {
  const orders = getOrders();
  const fromStr = document.getElementById("revenueFrom").value;
  const toStr = document.getElementById("revenueTo").value;

  const fromDate = fromStr ? new Date(fromStr + "T00:00:00") : null;
  const toDate = toStr ? new Date(toStr + "T23:59:59") : null;

  const rangeLabel = document.getElementById("revRangeLabel");
  if (rangeLabel) {
    rangeLabel.textContent =
      fromStr && toStr
        ? `${fromStr.split("-").reverse().join("/")} → ${toStr.split("-").reverse().join("/")}`
        : "—";
  }

  const inRange = orders.filter((o) => {
    const t = getOrderTime(o);
    if (fromDate && t < fromDate) return false;
    if (toDate && t > toDate) return false;
    return true;
  });

  const validOrders = inRange.filter((o) => o.status !== "Đã huỷ");
  const cancelledOrders = inRange.filter((o) => o.status === "Đã huỷ");

  const totalRevenue = validOrders.reduce((s, o) => s + (o.total || 0), 0);
  const orderCount = validOrders.length;
  const avgOrder = orderCount ? totalRevenue / orderCount : 0;

  // So sánh với kỳ trước liền kề (cùng độ dài)
  let prevRevenue = null;
  let prevCount = null;
  if (fromDate && toDate) {
    const spanMs = toDate - fromDate;
    const prevTo = new Date(fromDate.getTime() - 1);
    const prevFrom = new Date(prevTo.getTime() - spanMs);
    const prevOrders = orders.filter((o) => {
      const t = getOrderTime(o);
      return t >= prevFrom && t <= prevTo && o.status !== "Đã huỷ";
    });
    prevRevenue = prevOrders.reduce((s, o) => s + (o.total || 0), 0);
    prevCount = prevOrders.length;
  }

  // Doanh thu hôm nay
  const today = new Date();
  today.setHours(0, 0, 0, 0);
  const todayRevenue = orders
    .filter((o) => o.status !== "Đã huỷ" && getOrderTime(o) >= today)
    .reduce((s, o) => s + (o.total || 0), 0);

  document.getElementById("statTotalRevenue").textContent =
    formatVND(totalRevenue);
  document.getElementById("statOrderCount").textContent = orderCount;
  document.getElementById("statAvgOrder").textContent = formatVND(
    Math.round(avgOrder),
  );
  document.getElementById("statTodayRevenue").textContent =
    formatVND(todayRevenue);
  document.getElementById("statCancelledCount").textContent =
    cancelledOrders.length;

  const trendRevEl = document.getElementById("statTotalRevenueTrend");
  if (trendRevEl) trendRevEl.innerHTML = trendHtml(totalRevenue, prevRevenue);
  const trendCountEl = document.getElementById("statOrderCountTrend");
  if (trendCountEl) trendCountEl.innerHTML = trendHtml(orderCount, prevCount);

  renderDailyBarChart(validOrders, fromDate, toDate);
  renderTopProducts(validOrders);
  renderPaymentBreakdown(validOrders);
  renderStatusDistribution(inRange);
}

function renderStatusDistribution(orders) {
  const barEl = document.getElementById("statusDistBar");
  const listEl = document.getElementById("statusDistList");
  if (!barEl || !listEl) return;

  if (!orders.length) {
    barEl.innerHTML = "";
    listEl.innerHTML = `<p class="admin-empty">Chưa có dữ liệu.</p>`;
    return;
  }

  const counts = {};
  ALL_STATUSES.forEach((s) => (counts[s] = 0));
  orders.forEach((o) => {
    const s = o.status || "Đang xử lý";
    counts[s] = (counts[s] || 0) + 1;
  });

  const total = orders.length;

  barEl.innerHTML = ALL_STATUSES.filter((s) => counts[s] > 0)
    .map((s) => {
      const meta = STATUS_META[s];
      const pct = ((counts[s] / total) * 100).toFixed(1);
      const colorVar = s === "Đã huỷ" ? "var(--cancel)" : `var(--${meta.css})`;
      return `<span class="seg" style="width:${pct}%;background:${colorVar}" title="${s}: ${counts[s]}"></span>`;
    })
    .join("");

  listEl.innerHTML = ALL_STATUSES.filter((s) => counts[s] > 0)
    .sort((a, b) => counts[b] - counts[a])
    .map((s) => {
      const meta = STATUS_META[s];
      const colorVar = s === "Đã huỷ" ? "var(--cancel)" : `var(--${meta.css})`;
      const pct = ((counts[s] / total) * 100).toFixed(0);
      return `
        <div class="status-dist-row">
          <span class="sd-dot" style="background:${colorVar}"></span>
          <span class="sd-name">${s}</span>
          <span class="sd-count">${counts[s]} · ${pct}%</span>
        </div>`;
    })
    .join("");
}

function renderDailyBarChart(orders, fromDate, toDate) {
  const chartEl = document.getElementById("revenueBarChart");
  if (!fromDate || !toDate) {
    chartEl.innerHTML = `<p class="admin-empty">Chọn khoảng thời gian để xem biểu đồ.</p>`;
    return;
  }

  const days = [];
  const cursor = new Date(fromDate);
  cursor.setHours(0, 0, 0, 0);
  const end = new Date(toDate);
  end.setHours(0, 0, 0, 0);

  // Giới hạn tối đa 31 cột để biểu đồ không bị vỡ layout
  let guard = 0;
  while (cursor <= end && guard < 31) {
    days.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
    guard++;
  }

  const totalsByDay = days.map((d) => {
    const next = new Date(d);
    next.setDate(d.getDate() + 1);
    const sum = orders
      .filter((o) => {
        const t = getOrderTime(o);
        return t >= d && t < next;
      })
      .reduce((s, o) => s + (o.total || 0), 0);
    return sum;
  });

  const max = Math.max(...totalsByDay, 1);

  chartEl.innerHTML = `
    <div class="bar-chart">
      ${days
        .map((d, i) => {
          const h = Math.round((totalsByDay[i] / max) * 160) || 2;
          return `
          <div class="bar-col">
            <div class="bar-val">${totalsByDay[i] > 0 ? (totalsByDay[i] / 1000).toFixed(0) + "k" : ""}</div>
            <div class="bar" style="height:${h}px" title="${formatVND(totalsByDay[i])}"></div>
            <div class="bar-label">${d.getDate()}/${d.getMonth() + 1}</div>
          </div>`;
        })
        .join("")}
    </div>`;
}

function renderTopProducts(orders) {
  const el = document.getElementById("topProductsList");
  const counts = {};

  orders.forEach((o) => {
    (o.items || []).forEach((i) => {
      counts[i.name] = (counts[i.name] || 0) + (i.quantity || 1);
    });
  });

  const sorted = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 6);

  if (!sorted.length) {
    el.innerHTML = `<p class="admin-empty">Chưa có dữ liệu.</p>`;
    return;
  }

  const max = sorted[0][1];
  const medals = ["🥇", "🥈", "🥉"];

  el.innerHTML = sorted
    .map(
      ([name, count], i) => `
    <div class="rank-row">
      <span class="rank-medal">${medals[i] || i + 1}</span>
      <div class="rank-name">${escapeHtml(name)}</div>
      <div class="rank-bar-wrap"><div class="rank-bar" style="width:${(count / max) * 100}%"></div></div>
      <div class="rank-count">${count} món</div>
    </div>`,
    )
    .join("");
}

function renderPaymentBreakdown(orders) {
  const el = document.getElementById("paymentBreakdown");
  const totals = {};

  orders.forEach((o) => {
    const key = o.payment || "Khác";
    totals[key] = (totals[key] || 0) + (o.total || 0);
  });

  const entries = Object.entries(totals).sort((a, b) => b[1] - a[1]);

  if (!entries.length) {
    el.innerHTML = `<p class="admin-empty">Chưa có dữ liệu.</p>`;
    return;
  }

  const max = entries[0][1];

  el.innerHTML = entries
    .map(
      ([name, total]) => `
    <div class="rank-row">
      <span class="rank-medal"><i class="fa-solid fa-coins" style="color:var(--accent);font-size:12px"></i></span>
      <div class="rank-name">${escapeHtml(name)}</div>
      <div class="rank-bar-wrap"><div class="rank-bar" style="width:${(total / max) * 100}%"></div></div>
      <div class="rank-count">${formatVND(total)}</div>
    </div>`,
    )
    .join("");
}

/* ==========================================================
   KHỞI TẠO
   ========================================================== */
document.addEventListener("DOMContentLoaded", () => {
  if (isAdminLoggedIn()) {
    showAdminApp();
  }

  document
    .getElementById("adminLoginForm")
    .addEventListener("submit", adminLogin);
  document
    .getElementById("orderStatusFilter")
    .addEventListener("change", applyOrderFilters);
  document
    .getElementById("orderSearchInput")
    .addEventListener("input", applyOrderFilters);
  document.getElementById("revenueFilterBtn").addEventListener("click", () => {
    document
      .querySelectorAll(".preset-btn")
      .forEach((b) => b.classList.remove("active"));
    computeAndRenderRevenue();
  });
  document.querySelectorAll(".preset-btn").forEach((btn) => {
    btn.addEventListener("click", () => applyRevenuePreset(btn.dataset.preset));
  });
  ["revenueFrom", "revenueTo"].forEach((id) => {
    document.getElementById(id).addEventListener("change", () => {
      document
        .querySelectorAll(".preset-btn")
        .forEach((b) => b.classList.remove("active"));
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") closeOrderDetail();
  });

  // Tự làm mới nếu có đơn hàng mới / thay đổi từ tab khác
  window.addEventListener("storage", (e) => {
    if (e.key === "orders" && isAdminLoggedIn()) {
      applyOrderFilters();
      computeAndRenderRevenue();
    }
  });
});
