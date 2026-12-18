(function () {
  const $ = (selector, root = document) => root.querySelector(selector);
  const escapeHTML = (value) => String(value ?? "").replace(/[&<>"']/g, (char) => ({
    "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;",
  })[char]);
  const rolePages = {
    customer: "customer-portal.html",
    seller: "seller-portal.html",
    super_admin: "admin-portal.html",
  };

  function notice(message, isError = false) {
    const target = $("#portalNotice");
    if (!target) return;
    target.textContent = message;
    target.classList.toggle("error", isError);
  }

  async function api(path, options = {}) {
    const response = await fetch(path, {
      ...options,
      credentials: "same-origin",
      headers: { ...(options.body ? { "content-type": "application/json" } : {}), ...options.headers },
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) throw new Error(data.error || "The request could not be completed.");
    return data;
  }

  function formObject(form) {
    return Object.fromEntries(new FormData(form));
  }

  function goToPortal(user) {
    location.assign(rolePages[user.role] || "portal.html");
  }

  async function loadCurrentUser(requiredRole) {
    let user;
    try {
      ({ user } = await api("/api/me"));
    } catch (error) {
      if (error.message.includes("sign in")) {
        location.replace("portal.html");
        return null;
      }
      throw error;
    }
    if (requiredRole && user.role !== requiredRole) {
      goToPortal(user);
      return null;
    }
    document.querySelectorAll("[data-user-name]").forEach((el) => { el.textContent = user.name; });
    return user;
  }

  function bindSignIn() {
    $("#loginForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        const { user } = await api("/api/auth/login", { method: "POST", body: JSON.stringify(formObject(form)) });
        goToPortal(user);
      } catch (error) {
        notice(error.message, true);
      }
    });

    $("#registerForm")?.addEventListener("submit", async (event) => {
      event.preventDefault();
      const form = event.currentTarget;
      try {
        const { user } = await api("/api/auth/register", { method: "POST", body: JSON.stringify(formObject(form)) });
        goToPortal(user);
      } catch (error) {
        notice(error.message, true);
      }
    });

    api("/api/me").then(({ user }) => goToPortal(user)).catch((error) => {
      if (!error.message.includes("sign in")) notice(error.message, true);
    });
  }

  function cell(value) {
    return `<td>${escapeHTML(value || "—")}</td>`;
  }

  function emptyTable(target, message) {
    target.innerHTML = `<p class="empty-state">${escapeHTML(message)}</p>`;
  }

  function renderServices(target, services, allowStatus = false) {
    if (!services.length) {
      emptyTable(target, "No services to show yet.");
      return;
    }
    target.innerHTML = `<div class="table-wrap"><table class="portal-table"><thead><tr>
      <th>Service</th><th>Category</th><th>Provider</th><th>Price</th>${allowStatus ? "<th>Status</th>" : ""}
      </tr></thead><tbody>${services.map((service) => `<tr>
        <td><strong>${escapeHTML(service.title)}</strong><br>${escapeHTML(service.description)}</td>
        ${cell(service.category)}${cell(service.seller_name)}${cell(service.price_label)}
        ${allowStatus ? `<td><span class="status-pill">${escapeHTML(service.status)}</span>
          <button class="btn btn-ghost" type="button" data-service-id="${escapeHTML(service.id)}" data-service-status="${service.status === "active" ? "suspended" : "active"}">
            ${service.status === "active" ? "Suspend" : "Activate"}</button></td>` : ""}
      </tr>`).join("")}</tbody></table></div>`;
  }

  function renderBookings(target, bookings, role) {
    if (!bookings.length) {
      emptyTable(target, "No bookings yet.");
      return;
    }
    const rows = bookings.map((booking) => {
      const who = role === "customer" ? booking.seller_name : booking.customer_name;
      let action = "";
      if (role === "customer" && booking.status === "requested") {
        action = `<button class="btn btn-ghost" data-booking-id="${escapeHTML(booking.id)}" data-booking-status="cancelled">Cancel</button>`;
      } else if (role === "seller" && ["requested", "accepted", "in_progress"].includes(booking.status)) {
        const options = booking.status === "requested"
          ? ["accepted", "declined"]
          : booking.status === "accepted" ? ["in_progress", "completed"] : ["completed"];
        action = `<select aria-label="Update booking status" data-booking-id="${escapeHTML(booking.id)}">${options.map((status) =>
          `<option value="${status}">${status.replace("_", " ")}</option>`).join("")}</select>
          <button class="btn btn-ghost" data-booking-id="${escapeHTML(booking.id)}" data-save-booking>Update</button>`;
      } else if (role === "super_admin") {
        const statuses = ["requested", "accepted", "declined", "in_progress", "completed", "cancelled"];
        action = `<select aria-label="Update booking status" data-booking-id="${escapeHTML(booking.id)}">${statuses.map((status) =>
          `<option value="${status}" ${status === booking.status ? "selected" : ""}>${status.replace("_", " ")}</option>`).join("")}</select>
          <button class="btn btn-ghost" data-booking-id="${escapeHTML(booking.id)}" data-save-booking>Update</button>`;
      }
      const date = booking.preferred_date || "Flexible";
      return `<tr>${cell(booking.service_title)}${cell(who)}${cell(booking.location)}${cell(date)}
        <td><span class="status-pill">${escapeHTML(booking.status.replace("_", " "))}</span></td><td>${action}</td></tr>`;
    }).join("");
    target.innerHTML = `<table class="portal-table"><thead><tr><th>Service</th><th>${role === "customer" ? "Provider" : "Customer"}</th>
      <th>Location</th><th>Date</th><th>Status</th><th>Action</th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  async function loadCustomer() {
    const user = await loadCurrentUser("customer");
    if (!user) return;
    const [serviceData, bookingData] = await Promise.all([api("/api/services"), api("/api/bookings")]);
    const select = $("#serviceSelect");
    select.replaceChildren(new Option("Choose a service…", ""));
    serviceData.services.forEach((service) => select.add(new Option(`${service.title} — ${service.price_label}`, service.id)));
    const list = $("#serviceList");
    if (!serviceData.services.length) emptyTable(list, "No services are available right now.");
    else {
      list.replaceChildren(...serviceData.services.map((service) => {
        const item = document.createElement("article");
        item.className = "service-item";
        const title = document.createElement("h3");
        title.textContent = service.title;
        const description = document.createElement("p");
        description.textContent = service.description;
        const meta = document.createElement("p");
        meta.className = "service-meta";
        meta.textContent = `${service.category} · ${service.price_label} · ${service.location}`;
        item.append(title, description, meta);
        return item;
      }));
    }
    renderBookings($("#bookingList"), bookingData.bookings, "customer");
    const form = $("#createBooking");
    if (form.dataset.bound) return;
    form.dataset.bound = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api("/api/bookings", { method: "POST", body: JSON.stringify(formObject(event.currentTarget)) });
        event.currentTarget.reset();
        notice("Your request was sent. The provider will confirm availability.");
        const refreshed = await api("/api/bookings");
        renderBookings($("#bookingList"), refreshed.bookings, "customer");
      } catch (error) {
        notice(error.message, true);
      }
    });
  }

  async function loadSeller() {
    const user = await loadCurrentUser("seller");
    if (!user) return;
    const [serviceData, bookingData] = await Promise.all([api("/api/seller/services"), api("/api/bookings")]);
    renderServices($("#sellerServices"), serviceData.services, true);
    renderBookings($("#bookingList"), bookingData.bookings, "seller");
    const form = $("#createService");
    if (form.dataset.bound) return;
    form.dataset.bound = "true";
    form.addEventListener("submit", async (event) => {
      event.preventDefault();
      try {
        await api("/api/seller/services", { method: "POST", body: JSON.stringify(formObject(event.currentTarget)) });
        event.currentTarget.reset();
        notice("Your service offer is now published.");
        const refreshed = await api("/api/seller/services");
        renderServices($("#sellerServices"), refreshed.services);
      } catch (error) {
        notice(error.message, true);
      }
    });
  }

  function renderUsers(users, currentUserId) {
    const target = $("#adminUsers");
    if (!users.length) return emptyTable(target, "No accounts to show.");
    const rows = users.map((user) => `<tr>
      ${cell(user.name)}${cell(user.email)}
      <td><select aria-label="Role for ${escapeHTML(user.email)}" data-user-role="${escapeHTML(user.id)}">
        ${["customer", "seller", "super_admin"].map((role) => `<option value="${role}" ${role === user.role ? "selected" : ""}>${role.replace("_", " ")}</option>`).join("")}
      </select></td>
      <td><select aria-label="Status for ${escapeHTML(user.email)}" data-user-status="${escapeHTML(user.id)}">
        ${["active", "suspended"].map((status) => `<option value="${status}" ${status === user.status ? "selected" : ""}>${status}</option>`).join("")}
      </select></td>
      <td><button class="btn btn-ghost" type="button" data-save-user="${escapeHTML(user.id)}" ${user.id === currentUserId ? "disabled" : ""}>Save</button></td>
    </tr>`).join("");
    target.innerHTML = `<table class="portal-table"><thead><tr><th>Name</th><th>Email</th><th>Role</th><th>Status</th><th></th></tr></thead><tbody>${rows}</tbody></table>`;
  }

  async function loadAdmin() {
    const setup = await api("/api/setup");
    if (setup.bootstrapAvailable) {
      $("#adminSetup").hidden = false;
      $("#bootstrapForm").addEventListener("submit", async (event) => {
        event.preventDefault();
        const body = formObject(event.currentTarget);
        const key = body.key;
        delete body.key;
        try {
          const { user } = await api("/api/auth/bootstrap-admin", {
            method: "POST",
            headers: { "x-bootstrap-key": key },
            body: JSON.stringify(body),
          });
          goToPortal(user);
        } catch (error) {
          notice(error.message, true);
        }
      });
      return;
    }
    const user = await loadCurrentUser("super_admin");
    if (!user) return;
    $("#adminDashboard").hidden = false;
    const [users, services, bookings] = await Promise.all([
      api("/api/admin/users"), api("/api/admin/services"), api("/api/bookings"),
    ]);
    renderUsers(users.users, user.id);
    renderServices($("#adminServices"), services.services, true);
    renderBookings($("#bookingList"), bookings.bookings, "super_admin");
  }

  function bindDashboardActions(role) {
    document.addEventListener("click", async (event) => {
      const logout = event.target.closest("[data-logout]");
      if (logout) {
        try {
          await api("/api/auth/logout", { method: "POST", body: "{}" });
          location.assign("portal.html");
        } catch (error) {
          notice(error.message, true);
        }
        return;
      }

      const cancel = event.target.closest("[data-booking-status='cancelled']");
      if (cancel) {
        try {
          await api(`/api/bookings/${encodeURIComponent(cancel.dataset.bookingId)}/status`, {
            method: "POST", body: JSON.stringify({ status: "cancelled" }),
          });
          notice("Booking cancelled.");
          if (role === "customer") loadCustomer();
        } catch (error) {
          notice(error.message, true);
        }
        return;
      }

      const saveBooking = event.target.closest("[data-save-booking]");
      if (saveBooking) {
        const select = document.querySelector(`select[data-booking-id="${CSS.escape(saveBooking.dataset.bookingId)}"]`);
        try {
          await api(`/api/bookings/${encodeURIComponent(saveBooking.dataset.bookingId)}/status`, {
            method: "POST", body: JSON.stringify({ status: select.value }),
          });
          notice("Booking updated.");
          if (role === "seller") loadSeller();
          if (role === "super_admin") loadAdmin();
        } catch (error) {
          notice(error.message, true);
        }
        return;
      }

      const serviceButton = event.target.closest("[data-service-id]");
      if (serviceButton && (role === "super_admin" || role === "seller")) {
        try {
          await api(role === "super_admin" ? "/api/admin/services/status" : "/api/seller/services/status", {
            method: "POST",
            body: JSON.stringify({ id: serviceButton.dataset.serviceId, status: serviceButton.dataset.serviceStatus }),
          });
          notice("Service listing updated.");
          if (role === "seller") loadSeller();
          else loadAdmin();
        } catch (error) {
          notice(error.message, true);
        }
        return;
      }

      const saveUser = event.target.closest("[data-save-user]");
      if (saveUser) {
        const id = saveUser.dataset.saveUser;
        const roleSelect = document.querySelector(`[data-user-role="${CSS.escape(id)}"]`);
        const statusSelect = document.querySelector(`[data-user-status="${CSS.escape(id)}"]`);
        try {
          await api("/api/admin/users/update", {
            method: "POST",
            body: JSON.stringify({ id, role: roleSelect.value, status: statusSelect.value }),
          });
          notice("Account updated.");
          loadAdmin();
        } catch (error) {
          notice(error.message, true);
        }
      }
    });
  }

  document.addEventListener("DOMContentLoaded", () => {
    const portal = document.body.dataset.portal;
    if (!portal) return bindSignIn();
    bindDashboardActions(portal === "admin" ? "super_admin" : portal);
    const loader = portal === "customer" ? loadCustomer : portal === "seller" ? loadSeller : loadAdmin;
    loader().catch((error) => notice(error.message, true));
  });
})();
