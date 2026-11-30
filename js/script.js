/**
 * College Transport Management System
 * Handles navigation, LocalStorage persistence, CRUD operations for
 * Buses, Drivers, Routes, Students, and Transport Allocations.
 */

(function () {
  "use strict";

  const STORAGE_KEY = "ctms_transport_records_v1";

  /* ==========================================================================
     1. Initial Empty State
     ========================================================================== */
  function createEmptyState() {
    return {
      routes: [],
      buses: [],
      drivers: [],
      students: []
    };
  }

  /* ==========================================================================
     2. Application State & LocalStorage Persistence
     ========================================================================== */
  let state = null;
  let activeModalContext = null; // { entity: 'bus'|'driver'|'route'|'student', mode: 'add'|'edit', id: string|null }
  let confirmCallback = null;
  let alertTimer = null;

  function loadState() {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (
          parsed &&
          Array.isArray(parsed.buses) &&
          Array.isArray(parsed.drivers) &&
          Array.isArray(parsed.routes) &&
          Array.isArray(parsed.students)
        ) {
          return parsed;
        }
      }
    } catch (err) {
      console.error("Failed to read from LocalStorage:", err);
    }

    const initialData = createEmptyState();
    saveState(initialData);
    return initialData;
  }

  function saveState(nextState) {
    if (nextState) {
      state = nextState;
    }
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (err) {
      showAlert("Unable to save changes to browser LocalStorage.", "error");
    }
  }

  /* ==========================================================================
     3. Utility & Lookup Helpers
     ========================================================================== */
  function escapeHtml(value) {
    return String(value ?? "")
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;")
      .replace(/'/g, "&#39;");
  }

  function generateNextId(list, prefix) {
    let maxNum = 100;
    list.forEach((item) => {
      const match = String(item.id).match(/(\d+)$/);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    });
    return `${prefix}-${maxNum + 1}`;
  }

  function getRouteById(routeId) {
    return state.routes.find((r) => r.id === routeId) || null;
  }

  function getBusById(busId) {
    return state.buses.find((b) => b.id === busId) || null;
  }

  function getBusByRouteId(routeId) {
    if (!routeId) return null;
    return state.buses.find((b) => b.assignedRouteId === routeId) || null;
  }

  function getDriverByBusId(busId) {
    if (!busId) return null;
    return state.drivers.find((d) => d.assignedBusId === busId) || null;
  }

  function getStudentsCountForBus(busId) {
    if (!busId) return 0;
    return state.students.filter((s) => s.assignedBusId === busId).length;
  }

  function formatRouteName(routeId) {
    const route = getRouteById(routeId);
    return route ? `${route.name} (${route.id})` : "Unassigned";
  }

  function formatBusLabel(busId) {
    const bus = getBusById(busId);
    return bus ? `${bus.regNumber} (${bus.id})` : "Unassigned";
  }

  function isValidPhone(phone) {
    return /^\d{10}$/.test(phone.trim());
  }

  /* ==========================================================================
     4. Alerts, Confirmation Modal & Navigation
     ========================================================================== */
  const alertBox = document.getElementById("alert-box");
  const alertMessageEl = document.getElementById("alert-message");

  function showAlert(message, type) {
    alertBox.className = `alert-box ${type === "error" ? "alert-error" : "alert-success"}`;
    alertMessageEl.textContent = message;
    alertBox.classList.remove("hidden");

    if (alertTimer) clearTimeout(alertTimer);
    alertTimer = setTimeout(() => {
      alertBox.classList.add("hidden");
    }, 4500);
  }

  document.getElementById("alert-close-btn").addEventListener("click", () => {
    alertBox.classList.add("hidden");
  });

  const SECTION_TITLES = {
    dashboard: "Dashboard Overview",
    buses: "Bus Management",
    drivers: "Driver Management",
    routes: "Route Management",
    students: "Student Management",
    allocations: "Transport Allocation"
  };

  function navigateToSection(sectionKey) {
    document.querySelectorAll(".page-section").forEach((sec) => {
      sec.classList.toggle("active", sec.id === `section-${sectionKey}`);
    });

    document.querySelectorAll(".nav-item[data-section]").forEach((btn) => {
      btn.classList.toggle("active", btn.dataset.section === sectionKey);
    });

    document.getElementById("current-section-label").textContent =
      SECTION_TITLES[sectionKey] || "Dashboard";

    closeMobileSidebar();
  }

  // Sidebar navigation events
  document.querySelectorAll(".nav-item[data-section]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigateToSection(btn.dataset.section);
    });
  });

  // Dashboard "View All" shortcuts
  document.querySelectorAll("[data-jump]").forEach((btn) => {
    btn.addEventListener("click", () => {
      navigateToSection(btn.dataset.jump);
    });
  });

  // Mobile sidebar drawer toggles
  const sidebarEl = document.getElementById("sidebar");
  const backdropEl = document.getElementById("sidebar-backdrop");

  function openMobileSidebar() {
    sidebarEl.classList.add("open");
    backdropEl.classList.add("open");
  }

  function closeMobileSidebar() {
    sidebarEl.classList.remove("open");
    backdropEl.classList.remove("open");
  }

  document.getElementById("menu-toggle-btn").addEventListener("click", openMobileSidebar);
  document.getElementById("sidebar-close-btn").addEventListener("click", closeMobileSidebar);
  backdropEl.addEventListener("click", closeMobileSidebar);

  /* ==========================================================================
     5. Confirmation Modal & Logout Handler
     ========================================================================== */
  const confirmModal = document.getElementById("confirm-modal");
  const confirmTitleEl = document.getElementById("confirm-title");
  const confirmMsgEl = document.getElementById("confirm-message");
  const confirmOkBtn = document.getElementById("confirm-ok-btn");

  function openConfirmModal({ title, message, confirmText, confirmVariant, onConfirm }) {
    confirmTitleEl.textContent = title || "Confirm Action";
    confirmMsgEl.textContent = message;
    confirmOkBtn.textContent = confirmText || "Confirm";
    confirmOkBtn.className = `btn ${confirmVariant === "primary" ? "btn-primary" : "btn-danger"}`;
    confirmCallback = onConfirm;
    confirmModal.classList.remove("hidden");
  }

  function closeConfirmModal() {
    confirmModal.classList.add("hidden");
    confirmCallback = null;
  }

  confirmOkBtn.addEventListener("click", () => {
    if (typeof confirmCallback === "function") {
      confirmCallback();
    }
    closeConfirmModal();
  });

  document.getElementById("confirm-cancel-btn").addEventListener("click", closeConfirmModal);
  document.getElementById("confirm-close-btn").addEventListener("click", closeConfirmModal);
  confirmModal.addEventListener("click", (e) => {
    if (e.target === confirmModal) closeConfirmModal();
  });

  // Logout & Sign Back In
  const logoutScreen = document.getElementById("logout-screen");

  document.getElementById("logout-btn").addEventListener("click", () => {
    openConfirmModal({
      title: "Logout",
      message: "Are you sure you want to log out of the Transport Admin portal?",
      confirmText: "Logout",
      confirmVariant: "danger",
      onConfirm: () => {
        closeMobileSidebar();
        logoutScreen.classList.remove("hidden");
      }
    });
  });

  document.getElementById("login-again-btn").addEventListener("click", () => {
    logoutScreen.classList.add("hidden");
    navigateToSection("dashboard");
    showAlert("Signed in as Transport Admin.", "success");
  });

  /* ==========================================================================
     6. Rendering Functions (Dashboard, Modules, Filter Dropdowns, Allocations)
     ========================================================================== */
  function renderAll() {
    renderDashboard();
    populateFilterDropdowns();
    renderBusesTable();
    renderDriversTable();
    renderRoutesTable();
    renderStudentsTable();
    renderAllocations();
  }

  function renderDashboard() {
    const transportStudents = state.students.filter(
      (s) => Boolean(s.assignedRouteId || s.assignedBusId)
    ).length;

    document.getElementById("stat-total-buses").textContent = state.buses.length;
    document.getElementById("stat-total-drivers").textContent = state.drivers.length;
    document.getElementById("stat-total-students").textContent = state.students.length;
    document.getElementById("stat-total-routes").textContent = state.routes.length;
    document.getElementById("stat-transport-students").textContent = transportStudents;

    // Recently Added Buses (last 5, newest first)
    const recentBusesBody = document.getElementById("recent-buses-tbody");
    const recentBuses = state.buses.slice(-5).reverse();

    if (recentBuses.length === 0) {
      recentBusesBody.innerHTML = '<tr><td colspan="4" class="empty-cell">No buses registered yet.</td></tr>';
    } else {
      recentBusesBody.innerHTML = recentBuses
        .map((bus) => {
          const badgeClass = bus.status === "Active" ? "badge-success" : "badge-warning";
          return `
            <tr>
              <td>${escapeHtml(bus.id)}</td>
              <td>${escapeHtml(bus.regNumber)}</td>
              <td>${escapeHtml(bus.model)}</td>
              <td><span class="badge ${badgeClass}">${escapeHtml(bus.status)}</span></td>
            </tr>
          `;
        })
        .join("");
    }

    // Recent Student Registrations (last 5, newest first)
    const recentStudentsBody = document.getElementById("recent-students-tbody");
    const recentStudents = state.students.slice(-5).reverse();

    if (recentStudents.length === 0) {
      recentStudentsBody.innerHTML = '<tr><td colspan="4" class="empty-cell">No students registered yet.</td></tr>';
    } else {
      recentStudentsBody.innerHTML = recentStudents
        .map((student) => {
          const route = getRouteById(student.assignedRouteId);
          const routeText = route ? route.name : "Not Assigned";
          const routeBadge = route ? "badge-info" : "badge-neutral";
          return `
            <tr>
              <td>${escapeHtml(student.regNumber)}</td>
              <td>${escapeHtml(student.name)}</td>
              <td>${escapeHtml(student.department)}</td>
              <td><span class="badge ${routeBadge}">${escapeHtml(routeText)}</span></td>
            </tr>
          `;
        })
        .join("");
    }
  }

  function populateFilterDropdowns() {
    const routeOptions = state.routes
      .map((r) => `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(r.id)})</option>`)
      .join("");

    const busRouteFilter = document.getElementById("bus-route-filter");
    const prevBusRoute = busRouteFilter.value;
    busRouteFilter.innerHTML = `<option value="">All Routes</option><option value="__unassigned">Unassigned</option>${routeOptions}`;
    busRouteFilter.value = prevBusRoute;

    const studentRouteFilter = document.getElementById("student-route-filter");
    const prevStudentRoute = studentRouteFilter.value;
    studentRouteFilter.innerHTML = `<option value="">All Routes</option><option value="__unassigned">Unassigned</option>${routeOptions}`;
    studentRouteFilter.value = prevStudentRoute;

    const allocStudentFilter = document.getElementById("alloc-student-filter");
    const prevAllocFilter = allocStudentFilter.value;
    allocStudentFilter.innerHTML = `<option value="">All Routes</option>${routeOptions}`;
    allocStudentFilter.value = prevAllocFilter;
  }

  function renderBusesTable() {
    const search = document.getElementById("bus-search").value.trim().toLowerCase();
    const statusFilter = document.getElementById("bus-status-filter").value;
    const routeFilter = document.getElementById("bus-route-filter").value;

    const filtered = state.buses.filter((bus) => {
      const matchesSearch =
        !search ||
        bus.regNumber.toLowerCase().includes(search) ||
        bus.id.toLowerCase().includes(search) ||
        bus.model.toLowerCase().includes(search);
      const matchesStatus = !statusFilter || bus.status === statusFilter;
      const matchesRoute =
        !routeFilter ||
        (routeFilter === "__unassigned" ? !bus.assignedRouteId : bus.assignedRouteId === routeFilter);
      return matchesSearch && matchesStatus && matchesRoute;
    });

    const tbody = document.getElementById("buses-tbody");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="7" class="empty-cell">No matching bus records found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((bus) => {
        const badgeClass = bus.status === "Active" ? "badge-success" : "badge-warning";
        const routeText = bus.assignedRouteId ? formatRouteName(bus.assignedRouteId) : "Unassigned";
        return `
          <tr>
            <td>${escapeHtml(bus.id)}</td>
            <td><strong>${escapeHtml(bus.regNumber)}</strong></td>
            <td>${escapeHtml(bus.model)}</td>
            <td>${escapeHtml(bus.capacity)} seats</td>
            <td>${escapeHtml(routeText)}</td>
            <td><span class="badge ${badgeClass}">${escapeHtml(bus.status)}</span></td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit-bus" data-id="${escapeHtml(bus.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-bus" data-id="${escapeHtml(bus.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderDriversTable() {
    const search = document.getElementById("driver-search").value.trim().toLowerCase();
    const busFilter = document.getElementById("driver-bus-filter").value;

    const filtered = state.drivers.filter((driver) => {
      const matchesSearch =
        !search ||
        driver.name.toLowerCase().includes(search) ||
        driver.id.toLowerCase().includes(search) ||
        driver.licenceNumber.toLowerCase().includes(search);
      const matchesBus =
        !busFilter ||
        (busFilter === "assigned" ? Boolean(driver.assignedBusId) : !driver.assignedBusId);
      return matchesSearch && matchesBus;
    });

    const tbody = document.getElementById("drivers-tbody");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="6" class="empty-cell">No matching driver records found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((driver) => {
        const busText = driver.assignedBusId ? formatBusLabel(driver.assignedBusId) : "Unassigned";
        return `
          <tr>
            <td>${escapeHtml(driver.id)}</td>
            <td><strong>${escapeHtml(driver.name)}</strong></td>
            <td>${escapeHtml(driver.phone)}</td>
            <td>${escapeHtml(driver.licenceNumber)}</td>
            <td>${escapeHtml(busText)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit-driver" data-id="${escapeHtml(driver.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-driver" data-id="${escapeHtml(driver.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderRoutesTable() {
    const search = document.getElementById("route-search").value.trim().toLowerCase();

    const filtered = state.routes.filter((route) => {
      return (
        !search ||
        route.name.toLowerCase().includes(search) ||
        route.startPoint.toLowerCase().includes(search) ||
        route.destination.toLowerCase().includes(search) ||
        route.id.toLowerCase().includes(search)
      );
    });

    const tbody = document.getElementById("routes-tbody");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="8" class="empty-cell">No matching route records found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((route) => {
        return `
          <tr>
            <td>${escapeHtml(route.id)}</td>
            <td><strong>${escapeHtml(route.name)}</strong></td>
            <td>${escapeHtml(route.startPoint)}</td>
            <td>${escapeHtml(route.destination)}</td>
            <td>${escapeHtml(route.stops)}</td>
            <td>${escapeHtml(route.departureTime)}</td>
            <td>${escapeHtml(route.arrivalTime)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit-route" data-id="${escapeHtml(route.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-route" data-id="${escapeHtml(route.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderStudentsTable() {
    const search = document.getElementById("student-search").value.trim().toLowerCase();
    const routeFilter = document.getElementById("student-route-filter").value;

    const filtered = state.students.filter((student) => {
      const matchesSearch =
        !search ||
        student.name.toLowerCase().includes(search) ||
        student.regNumber.toLowerCase().includes(search) ||
        student.id.toLowerCase().includes(search);
      const matchesRoute =
        !routeFilter ||
        (routeFilter === "__unassigned" ? !student.assignedRouteId : student.assignedRouteId === routeFilter);
      return matchesSearch && matchesRoute;
    });

    const tbody = document.getElementById("students-tbody");
    if (filtered.length === 0) {
      tbody.innerHTML = '<tr><td colspan="9" class="empty-cell">No matching student records found.</td></tr>';
      return;
    }

    tbody.innerHTML = filtered
      .map((student) => {
        const routeText = student.assignedRouteId ? formatRouteName(student.assignedRouteId) : "Unassigned";
        const busText = student.assignedBusId ? formatBusLabel(student.assignedBusId) : "Unassigned";
        return `
          <tr>
            <td>${escapeHtml(student.id)}</td>
            <td><strong>${escapeHtml(student.name)}</strong></td>
            <td>${escapeHtml(student.regNumber)}</td>
            <td>${escapeHtml(student.department)}</td>
            <td>${escapeHtml(student.year)}</td>
            <td>${escapeHtml(student.phone)}</td>
            <td>${escapeHtml(routeText)}</td>
            <td>${escapeHtml(busText)}</td>
            <td>
              <div class="table-actions">
                <button type="button" class="btn btn-secondary btn-sm" data-action="edit-student" data-id="${escapeHtml(student.id)}">Edit</button>
                <button type="button" class="btn btn-danger btn-sm" data-action="delete-student" data-id="${escapeHtml(student.id)}">Delete</button>
              </div>
            </td>
          </tr>
        `;
      })
      .join("");
  }

  function renderAllocations() {
    // 1. Populate Bus -> Route select dropdowns
    const busSelect = document.getElementById("alloc-bus-select");
    busSelect.innerHTML =
      '<option value="">-- Choose Bus --</option>' +
      state.buses
        .map((b) => {
          const note = b.assignedRouteId
            ? `Assigned to ${b.assignedRouteId}`
            : b.status === "Maintenance"
            ? "Maintenance"
            : "Available";
          return `<option value="${escapeHtml(b.id)}">${escapeHtml(b.regNumber)} - ${escapeHtml(b.model)} (${escapeHtml(note)})</option>`;
        })
        .join("");

    const routeForBusSelect = document.getElementById("alloc-route-for-bus");
    routeForBusSelect.innerHTML =
      '<option value="">-- Choose Route --</option>' +
      state.routes
        .map((r) => {
          const existingBus = getBusByRouteId(r.id);
          const note = existingBus ? `Bus: ${existingBus.regNumber}` : "No Bus";
          return `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(note)})</option>`;
        })
        .join("");

    // 2. Populate Driver -> Bus select dropdowns
    const driverSelect = document.getElementById("alloc-driver-select");
    driverSelect.innerHTML =
      '<option value="">-- Choose Driver --</option>' +
      state.drivers
        .map((d) => {
          const note = d.assignedBusId ? `Assigned to ${d.assignedBusId}` : "Available";
          return `<option value="${escapeHtml(d.id)}">${escapeHtml(d.name)} (${escapeHtml(note)})</option>`;
        })
        .join("");

    const busForDriverSelect = document.getElementById("alloc-bus-for-driver");
    busForDriverSelect.innerHTML =
      '<option value="">-- Choose Bus --</option>' +
      state.buses
        .map((b) => {
          const existingDriver = getDriverByBusId(b.id);
          const note = existingDriver ? `Driver: ${existingDriver.name}` : "Needs Driver";
          return `<option value="${escapeHtml(b.id)}">${escapeHtml(b.regNumber)} (${escapeHtml(note)})</option>`;
        })
        .join("");

    // 3. Populate Student -> Route select dropdowns
    const studentSelect = document.getElementById("alloc-student-select");
    studentSelect.innerHTML =
      '<option value="">-- Choose Student --</option>' +
      state.students
        .map((s) => {
          const note = s.assignedRouteId ? `Assigned: ${s.assignedRouteId}` : "Unassigned";
          return `<option value="${escapeHtml(s.id)}">${escapeHtml(s.name)} (${escapeHtml(s.regNumber)} - ${escapeHtml(note)})</option>`;
        })
        .join("");

    const routeForStudentSelect = document.getElementById("alloc-route-for-student");
    routeForStudentSelect.innerHTML =
      '<option value="">-- Choose Route --</option>' +
      state.routes
        .map((r) => {
          const bus = getBusByRouteId(r.id);
          const note = bus ? `Bus ${bus.regNumber}` : "No Bus Assigned";
          return `<option value="${escapeHtml(r.id)}">${escapeHtml(r.name)} (${escapeHtml(note)})</option>`;
        })
        .join("");

    // 4. Render Route-Bus-Driver Summary Table
    const routeAllocBody = document.getElementById("allocations-routes-tbody");
    if (state.routes.length === 0) {
      routeAllocBody.innerHTML = '<tr><td colspan="6" class="empty-cell">No routes configured.</td></tr>';
    } else {
      routeAllocBody.innerHTML = state.routes
        .map((route) => {
          const bus = getBusByRouteId(route.id);
          const driver = bus ? getDriverByBusId(bus.id) : null;
          const studentCount = state.students.filter((s) => s.assignedRouteId === route.id).length;

          const busHtml = bus
            ? `<strong>${escapeHtml(bus.regNumber)}</strong> <span class="badge ${bus.status === "Active" ? "badge-success" : "badge-warning"}">${escapeHtml(bus.status)}</span>`
            : '<span class="badge badge-neutral">No Bus Assigned</span>';

          const driverHtml = driver
            ? `${escapeHtml(driver.name)} (${escapeHtml(driver.phone)})`
            : '<span class="badge badge-neutral">No Driver</span>';

          const capacityText = bus ? `${studentCount} / ${bus.capacity}` : `${studentCount} / 0`;

          const actions = [];
          if (bus) {
            actions.push(
              `<button type="button" class="btn btn-secondary btn-sm" data-action="unassign-bus" data-id="${escapeHtml(bus.id)}">Unassign Bus</button>`
            );
          }
          if (driver) {
            actions.push(
              `<button type="button" class="btn btn-secondary btn-sm" data-action="unassign-driver" data-id="${escapeHtml(driver.id)}">Unassign Driver</button>`
            );
          }

          return `
            <tr>
              <td><strong>${escapeHtml(route.name)}</strong> (${escapeHtml(route.id)})</td>
              <td>${escapeHtml(route.departureTime)} - ${escapeHtml(route.arrivalTime)}</td>
              <td>${busHtml}</td>
              <td>${driverHtml}</td>
              <td>${escapeHtml(capacityText)}</td>
              <td>
                <div class="table-actions">
                  ${actions.length ? actions.join("") : '<span class="badge badge-neutral">Pending</span>'}
                </div>
              </td>
            </tr>
          `;
        })
        .join("");
    }

    // 5. Render Student Transport Allocations Table
    const allocFilter = document.getElementById("alloc-student-filter").value;
    const allocatedStudents = state.students.filter((s) => {
      if (!s.assignedRouteId) return false;
      return !allocFilter || s.assignedRouteId === allocFilter;
    });

    const studentAllocBody = document.getElementById("allocations-students-tbody");
    if (allocatedStudents.length === 0) {
      studentAllocBody.innerHTML = '<tr><td colspan="6" class="empty-cell">No student transport allocations found.</td></tr>';
    } else {
      studentAllocBody.innerHTML = allocatedStudents
        .map((student) => {
          return `
            <tr>
              <td>${escapeHtml(student.id)}</td>
              <td><strong>${escapeHtml(student.name)}</strong></td>
              <td>${escapeHtml(student.regNumber)}</td>
              <td>${escapeHtml(formatRouteName(student.assignedRouteId))}</td>
              <td>${escapeHtml(formatBusLabel(student.assignedBusId))}</td>
              <td>
                <button type="button" class="btn btn-danger btn-sm" data-action="unassign-student" data-id="${escapeHtml(student.id)}">Unassign</button>
              </td>
            </tr>
          `;
        })
        .join("");
    }
  }

  /* ==========================================================================
     7. Search & Filter Listeners
     ========================================================================== */
  document.getElementById("bus-search").addEventListener("input", renderBusesTable);
  document.getElementById("bus-status-filter").addEventListener("change", renderBusesTable);
  document.getElementById("bus-route-filter").addEventListener("change", renderBusesTable);

  document.getElementById("driver-search").addEventListener("input", renderDriversTable);
  document.getElementById("driver-bus-filter").addEventListener("change", renderDriversTable);

  document.getElementById("route-search").addEventListener("input", renderRoutesTable);

  document.getElementById("student-search").addEventListener("input", renderStudentsTable);
  document.getElementById("student-route-filter").addEventListener("change", renderStudentsTable);

  document.getElementById("alloc-student-filter").addEventListener("change", renderAllocations);

  /* ==========================================================================
     8. Add / Edit Modal Form Builder & CRUD Submission
     ========================================================================== */
  const recordModal = document.getElementById("record-modal");
  const modalTitleEl = document.getElementById("modal-title");
  const modalFieldsEl = document.getElementById("modal-fields");
  const modalErrorEl = document.getElementById("modal-form-error");
  const modalForm = document.getElementById("modal-form");
  const modalSubmitBtn = document.getElementById("modal-submit-btn");

  function showModalError(msg) {
    modalErrorEl.textContent = msg;
    modalErrorEl.classList.remove("hidden");
  }

  function clearModalError() {
    modalErrorEl.textContent = "";
    modalErrorEl.classList.add("hidden");
  }

  function closeRecordModal() {
    recordModal.classList.add("hidden");
    modalFieldsEl.innerHTML = "";
    clearModalError();
    activeModalContext = null;
  }

  document.getElementById("modal-close-btn").addEventListener("click", closeRecordModal);
  document.getElementById("modal-cancel-btn").addEventListener("click", closeRecordModal);
  recordModal.addEventListener("click", (e) => {
    if (e.target === recordModal) closeRecordModal();
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape") {
      if (!recordModal.classList.contains("hidden")) closeRecordModal();
      if (!confirmModal.classList.contains("hidden")) closeConfirmModal();
    }
  });

  function openRecordModal(entity, mode, recordId = null) {
    activeModalContext = { entity, mode, id: recordId };
    clearModalError();

    const isEdit = mode === "edit";
    modalSubmitBtn.textContent = isEdit ? "Update Record" : "Save Record";

    if (entity === "bus") {
      const bus = isEdit ? getBusById(recordId) : null;
      const defaultId = isEdit ? bus.id : generateNextId(state.buses, "BUS");
      modalTitleEl.textContent = isEdit ? `Edit Bus (${bus.id})` : "Add New Bus";

      const routeOpts = state.routes
        .map((r) => {
          const selected = bus && bus.assignedRouteId === r.id ? "selected" : "";
          return `<option value="${escapeHtml(r.id)}" ${selected}>${escapeHtml(r.name)} (${escapeHtml(r.id)})</option>`;
        })
        .join("");

      modalFieldsEl.innerHTML = `
        <div class="form-group">
          <label for="field-bus-id">Bus ID</label>
          <input type="text" id="field-bus-id" class="form-control" value="${escapeHtml(defaultId)}" ${isEdit ? "readonly" : "required"} />
        </div>
        <div class="form-group">
          <label for="field-bus-reg">Registration Number</label>
          <input type="text" id="field-bus-reg" class="form-control" placeholder="e.g. KA-01-CB-4050" value="${escapeHtml(bus ? bus.regNumber : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-bus-model">Bus Model</label>
          <input type="text" id="field-bus-model" class="form-control" placeholder="e.g. Tata Starbus Ultra" value="${escapeHtml(bus ? bus.model : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-bus-capacity">Seating Capacity</label>
          <input type="number" id="field-bus-capacity" class="form-control" min="10" max="80" value="${escapeHtml(bus ? bus.capacity : 40)}" required />
        </div>
        <div class="form-group">
          <label for="field-bus-route">Assigned Route</label>
          <select id="field-bus-route" class="form-control">
            <option value="">Unassigned</option>
            ${routeOpts}
          </select>
        </div>
        <div class="form-group">
          <label for="field-bus-status">Bus Status</label>
          <select id="field-bus-status" class="form-control" required>
            <option value="Active" ${!bus || bus.status === "Active" ? "selected" : ""}>Active</option>
            <option value="Maintenance" ${bus && bus.status === "Maintenance" ? "selected" : ""}>Maintenance</option>
          </select>
        </div>
      `;
    } else if (entity === "driver") {
      const driver = isEdit ? state.drivers.find((d) => d.id === recordId) : null;
      const defaultId = isEdit ? driver.id : generateNextId(state.drivers, "DRV");
      modalTitleEl.textContent = isEdit ? `Edit Driver (${driver.id})` : "Add New Driver";

      const busOpts = state.buses
        .map((b) => {
          const selected = driver && driver.assignedBusId === b.id ? "selected" : "";
          return `<option value="${escapeHtml(b.id)}" ${selected}>${escapeHtml(b.regNumber)} (${escapeHtml(b.id)})</option>`;
        })
        .join("");

      modalFieldsEl.innerHTML = `
        <div class="form-group">
          <label for="field-driver-id">Driver ID</label>
          <input type="text" id="field-driver-id" class="form-control" value="${escapeHtml(defaultId)}" ${isEdit ? "readonly" : "required"} />
        </div>
        <div class="form-group">
          <label for="field-driver-name">Driver Name</label>
          <input type="text" id="field-driver-name" class="form-control" placeholder="Full name" value="${escapeHtml(driver ? driver.name : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-driver-phone">Phone Number</label>
          <input type="tel" id="field-driver-phone" class="form-control" placeholder="10-digit mobile number" value="${escapeHtml(driver ? driver.phone : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-driver-licence">Driving Licence Number</label>
          <input type="text" id="field-driver-licence" class="form-control" placeholder="e.g. KA01-20210012345" value="${escapeHtml(driver ? driver.licenceNumber : "")}" required />
        </div>
        <div class="form-group form-group-full">
          <label for="field-driver-bus">Assigned Bus</label>
          <select id="field-driver-bus" class="form-control">
            <option value="">Unassigned</option>
            ${busOpts}
          </select>
        </div>
      `;
    } else if (entity === "route") {
      const route = isEdit ? getRouteById(recordId) : null;
      const defaultId = isEdit ? route.id : generateNextId(state.routes, "RTE");
      modalTitleEl.textContent = isEdit ? `Edit Route (${route.id})` : "Add New Route";

      modalFieldsEl.innerHTML = `
        <div class="form-group">
          <label for="field-route-id">Route ID</label>
          <input type="text" id="field-route-id" class="form-control" value="${escapeHtml(defaultId)}" ${isEdit ? "readonly" : "required"} />
        </div>
        <div class="form-group">
          <label for="field-route-name">Route Name</label>
          <input type="text" id="field-route-name" class="form-control" placeholder="e.g. City Center Express" value="${escapeHtml(route ? route.name : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-route-start">Starting Point</label>
          <input type="text" id="field-route-start" class="form-control" placeholder="Origin stop" value="${escapeHtml(route ? route.startPoint : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-route-dest">Destination</label>
          <input type="text" id="field-route-dest" class="form-control" placeholder="e.g. Main College Campus" value="${escapeHtml(route ? route.destination : "Main College Campus")}" required />
        </div>
        <div class="form-group">
          <label for="field-route-stops">Number of Stops</label>
          <input type="number" id="field-route-stops" class="form-control" min="1" max="50" value="${escapeHtml(route ? route.stops : 5)}" required />
        </div>
        <div class="form-group">
          <label for="field-route-dep">Departure Time</label>
          <input type="time" id="field-route-dep" class="form-control" value="${escapeHtml(route ? route.departureTime : "07:30")}" required />
        </div>
        <div class="form-group">
          <label for="field-route-arr">Arrival Time</label>
          <input type="time" id="field-route-arr" class="form-control" value="${escapeHtml(route ? route.arrivalTime : "08:30")}" required />
        </div>
      `;
    } else if (entity === "student") {
      const student = isEdit ? state.students.find((s) => s.id === recordId) : null;
      const defaultId = isEdit ? student.id : generateNextId(state.students, "STU");
      modalTitleEl.textContent = isEdit ? `Edit Student (${student.id})` : "Register Student";

      const routeOpts = state.routes
        .map((r) => {
          const selected = student && student.assignedRouteId === r.id ? "selected" : "";
          return `<option value="${escapeHtml(r.id)}" ${selected}>${escapeHtml(r.name)} (${escapeHtml(r.id)})</option>`;
        })
        .join("");

      const departments = ["CSE", "ECE", "EEE", "IT", "MECH", "CIVIL"];
      const deptOpts = departments
        .map((d) => `<option value="${d}" ${student && student.department === d ? "selected" : ""}>${d}</option>`)
        .join("");

      const years = ["1st Year", "2nd Year", "3rd Year", "4th Year"];
      const yearOpts = years
        .map((y) => `<option value="${y}" ${student && student.year === y ? "selected" : ""}>${y}</option>`)
        .join("");

      const currentBusText = student && student.assignedBusId ? formatBusLabel(student.assignedBusId) : "Unassigned";

      modalFieldsEl.innerHTML = `
        <div class="form-group">
          <label for="field-student-id">Student ID</label>
          <input type="text" id="field-student-id" class="form-control" value="${escapeHtml(defaultId)}" ${isEdit ? "readonly" : "required"} />
        </div>
        <div class="form-group">
          <label for="field-student-name">Student Name</label>
          <input type="text" id="field-student-name" class="form-control" placeholder="Full name" value="${escapeHtml(student ? student.name : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-student-reg">Register Number</label>
          <input type="text" id="field-student-reg" class="form-control" placeholder="e.g. 2025CSE050" value="${escapeHtml(student ? student.regNumber : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-student-dept">Department</label>
          <select id="field-student-dept" class="form-control" required>
            ${deptOpts}
          </select>
        </div>
        <div class="form-group">
          <label for="field-student-year">Year of Study</label>
          <select id="field-student-year" class="form-control" required>
            ${yearOpts}
          </select>
        </div>
        <div class="form-group">
          <label for="field-student-phone">Phone Number</label>
          <input type="tel" id="field-student-phone" class="form-control" placeholder="10-digit mobile number" value="${escapeHtml(student ? student.phone : "")}" required />
        </div>
        <div class="form-group">
          <label for="field-student-route">Assigned Route</label>
          <select id="field-student-route" class="form-control">
            <option value="">Unassigned (Not using transport)</option>
            ${routeOpts}
          </select>
        </div>
        <div class="form-group">
          <label for="field-student-bus">Assigned Bus</label>
          <input type="text" id="field-student-bus" class="form-control" value="${escapeHtml(currentBusText)}" readonly />
          <span class="form-hint">Auto-linked from the selected route's active bus.</span>
        </div>
      `;

      // Sync Assigned Bus preview when Route changes
      const routeSelect = document.getElementById("field-student-route");
      const busInput = document.getElementById("field-student-bus");
      routeSelect.addEventListener("change", () => {
        const bus = getBusByRouteId(routeSelect.value);
        busInput.value = bus ? `${bus.regNumber} (${bus.id})` : routeSelect.value ? "No bus assigned to route" : "Unassigned";
      });
    }

    recordModal.classList.remove("hidden");
  }

  // Modal Form Submit Handler
  modalForm.addEventListener("submit", (e) => {
    e.preventDefault();
    if (!activeModalContext) return;

    const { entity, mode, id } = activeModalContext;
    const isEdit = mode === "edit";

    if (entity === "bus") {
      const busId = document.getElementById("field-bus-id").value.trim().toUpperCase();
      const regNumber = document.getElementById("field-bus-reg").value.trim().toUpperCase();
      const model = document.getElementById("field-bus-model").value.trim();
      const capacity = parseInt(document.getElementById("field-bus-capacity").value, 10);
      const assignedRouteId = document.getElementById("field-bus-route").value;
      const status = document.getElementById("field-bus-status").value;

      if (!busId || !regNumber || !model || Number.isNaN(capacity)) {
        return showModalError("Please fill in all required bus fields.");
      }
      if (capacity < 10 || capacity > 80) {
        return showModalError("Seating capacity must be between 10 and 80.");
      }
      if (!isEdit && state.buses.some((b) => b.id.toUpperCase() === busId)) {
        return showModalError(`Bus ID "${busId}" already exists.`);
      }
      if (state.buses.some((b) => b.id !== id && b.regNumber.toUpperCase() === regNumber)) {
        return showModalError(`Registration Number "${regNumber}" is already registered.`);
      }
      if (status === "Maintenance" && assignedRouteId) {
        return showModalError("A bus in Maintenance status cannot be assigned to a route.");
      }
      if (assignedRouteId) {
        const conflictingBus = state.buses.find(
          (b) => b.id !== id && b.assignedRouteId === assignedRouteId
        );
        if (conflictingBus) {
          return showModalError(
            `Route ${assignedRouteId} is already served by bus ${conflictingBus.regNumber}.`
          );
        }
      }

      const record = { id: busId, regNumber, model, capacity, assignedRouteId, status };

      if (isEdit) {
        const index = state.buses.findIndex((b) => b.id === id);
        if (index !== -1) state.buses[index] = record;
        // Keep students' assignedBusId synced if route changed or cleared
        state.students.forEach((student) => {
          if (student.assignedBusId === id && student.assignedRouteId !== assignedRouteId) {
            student.assignedBusId = "";
          }
          if (assignedRouteId && student.assignedRouteId === assignedRouteId) {
            student.assignedBusId = id;
          }
        });
      } else {
        state.buses.push(record);
        if (assignedRouteId) {
          state.students.forEach((student) => {
            if (student.assignedRouteId === assignedRouteId && !student.assignedBusId) {
              student.assignedBusId = busId;
            }
          });
        }
      }

      saveState();
      closeRecordModal();
      renderAll();
      showAlert(`Bus ${regNumber} ${isEdit ? "updated" : "added"} successfully.`, "success");
    } else if (entity === "driver") {
      const driverId = document.getElementById("field-driver-id").value.trim().toUpperCase();
      const name = document.getElementById("field-driver-name").value.trim();
      const phone = document.getElementById("field-driver-phone").value.trim();
      const licenceNumber = document.getElementById("field-driver-licence").value.trim().toUpperCase();
      const assignedBusId = document.getElementById("field-driver-bus").value;

      if (!driverId || !name || !phone || !licenceNumber) {
        return showModalError("Please fill in all required driver fields.");
      }
      if (!isValidPhone(phone)) {
        return showModalError("Please enter a valid 10-digit phone number.");
      }
      if (!isEdit && state.drivers.some((d) => d.id.toUpperCase() === driverId)) {
        return showModalError(`Driver ID "${driverId}" already exists.`);
      }
      if (state.drivers.some((d) => d.id !== id && d.licenceNumber.toUpperCase() === licenceNumber)) {
        return showModalError(`Driving Licence "${licenceNumber}" is already registered.`);
      }
      if (assignedBusId) {
        const existingDriver = state.drivers.find(
          (d) => d.id !== id && d.assignedBusId === assignedBusId
        );
        if (existingDriver) {
          return showModalError(
            `Bus ${assignedBusId} is already assigned to driver ${existingDriver.name}.`
          );
        }
      }

      const record = { id: driverId, name, phone, licenceNumber, assignedBusId };
      if (isEdit) {
        const index = state.drivers.findIndex((d) => d.id === id);
        if (index !== -1) state.drivers[index] = record;
      } else {
        state.drivers.push(record);
      }

      saveState();
      closeRecordModal();
      renderAll();
      showAlert(`Driver ${name} ${isEdit ? "updated" : "added"} successfully.`, "success");
    } else if (entity === "route") {
      const routeId = document.getElementById("field-route-id").value.trim().toUpperCase();
      const name = document.getElementById("field-route-name").value.trim();
      const startPoint = document.getElementById("field-route-start").value.trim();
      const destination = document.getElementById("field-route-dest").value.trim();
      const stops = parseInt(document.getElementById("field-route-stops").value, 10);
      const departureTime = document.getElementById("field-route-dep").value;
      const arrivalTime = document.getElementById("field-route-arr").value;

      if (!routeId || !name || !startPoint || !destination || Number.isNaN(stops) || !departureTime || !arrivalTime) {
        return showModalError("Please fill in all required route fields.");
      }
      if (startPoint.toLowerCase() === destination.toLowerCase()) {
        return showModalError("Starting point and destination must be different.");
      }
      if (stops < 1 || stops > 50) {
        return showModalError("Number of stops must be between 1 and 50.");
      }
      if (arrivalTime <= departureTime) {
        return showModalError("Arrival time must be later than departure time.");
      }
      if (!isEdit && state.routes.some((r) => r.id.toUpperCase() === routeId)) {
        return showModalError(`Route ID "${routeId}" already exists.`);
      }
      if (state.routes.some((r) => r.id !== id && r.name.toLowerCase() === name.toLowerCase())) {
        return showModalError(`Route name "${name}" already exists.`);
      }

      const record = { id: routeId, name, startPoint, destination, stops, departureTime, arrivalTime };
      if (isEdit) {
        const index = state.routes.findIndex((r) => r.id === id);
        if (index !== -1) state.routes[index] = record;
      } else {
        state.routes.push(record);
      }

      saveState();
      closeRecordModal();
      renderAll();
      showAlert(`Route "${name}" ${isEdit ? "updated" : "added"} successfully.`, "success");
    } else if (entity === "student") {
      const studentId = document.getElementById("field-student-id").value.trim().toUpperCase();
      const name = document.getElementById("field-student-name").value.trim();
      const regNumber = document.getElementById("field-student-reg").value.trim().toUpperCase();
      const department = document.getElementById("field-student-dept").value;
      const year = document.getElementById("field-student-year").value;
      const phone = document.getElementById("field-student-phone").value.trim();
      const assignedRouteId = document.getElementById("field-student-route").value;

      if (!studentId || !name || !regNumber || !department || !year || !phone) {
        return showModalError("Please fill in all required student fields.");
      }
      if (!isValidPhone(phone)) {
        return showModalError("Please enter a valid 10-digit phone number.");
      }
      if (!isEdit && state.students.some((s) => s.id.toUpperCase() === studentId)) {
        return showModalError(`Student ID "${studentId}" already exists.`);
      }
      if (state.students.some((s) => s.id !== id && s.regNumber.toUpperCase() === regNumber)) {
        return showModalError(`Register Number "${regNumber}" is already registered.`);
      }

      const routeBus = assignedRouteId ? getBusByRouteId(assignedRouteId) : null;
      const assignedBusId = routeBus && routeBus.status === "Active" ? routeBus.id : "";

      if (routeBus && routeBus.status === "Active") {
        const currentOccupancy = state.students.filter(
          (s) => s.id !== id && s.assignedBusId === routeBus.id
        ).length;
        if (currentOccupancy >= routeBus.capacity) {
          return showModalError(
            `Bus ${routeBus.regNumber} on this route has reached its maximum capacity of ${routeBus.capacity}.`
          );
        }
      }

      const record = {
        id: studentId,
        name,
        regNumber,
        department,
        year,
        phone,
        assignedRouteId,
        assignedBusId
      };

      if (isEdit) {
        const index = state.students.findIndex((s) => s.id === id);
        if (index !== -1) state.students[index] = record;
      } else {
        state.students.push(record);
      }

      saveState();
      closeRecordModal();
      renderAll();
      showAlert(`Student ${name} ${isEdit ? "updated" : "registered"} successfully.`, "success");
    }
  });

  // Add New Buttons
  document.getElementById("add-bus-btn").addEventListener("click", () => openRecordModal("bus", "add"));
  document.getElementById("add-driver-btn").addEventListener("click", () => openRecordModal("driver", "add"));
  document.getElementById("add-route-btn").addEventListener("click", () => openRecordModal("route", "add"));
  document.getElementById("add-student-btn").addEventListener("click", () => openRecordModal("student", "add"));

  /* ==========================================================================
     9. Table Row Action Delegation (Edit, Delete, Unassign)
     ========================================================================== */
  document.querySelector(".main-content").addEventListener("click", (e) => {
    const actionBtn = e.target.closest("button[data-action]");
    if (!actionBtn) return;

    const { action, id } = actionBtn.dataset;

    if (action === "edit-bus") {
      openRecordModal("bus", "edit", id);
    } else if (action === "delete-bus") {
      const bus = getBusById(id);
      if (!bus) return;
      openConfirmModal({
        title: "Delete Bus",
        message: `Are you sure you want to delete bus ${bus.regNumber} (${bus.id})? Any linked driver or student bus assignments will be cleared.`,
        confirmText: "Delete",
        onConfirm: () => {
          state.buses = state.buses.filter((b) => b.id !== id);
          state.drivers.forEach((d) => {
            if (d.assignedBusId === id) d.assignedBusId = "";
          });
          state.students.forEach((s) => {
            if (s.assignedBusId === id) s.assignedBusId = "";
          });
          saveState();
          renderAll();
          showAlert(`Bus ${bus.regNumber} deleted.`, "success");
        }
      });
    } else if (action === "edit-driver") {
      openRecordModal("driver", "edit", id);
    } else if (action === "delete-driver") {
      const driver = state.drivers.find((d) => d.id === id);
      if (!driver) return;
      openConfirmModal({
        title: "Delete Driver",
        message: `Are you sure you want to delete driver ${driver.name} (${driver.id})?`,
        confirmText: "Delete",
        onConfirm: () => {
          state.drivers = state.drivers.filter((d) => d.id !== id);
          saveState();
          renderAll();
          showAlert(`Driver ${driver.name} deleted.`, "success");
        }
      });
    } else if (action === "edit-route") {
      openRecordModal("route", "edit", id);
    } else if (action === "delete-route") {
      const route = getRouteById(id);
      if (!route) return;
      openConfirmModal({
        title: "Delete Route",
        message: `Are you sure you want to delete route "${route.name}" (${route.id})? Linked buses and students will become unassigned.`,
        confirmText: "Delete",
        onConfirm: () => {
          state.routes = state.routes.filter((r) => r.id !== id);
          state.buses.forEach((b) => {
            if (b.assignedRouteId === id) b.assignedRouteId = "";
          });
          state.students.forEach((s) => {
            if (s.assignedRouteId === id) {
              s.assignedRouteId = "";
              s.assignedBusId = "";
            }
          });
          saveState();
          renderAll();
          showAlert(`Route "${route.name}" deleted.`, "success");
        }
      });
    } else if (action === "edit-student") {
      openRecordModal("student", "edit", id);
    } else if (action === "delete-student") {
      const student = state.students.find((s) => s.id === id);
      if (!student) return;
      openConfirmModal({
        title: "Delete Student",
        message: `Are you sure you want to delete student ${student.name} (${student.regNumber})?`,
        confirmText: "Delete",
        onConfirm: () => {
          state.students = state.students.filter((s) => s.id !== id);
          saveState();
          renderAll();
          showAlert(`Student ${student.name} deleted.`, "success");
        }
      });
    } else if (action === "unassign-bus") {
      const bus = getBusById(id);
      if (!bus) return;
      openConfirmModal({
        title: "Unassign Bus",
        message: `Unassign bus ${bus.regNumber} from route ${bus.assignedRouteId}? Students on this route will remain enrolled on the route without a bus until a new bus is assigned.`,
        confirmText: "Unassign",
        onConfirm: () => {
          bus.assignedRouteId = "";
          state.students.forEach((s) => {
            if (s.assignedBusId === id) s.assignedBusId = "";
          });
          saveState();
          renderAll();
          showAlert(`Bus ${bus.regNumber} unassigned from its route.`, "success");
        }
      });
    } else if (action === "unassign-driver") {
      const driver = state.drivers.find((d) => d.id === id);
      if (!driver) return;
      openConfirmModal({
        title: "Unassign Driver",
        message: `Unassign driver ${driver.name} from bus ${driver.assignedBusId}?`,
        confirmText: "Unassign",
        onConfirm: () => {
          driver.assignedBusId = "";
          saveState();
          renderAll();
          showAlert(`Driver ${driver.name} unassigned.`, "success");
        }
      });
    } else if (action === "unassign-student") {
      const student = state.students.find((s) => s.id === id);
      if (!student) return;
      openConfirmModal({
        title: "Unassign Student",
        message: `Remove transport allocation for ${student.name} (${student.regNumber})?`,
        confirmText: "Unassign",
        onConfirm: () => {
          student.assignedRouteId = "";
          student.assignedBusId = "";
          saveState();
          renderAll();
          showAlert(`Transport allocation removed for ${student.name}.`, "success");
        }
      });
    }
  });

  /* ==========================================================================
     10. Transport Allocation Form Handlers (With Conflict Prevention)
     ========================================================================== */
  // A. Assign Bus to Route
  document.getElementById("alloc-bus-route-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const busId = document.getElementById("alloc-bus-select").value;
    const routeId = document.getElementById("alloc-route-for-bus").value;

    if (!busId || !routeId) {
      return showAlert("Please select both a bus and a route.", "error");
    }

    const bus = getBusById(busId);
    const route = getRouteById(routeId);

    if (!bus || !route) {
      return showAlert("Selected bus or route was not found.", "error");
    }
    if (bus.status === "Maintenance") {
      return showAlert(
        `Invalid allocation: Bus ${bus.regNumber} is under Maintenance and cannot be assigned.`,
        "error"
      );
    }
    if (bus.assignedRouteId) {
      const currentRoute = getRouteById(bus.assignedRouteId);
      const currentName = currentRoute ? currentRoute.name : bus.assignedRouteId;
      return showAlert(
        `Invalid allocation: Bus ${bus.regNumber} is already assigned to "${currentName}". Unassign it first.`,
        "error"
      );
    }

    const existingRouteBus = getBusByRouteId(routeId);
    if (existingRouteBus) {
      return showAlert(
        `Invalid allocation: Route "${route.name}" already has bus ${existingRouteBus.regNumber} assigned.`,
        "error"
      );
    }

    bus.assignedRouteId = routeId;
    // Automatically link students already waiting on this route
    state.students.forEach((student) => {
      if (student.assignedRouteId === routeId && !student.assignedBusId) {
        student.assignedBusId = bus.id;
      }
    });

    saveState();
    renderAll();
    showAlert(`Bus ${bus.regNumber} assigned to "${route.name}".`, "success");
  });

  // B. Assign Driver to Bus
  document.getElementById("alloc-driver-bus-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const driverId = document.getElementById("alloc-driver-select").value;
    const busId = document.getElementById("alloc-bus-for-driver").value;

    if (!driverId || !busId) {
      return showAlert("Please select both a driver and a bus.", "error");
    }

    const driver = state.drivers.find((d) => d.id === driverId);
    const bus = getBusById(busId);

    if (!driver || !bus) {
      return showAlert("Selected driver or bus was not found.", "error");
    }
    if (driver.assignedBusId) {
      return showAlert(
        `Invalid allocation: Driver ${driver.name} is already assigned to bus ${formatBusLabel(driver.assignedBusId)}.`,
        "error"
      );
    }

    const existingBusDriver = getDriverByBusId(busId);
    if (existingBusDriver) {
      return showAlert(
        `Invalid allocation: Bus ${bus.regNumber} already has driver ${existingBusDriver.name} assigned.`,
        "error"
      );
    }

    driver.assignedBusId = busId;
    saveState();
    renderAll();
    showAlert(`Driver ${driver.name} assigned to bus ${bus.regNumber}.`, "success");
  });

  // C. Assign Student to Route
  document.getElementById("alloc-student-route-form").addEventListener("submit", (e) => {
    e.preventDefault();
    const studentId = document.getElementById("alloc-student-select").value;
    const routeId = document.getElementById("alloc-route-for-student").value;

    if (!studentId || !routeId) {
      return showAlert("Please select both a student and a route.", "error");
    }

    const student = state.students.find((s) => s.id === studentId);
    const route = getRouteById(routeId);

    if (!student || !route) {
      return showAlert("Selected student or route was not found.", "error");
    }
    if (student.assignedRouteId) {
      return showAlert(
        `Invalid allocation: ${student.name} is already assigned to ${formatRouteName(student.assignedRouteId)}.`,
        "error"
      );
    }

    const bus = getBusByRouteId(routeId);
    if (!bus || bus.status !== "Active") {
      return showAlert(
        `Invalid allocation: Route "${route.name}" does not have an Active bus assigned yet.`,
        "error"
      );
    }

    const occupied = getStudentsCountForBus(bus.id);
    if (occupied >= bus.capacity) {
      return showAlert(
        `Invalid allocation: Bus ${bus.regNumber} is at full capacity (${bus.capacity} seats).`,
        "error"
      );
    }

    student.assignedRouteId = routeId;
    student.assignedBusId = bus.id;
    saveState();
    renderAll();
    showAlert(`${student.name} assigned to "${route.name}" (Bus ${bus.regNumber}).`, "success");
  });

  /* ==========================================================================
     11. Initialize Application
     ========================================================================== */
  state = loadState();
  renderAll();
})();
