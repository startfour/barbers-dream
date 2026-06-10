const CONFIG = {
  webAppUrl:
    "https://script.google.com/macros/s/AKfycbyCOSqxccYmelGxV2AjoYNOkNKmPX0Wx0aniuHNpYVd2iaQKao5yiflTKP_OD_05mVK1g/exec",
  whatsappNumber: "5511999999999",
  whatsappMessage: "Ola, vim pelo site e gostaria de agendar um horario.",
  clientSessionKey: "barberDreamsClientSession",
  adminSessionKey: "barberDreamsAdminSession",
  adminUsername: "admin",
  adminPassword: "admin123",
  openHour: 9,
  closeHour: 20,
  appointmentMinutes: 40,
  daysToShow: 14,
  services: [
    "Corte de cabelo",
    "Barba",
    "Corte + Barba",
    "Sobrancelha",
    "Pigmentacao",
    "Outros servicos"
  ],
  barbers: ["Samir", "Gustavo", "Arthur"]
};

const els = {
  menuButton: document.querySelector("#menuButton"),
  mobileMenu: document.querySelector("#mobileMenu"),
  clientLoginForm: document.querySelector("#clientLoginForm"),
  clientLoginPhoneInput: document.querySelector("#clientLoginPhoneInput"),
  clientLoggedBox: document.querySelector("#clientLoggedBox"),
  clientLoggedName: document.querySelector("#clientLoggedName"),
  clientLoggedPhone: document.querySelector("#clientLoggedPhone"),
  clientLogoutButton: document.querySelector("#clientLogoutButton"),
  bookingTabs: document.querySelectorAll(".booking-tab"),
  bookingViews: document.querySelectorAll(".booking-view"),
  bookingForm: document.querySelector("#bookingForm"),
  clientAppointmentsForm: document.querySelector("#clientAppointmentsForm"),
  clientAppointmentsList: document.querySelector("#clientAppointmentsList"),
  clientAppointmentsPhoneInput: document.querySelector("#clientAppointmentsPhoneInput"),
  cancelForm: document.querySelector("#cancelForm"),
  cancelPhoneInput: document.querySelector("#cancelPhoneInput"),
  cancelTimeSelect: document.querySelector("#cancelTimeSelect"),
  adminLoginForm: document.querySelector("#adminLoginForm"),
  adminDashboard: document.querySelector("#adminDashboard"),
  adminTabs: document.querySelectorAll(".admin-tab"),
  adminViews: document.querySelectorAll(".admin-view"),
  adminList: document.querySelector("#adminList"),
  adminLoginStatus: document.querySelector("#adminLoginStatus"),
  adminDateFilter: document.querySelector("#adminDateFilter"),
  adminBarberFilter: document.querySelector("#adminBarberFilter"),
  adminStatusFilter: document.querySelector("#adminStatusFilter"),
  availabilityBarberSelect: document.querySelector("#availabilityBarberSelect"),
  availabilityDateInput: document.querySelector("#availabilityDateInput"),
  availabilityGrid: document.querySelector("#availabilityGrid"),
  availabilityStatus: document.querySelector("#availabilityStatus"),
  serviceSelect: document.querySelector("#serviceSelect"),
  barberSelect: document.querySelector("#barberSelect"),
  dateInput: document.querySelector("#dateInput"),
  dateGrid: document.querySelector("#dateGrid"),
  dateError: document.querySelector("#dateError"),
  selectedTimeInput: document.querySelector("#selectedTime"),
  timeGrid: document.querySelector("#timeGrid"),
  timeError: document.querySelector("#timeError"),
  whatsappInput: document.querySelector("#whatsappInput"),
  submitButton: document.querySelector("#submitButton"),
  formStatus: document.querySelector("#formStatus"),
  cancelStatus: document.querySelector("#cancelStatus"),
  successModal: document.querySelector("#successModal"),
  closeModal: document.querySelector("#closeModal"),
  whatsappButton: document.querySelector("#whatsappButton")
};

let availabilityRequestId = 0;
let lastRenderedDateList = "";

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function formatPhone(value) {
  const digits = normalizePhone(value).slice(0, 11);

  if (digits.length <= 2) return digits;
  if (digits.length <= 6) return `(${digits.slice(0, 2)}) ${digits.slice(2)}`;
  if (digits.length <= 10) return `(${digits.slice(0, 2)}) ${digits.slice(2, 6)}-${digits.slice(6)}`;
  return `(${digits.slice(0, 2)}) ${digits.slice(2, 7)}-${digits.slice(7)}`;
}

function getClientSession() {
  try {
    return JSON.parse(localStorage.getItem(CONFIG.clientSessionKey)) || null;
  } catch (error) {
    return null;
  }
}

function setClientSession(session) {
  localStorage.setItem(CONFIG.clientSessionKey, JSON.stringify(session));
}

function clearClientSession() {
  localStorage.removeItem(CONFIG.clientSessionKey);
}

function isAdminLoggedIn() {
  return localStorage.getItem(CONFIG.adminSessionKey) === "true";
}

function setStatus(element, message, type = "default") {
  if (!element) return;

  element.textContent = message;
  element.classList.remove("text-zinc-400", "text-red-300", "text-green-300");
  element.classList.add(
    type === "error" ? "text-red-300" : type === "success" ? "text-green-300" : "text-zinc-400"
  );
}

function loadJsonp(action, params = {}) {
  return new Promise((resolve, reject) => {
    const callbackName = `bdApi_${Date.now()}_${Math.random().toString(16).slice(2)}`;
    const searchParams = new URLSearchParams({ action, ...params, callback: callbackName });
    const script = document.createElement("script");
    const timeoutId = window.setTimeout(() => {
      cleanup();
      reject(new Error("Tempo limite ao conectar com a planilha."));
    }, 15000);

    function cleanup() {
      window.clearTimeout(timeoutId);
      delete window[callbackName];
      script.remove();
    }

    window[callbackName] = (data) => {
      cleanup();
      resolve(data);
    };

    script.src = `${CONFIG.webAppUrl}?${searchParams.toString()}`;
    script.onerror = () => {
      cleanup();
      reject(new Error("Nao foi possivel conectar com a planilha."));
    };
    document.body.appendChild(script);
  });
}

function toLocalDateValue(date) {
  const timezoneOffset = date.getTimezoneOffset() * 60000;
  return new Date(date.getTime() - timezoneOffset).toISOString().slice(0, 10);
}

function isToday(dateValue) {
  return dateValue === toLocalDateValue(new Date());
}

function timeToMinutes(time) {
  const [hours, minutes] = String(time).split(":").map(Number);
  return hours * 60 + minutes;
}

function currentMinutes() {
  const now = new Date();
  return now.getHours() * 60 + now.getMinutes();
}

function isPastTime(dateValue, time) {
  return isToday(dateValue) && timeToMinutes(time) <= currentMinutes();
}

function isPastDate(dateValue) {
  return dateValue < toLocalDateValue(new Date());
}

function isSunday(dateValue) {
  return new Date(`${dateValue}T12:00:00`).getDay() === 0;
}

function generateTimeSlots() {
  const slots = [];
  const start = CONFIG.openHour * 60;
  const lastStart = CONFIG.closeHour * 60 - CONFIG.appointmentMinutes;

  for (let minutes = start; minutes <= lastStart; minutes += CONFIG.appointmentMinutes) {
    const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minute = String(minutes % 60).padStart(2, "0");
    slots.push(`${hour}:${minute}`);
  }

  return slots;
}

const timeSlots = generateTimeSlots();

function hasFutureTime(dateValue) {
  return !isToday(dateValue) || timeSlots.some((time) => !isPastTime(dateValue, time));
}

function getAvailableDates(total = CONFIG.daysToShow) {
  const dates = [];
  const cursor = new Date();

  while (dates.length < total) {
    const value = toLocalDateValue(cursor);
    if (!isSunday(value) && hasFutureTime(value)) dates.push(new Date(cursor));
    cursor.setDate(cursor.getDate() + 1);
  }

  return dates;
}

function getDateLabel(date) {
  const weekday = date.toLocaleDateString("pt-BR", { weekday: "short" }).replace(".", "");
  const day = date.toLocaleDateString("pt-BR", { day: "2-digit", month: "2-digit" });
  return { weekday: weekday.charAt(0).toUpperCase() + weekday.slice(1), day };
}

function populateSelect(select, options, placeholder) {
  if (!select) return;

  select.innerHTML = "";
  select.append(new Option(placeholder, ""));
  options.forEach((option) => select.append(new Option(option, option)));
}

function renderDateButtons() {
  if (!els.dateGrid || !els.dateInput) return;

  const previousDate = els.dateInput.value;
  const dates = getAvailableDates();
  const nextDateList = dates.map(toLocalDateValue).join(",");

  if (nextDateList === lastRenderedDateList && els.dateGrid.children.length) {
    refreshAvailability();
    return;
  }

  lastRenderedDateList = nextDateList;
  els.dateGrid.innerHTML = "";

  dates.forEach((date, index) => {
    const value = toLocalDateValue(date);
    const label = getDateLabel(date);
    const button = document.createElement("button");

    button.type = "button";
    button.className = "date-btn";
    button.dataset.date = value;
    button.innerHTML = `<span>${label.weekday}</span><strong>${label.day}</strong>`;
    button.addEventListener("click", () => selectDate(value));
    els.dateGrid.append(button);

    if ((previousDate && previousDate === value) || (!previousDate && index === 0)) selectDate(value);
  });

  if (previousDate && !dates.some((date) => toLocalDateValue(date) === previousDate)) {
    selectDate(toLocalDateValue(dates[0]));
  }
}

function selectDate(date) {
  els.dateInput.value = date;
  els.dateError?.classList.add("hidden");
  document.querySelectorAll(".date-btn").forEach((button) => {
    button.classList.toggle("is-selected", button.dataset.date === date);
  });
  resetSelectedTime();
  refreshAvailability();
}

function resetSelectedTime() {
  if (els.selectedTimeInput) els.selectedTimeInput.value = "";
  document.querySelectorAll(".time-btn.is-selected").forEach((button) => {
    button.classList.remove("is-selected");
  });
}

function setTimeLoading(isLoading) {
  document.querySelectorAll(".time-btn").forEach((button) => {
    button.disabled = isLoading || button.classList.contains("is-unavailable");
    button.classList.toggle("is-loading", isLoading);
  });
}

async function refreshAvailability() {
  if (!els.timeGrid) return;

  const date = els.dateInput?.value;
  const barber = els.barberSelect?.value;
  const requestId = availabilityRequestId + 1;
  availabilityRequestId = requestId;
  els.timeGrid.innerHTML = "";
  resetSelectedTime();

  timeSlots.forEach((time) => {
    if (!date || isPastTime(date, time)) return;
    const button = document.createElement("button");
    button.type = "button";
    button.className = "time-btn";
    button.dataset.time = time;
    button.disabled = !barber;
    button.textContent = time;
    button.addEventListener("click", () => {
      if (button.disabled) return;
      resetSelectedTime();
      button.classList.add("is-selected");
      els.selectedTimeInput.value = time;
      els.timeError?.classList.add("hidden");
    });
    els.timeGrid.append(button);
  });

  if (!barber) {
    setStatus(els.formStatus, "Escolha um barbeiro para liberar os horarios.", "default");
    return;
  }

  try {
    setTimeLoading(true);
    setStatus(els.formStatus, "Verificando horarios na planilha...", "default");
    const data = await loadJsonp("getAvailability", { date, barber });

    if (requestId !== availabilityRequestId) return;
    if (!data.ok || !Array.isArray(data.unavailableTimes)) {
      throw new Error(data.message || "A rota getAvailability ainda nao esta publicada no Apps Script.");
    }

    const unavailableTimes = Array.isArray(data.unavailableTimes) ? data.unavailableTimes : [];
    document.querySelectorAll(".time-btn").forEach((button) => {
      const booked = unavailableTimes.includes(button.dataset.time);
      button.disabled = booked;
      button.classList.toggle("is-unavailable", booked);
      button.textContent = booked ? `${button.dataset.time} ocupado` : button.dataset.time;
    });

    const hasAvailable = Boolean(els.timeGrid.querySelector(".time-btn:not(:disabled)"));
    setStatus(
      els.formStatus,
      hasAvailable ? "Escolha um horario disponivel." : "Nenhum horario disponivel para esse dia.",
      hasAvailable ? "default" : "error"
    );
  } catch (error) {
    console.error(error);
    setStatus(els.formStatus, "Nao consegui consultar a planilha. Reimplante o Apps Script e tente novamente.", "error");
  } finally {
    if (requestId === availabilityRequestId) setTimeLoading(false);
  }
}

function buildAppointment(formData) {
  const session = getClientSession();
  return {
    id: `BD-${Date.now()}`,
    name: String(formData.get("clientName") || session?.name || "").trim(),
    phone: normalizePhone(formData.get("phone") || session?.phone || ""),
    service: String(formData.get("service") || "").trim(),
    barber: String(formData.get("barber") || "").trim(),
    date: String(formData.get("date") || "").trim(),
    time: String(formData.get("time") || "").trim(),
    notes: String(formData.get("notes") || "").trim()
  };
}

function validateAppointment(appointment) {
  if (!appointment.name || !appointment.phone || !appointment.service || !appointment.barber || !appointment.date || !appointment.time) {
    return "Preencha todos os campos obrigatorios.";
  }
  if (isPastDate(appointment.date) || isSunday(appointment.date) || isPastTime(appointment.date, appointment.time)) {
    return "Escolha uma data e horario disponiveis.";
  }
  return "";
}

function setSubmitting(isSubmitting) {
  if (!els.submitButton) return;
  els.submitButton.disabled = isSubmitting;
  els.submitButton.classList.toggle("opacity-70", isSubmitting);
  els.submitButton.classList.toggle("cursor-not-allowed", isSubmitting);
  els.submitButton.textContent = isSubmitting ? "Confirmando..." : "Confirmar Agendamento";
}

function applyClientSession() {
  const session = getClientSession();

  els.clientLoginForm?.classList.toggle("hidden", Boolean(session));
  els.clientLoggedBox?.classList.toggle("hidden", !session);

  if (session) {
    if (els.clientLoggedName) els.clientLoggedName.textContent = session.name;
    if (els.clientLoggedPhone) els.clientLoggedPhone.textContent = formatPhone(session.phone);
    const nameField = els.bookingForm?.querySelector('[name="clientName"]');
    const phoneField = els.bookingForm?.querySelector('[name="phone"]');
    if (nameField) nameField.value = session.name;
    if (phoneField) phoneField.value = formatPhone(session.phone);
    if (els.clientAppointmentsPhoneInput) els.clientAppointmentsPhoneInput.value = formatPhone(session.phone);
  }
}

function openSuccessModal(message = "Agendamento realizado com sucesso!") {
  if (!els.successModal) return;
  const title = els.successModal.querySelector("#modalTitle");
  const description = els.successModal.querySelector("p");
  if (title) title.textContent = message;
  if (description) description.textContent = "Obrigado. Seu horario esta registrado na Barber of Dreams.";
  els.successModal.classList.remove("hidden");
  els.successModal.classList.add("flex");
  document.body.classList.add("modal-open");
}

function closeSuccessModal() {
  els.successModal?.classList.add("hidden");
  els.successModal?.classList.remove("flex");
  document.body.classList.remove("modal-open");
}

function formatDate(dateValue) {
  if (!dateValue) return "";
  return new Date(`${dateValue}T12:00:00`).toLocaleDateString("pt-BR");
}

function escapeHtml(value) {
  return String(value || "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#039;");
}

function renderBookingCards(bookings, mode = "client") {
  if (!bookings.length) return '<p class="empty-state">Nenhum agendamento encontrado.</p>';

  return bookings
    .map((booking) => {
      const cancelled = booking.status === "Cancelado";
      const cancelClass = mode === "admin" ? "admin-cancel" : "client-cancel";
      return `
        <article class="${mode === "admin" ? "admin-card" : "client-appointment-card"}">
          <div>
            <span class="status-pill ${cancelled ? "is-cancelled" : ""}">${escapeHtml(booking.status)}</span>
            <h4>${formatDate(booking.date)} as ${escapeHtml(booking.time)}</h4>
            <p>${escapeHtml(booking.service)} com ${escapeHtml(booking.barber)}</p>
          </div>
          <dl>
            ${mode === "admin" ? `<div><dt>Cliente</dt><dd>${escapeHtml(booking.name)}</dd></div>` : ""}
            ${mode === "admin" ? `<div><dt>WhatsApp</dt><dd>${escapeHtml(formatPhone(booking.phone))}</dd></div>` : ""}
            <div><dt>Observacao</dt><dd>${escapeHtml(booking.notes || "Sem observacao")}</dd></div>
            ${mode === "admin" ? `<div><dt>Criado em</dt><dd>${escapeHtml(booking.createdAt || "")}</dd></div>` : ""}
            ${mode === "admin" ? `<div><dt>Cancelado em</dt><dd>${escapeHtml(booking.cancelledAt || "")}</dd></div>` : ""}
            ${mode === "admin" ? `<div><dt>Cancelado por</dt><dd>${escapeHtml(booking.cancelledBy || "")}</dd></div>` : ""}
          </dl>
          ${!cancelled ? `<button type="button" class="secondary-button ${cancelClass}" data-id="${escapeHtml(booking.id)}">Cancelar agendamento</button>` : ""}
        </article>
      `;
    })
    .join("");
}

async function renderClientAppointments(phone = getClientSession()?.phone) {
  if (!els.clientAppointmentsList) return;

  const phoneDigits = normalizePhone(phone);
  if (!phoneDigits) {
    els.clientAppointmentsList.innerHTML = '<p class="empty-state">Faça login ou informe seu WhatsApp para ver seus agendamentos.</p>';
    return;
  }

  els.clientAppointmentsList.innerHTML = '<p class="empty-state">Buscando agendamentos...</p>';

  try {
    const data = await loadJsonp("getBookingsByPhone", { phone: phoneDigits });
    if (!data.ok || !Array.isArray(data.bookings)) {
      throw new Error(data.message || "A rota getBookingsByPhone ainda nao esta publicada no Apps Script.");
    }
    els.clientAppointmentsList.innerHTML = renderBookingCards(data.bookings || [], "client");
  } catch (error) {
    console.error(error);
    els.clientAppointmentsList.innerHTML = '<p class="empty-state">Nao consegui carregar a planilha agora.</p>';
  }
}

async function renderAdminList() {
  if (!els.adminList || !isAdminLoggedIn()) return;

  els.adminList.innerHTML = '<p class="empty-state">Carregando agendamentos...</p>';

  try {
    const data = await loadJsonp("getAdminBookings", {
      date: els.adminDateFilter?.value || "",
      barber: els.adminBarberFilter?.value || "",
      status: els.adminStatusFilter?.value || ""
    });

    if (!data.ok || !Array.isArray(data.bookings)) {
      throw new Error(data.message || "A rota getAdminBookings ainda nao esta publicada no Apps Script.");
    }
    els.adminList.innerHTML = renderBookingCards(data.bookings || [], "admin");
  } catch (error) {
    console.error(error);
    els.adminList.innerHTML = '<p class="empty-state">Nao consegui carregar a planilha agora.</p>';
  }
}

function showAdminPanel(panelId) {
  els.adminTabs.forEach((tab) => {
    tab.classList.toggle("is-active", tab.dataset.adminPanel === panelId);
  });
  els.adminViews.forEach((view) => {
    view.classList.toggle("is-active", view.id === panelId);
  });

  if (panelId === "adminBookingsPanel") renderAdminList();
  if (panelId === "adminAvailabilityPanel") renderAdminDaySchedule();
}

async function renderAdminDaySchedule() {
  if (!els.availabilityGrid || !isAdminLoggedIn()) return;

  const barber = els.availabilityBarberSelect?.value;
  const date = els.availabilityDateInput?.value;

  if (!barber || !date) {
    els.availabilityGrid.innerHTML = '<p class="empty-state">Escolha barbeiro e data para controlar a disponibilidade.</p>';
    return;
  }

  els.availabilityGrid.innerHTML = '<p class="empty-state">Carregando horários...</p>';

  try {
    const data = await loadJsonp("getAdminDaySchedule", { barber, date });
    if (!data.ok || !Array.isArray(data.slots)) {
      throw new Error("Reimplante o Apps Script: a rota getAdminDaySchedule ainda nao esta publicada.");
    }

    els.availabilityGrid.innerHTML = data.slots
      .map((slot) => {
        const statusClass =
          slot.status === "Ocupado"
            ? "is-occupied"
            : slot.status === "Indisponível"
              ? "is-blocked"
              : "is-free";
        const actionLabel = slot.status === "Indisponível" ? "Liberar" : "Bloquear";

        return `
          <article class="availability-slot ${statusClass}">
            <div>
              <strong>${escapeHtml(slot.time)}</strong>
              <span>${escapeHtml(slot.status)}</span>
              ${slot.clientName ? `<p>${escapeHtml(slot.clientName)} - ${escapeHtml(slot.service || "")}</p>` : ""}
            </div>
            ${
              slot.status === "Ocupado"
                ? '<button type="button" class="secondary-button" disabled>Ocupado</button>'
                : `<button type="button" class="secondary-button availability-toggle" data-time="${escapeHtml(slot.time)}" data-next-status="${slot.status === "Indisponível" ? "Disponível" : "Indisponível"}">${actionLabel}</button>`
            }
          </article>
        `;
      })
      .join("");

    setStatus(els.availabilityStatus, "Clique em Bloquear ou Liberar para ajustar a agenda.", "default");
  } catch (error) {
    console.error(error);
    els.availabilityGrid.innerHTML = '<p class="empty-state">Nao consegui carregar a disponibilidade agora.</p>';
    setStatus(els.availabilityStatus, error.message || "Erro ao carregar disponibilidade.", "error");
  }
}

async function setAdminAvailability(time, status) {
  const barber = els.availabilityBarberSelect?.value;
  const date = els.availabilityDateInput?.value;

  if (!barber || !date || !time) return;

  try {
    setStatus(els.availabilityStatus, "Atualizando disponibilidade...", "default");
    const data = await loadJsonp("setAvailability", { barber, date, time, status });

    if (!data.ok) throw new Error(data.message || "Nao foi possivel atualizar.");

    setStatus(els.availabilityStatus, data.message || "Disponibilidade atualizada.", "success");
    await renderAdminDaySchedule();
    await refreshAvailability();
  } catch (error) {
    console.error(error);
    setStatus(els.availabilityStatus, error.message || "Nao foi possivel atualizar.", "error");
  }
}

async function cancelBooking(id, phone = "") {
  const ok = window.confirm("Tem certeza que deseja cancelar este agendamento?");
  if (!ok) return null;

  const data = await loadJsonp("cancelBooking", { id, phone: normalizePhone(phone) });
  return data;
}

async function adminCancelBooking(id) {
  const ok = window.confirm("Cancelar este agendamento manualmente?");
  if (!ok) return null;

  return loadJsonp("adminCancelBooking", { id });
}

function showPanel(panelId) {
  els.bookingTabs.forEach((tab) => tab.classList.toggle("is-active", tab.dataset.panel === panelId));
  els.bookingViews.forEach((view) => view.classList.toggle("is-active", view.id === panelId));

  if (panelId === "clientAppointmentsPanel") renderClientAppointments();
  if (panelId === "adminPanel" && isAdminLoggedIn()) {
    renderAdminList();
    renderAdminDaySchedule();
  }
}

function toggleMobileMenu(forceOpen) {
  if (!els.menuButton || !els.mobileMenu) return;
  const isOpen = typeof forceOpen === "boolean" ? forceOpen : els.menuButton.getAttribute("aria-expanded") !== "true";
  els.menuButton.setAttribute("aria-expanded", String(isOpen));
  els.mobileMenu.classList.toggle("pointer-events-none", !isOpen);
  els.mobileMenu.classList.toggle("scale-95", !isOpen);
  els.mobileMenu.classList.toggle("opacity-0", !isOpen);
  els.mobileMenu.classList.toggle("scale-100", isOpen);
  els.mobileMenu.classList.toggle("opacity-100", isOpen);
}

function initWhatsApp() {
  if (!els.whatsappButton) return;
  els.whatsappButton.href = `https://wa.me/${CONFIG.whatsappNumber}?text=${encodeURIComponent(CONFIG.whatsappMessage)}`;
}

function initAdminSession() {
  if (!isAdminLoggedIn()) return;
  els.adminLoginForm?.classList.add("hidden");
  els.adminDashboard?.classList.remove("hidden");
  renderAdminDaySchedule();
}

function init() {
  populateSelect(els.serviceSelect, CONFIG.services, "Escolha um servico");
  populateSelect(els.barberSelect, CONFIG.barbers, "Escolha um profissional");
  populateSelect(els.adminBarberFilter, CONFIG.barbers, "Todos");
  populateSelect(els.availabilityBarberSelect, CONFIG.barbers, "Escolha um profissional");
  populateSelect(els.cancelTimeSelect, timeSlots, "Escolha o horario");
  if (els.availabilityDateInput) els.availabilityDateInput.value = toLocalDateValue(new Date());
  initWhatsApp();
  applyClientSession();
  initAdminSession();
  renderDateButtons();
  refreshAvailability();
}

els.menuButton?.addEventListener("click", () => toggleMobileMenu());
els.mobileMenu?.querySelectorAll("a").forEach((link) => link.addEventListener("click", () => toggleMobileMenu(false)));
els.bookingTabs.forEach((tab) => tab.addEventListener("click", () => showPanel(tab.dataset.panel)));
els.adminTabs.forEach((tab) => tab.addEventListener("click", () => showAdminPanel(tab.dataset.adminPanel)));

[els.whatsappInput, els.cancelPhoneInput, els.clientLoginPhoneInput, els.clientAppointmentsPhoneInput].forEach((input) => {
  input?.addEventListener("input", (event) => {
    event.target.value = formatPhone(event.target.value);
  });
});

els.clientLoginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(els.clientLoginForm);
  const session = {
    name: String(formData.get("name") || "").trim(),
    phone: normalizePhone(formData.get("phone"))
  };

  if (!session.name || !session.phone) return;
  setClientSession(session);
  applyClientSession();
  renderClientAppointments(session.phone);
});

els.clientLogoutButton?.addEventListener("click", () => {
  clearClientSession();
  els.bookingForm?.reset();
  els.clientLoginForm?.reset();
  if (els.clientAppointmentsList) els.clientAppointmentsList.innerHTML = "";
  applyClientSession();
});

els.barberSelect?.addEventListener("change", refreshAvailability);

els.bookingForm?.addEventListener("submit", async (event) => {
  event.preventDefault();

  if (!els.dateInput?.value) {
    els.dateError?.classList.remove("hidden");
    setStatus(els.formStatus, "Selecione um dia para continuar.", "error");
    return;
  }

  if (!els.selectedTimeInput?.value) {
    els.timeError?.classList.remove("hidden");
    setStatus(els.formStatus, "Selecione um horario para continuar.", "error");
    return;
  }

  const appointment = buildAppointment(new FormData(els.bookingForm));
  const validation = validateAppointment(appointment);

  if (validation) {
    setStatus(els.formStatus, validation, "error");
    return;
  }

  try {
    setSubmitting(true);
    setStatus(els.formStatus, "Confirmando na planilha...", "default");
    const data = await loadJsonp("createBooking", appointment);

    if (!data.ok || !data.booking) {
      throw new Error(data.message || "A rota createBooking ainda nao esta publicada no Apps Script.");
    }

    setClientSession({ name: appointment.name, phone: appointment.phone });
    applyClientSession();
    setStatus(els.formStatus, "Agendamento realizado com sucesso!", "success");
    openSuccessModal("Agendamento realizado com sucesso!");
    els.bookingForm.reset();
    populateSelect(els.serviceSelect, CONFIG.services, "Escolha um servico");
    populateSelect(els.barberSelect, CONFIG.barbers, "Escolha um profissional");
    applyClientSession();
    renderDateButtons();
    refreshAvailability();
    renderClientAppointments(appointment.phone);
    renderAdminList();
  } catch (error) {
    console.error(error);
    setStatus(els.formStatus, error.message || "Nao foi possivel agendar.", "error");
  } finally {
    setSubmitting(false);
  }
});

els.clientAppointmentsForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const phone = new FormData(els.clientAppointmentsForm).get("phone");
  renderClientAppointments(phone);
});

els.clientAppointmentsList?.addEventListener("click", async (event) => {
  const button = event.target.closest(".client-cancel");
  if (!button) return;

  try {
    const data = await cancelBooking(button.dataset.id, getClientSession()?.phone || els.clientAppointmentsPhoneInput?.value);
    if (!data) return;
    if (!data.ok) throw new Error(data.message || "Nao foi possivel cancelar.");
    await renderClientAppointments();
    await refreshAvailability();
    renderAdminDaySchedule();
    setStatus(els.formStatus, "Seu agendamento foi cancelado com sucesso.", "success");
  } catch (error) {
    alert(error.message || "Nao foi possivel cancelar.");
  }
});

els.cancelForm?.addEventListener("submit", async (event) => {
  event.preventDefault();
  const formData = new FormData(els.cancelForm);
  const phone = normalizePhone(formData.get("phone"));
  const date = formData.get("date");
  const time = formData.get("time");

  try {
    const bookingsData = await loadJsonp("getBookingsByPhone", { phone });
    if (!bookingsData.ok || !Array.isArray(bookingsData.bookings)) {
      throw new Error(bookingsData.message || "A rota getBookingsByPhone ainda nao esta publicada no Apps Script.");
    }

    const booking = (bookingsData.bookings || []).find(
      (item) => item.date === date && item.time === time && item.status === "Confirmado"
    );

    if (!booking) {
      setStatus(els.cancelStatus, "Nenhum agendamento encontrado com essas informacoes.", "error");
      return;
    }

    const data = await cancelBooking(booking.id, phone);
    if (!data) return;
    if (!data.ok) throw new Error(data.message || "Nao foi possivel cancelar.");

    setStatus(els.cancelStatus, "Seu agendamento foi cancelado com sucesso.", "success");
    els.cancelForm.reset();
    refreshAvailability();
    renderClientAppointments(phone);
    renderAdminList();
    renderAdminDaySchedule();
  } catch (error) {
    setStatus(els.cancelStatus, error.message || "Nao foi possivel cancelar.", "error");
  }
});

els.adminLoginForm?.addEventListener("submit", (event) => {
  event.preventDefault();
  const formData = new FormData(els.adminLoginForm);
  const username = String(formData.get("username") || "").trim();
  const password = String(formData.get("password") || "");

  if (username !== CONFIG.adminUsername || password !== CONFIG.adminPassword) {
    setStatus(els.adminLoginStatus, "Usuario ou senha incorretos.", "error");
    return;
  }

  localStorage.setItem(CONFIG.adminSessionKey, "true");
  els.adminLoginForm.classList.add("hidden");
  els.adminDashboard?.classList.remove("hidden");
  renderAdminList();
  renderAdminDaySchedule();
});

[els.adminDateFilter, els.adminBarberFilter, els.adminStatusFilter].forEach((filter) => {
  filter?.addEventListener("change", renderAdminList);
});

[els.availabilityBarberSelect, els.availabilityDateInput].forEach((filter) => {
  filter?.addEventListener("change", renderAdminDaySchedule);
});

els.availabilityGrid?.addEventListener("click", (event) => {
  const button = event.target.closest(".availability-toggle");
  if (!button || !isAdminLoggedIn()) return;
  setAdminAvailability(button.dataset.time, button.dataset.nextStatus);
});

els.adminList?.addEventListener("click", async (event) => {
  const button = event.target.closest(".admin-cancel");
  if (!button || !isAdminLoggedIn()) return;

  try {
    const data = await adminCancelBooking(button.dataset.id);
    if (!data) return;
    if (!data.ok) throw new Error(data.message || "Nao foi possivel cancelar.");
    renderAdminList();
    refreshAvailability();
    renderAdminDaySchedule();
  } catch (error) {
    alert(error.message || "Nao foi possivel cancelar.");
  }
});

els.closeModal?.addEventListener("click", closeSuccessModal);
els.successModal?.addEventListener("click", (event) => {
  if (event.target === els.successModal) closeSuccessModal();
});

document.addEventListener("keydown", (event) => {
  if (event.key === "Escape") {
    closeSuccessModal();
    toggleMobileMenu(false);
  }
});

window.setInterval(() => {
  renderDateButtons();
  refreshAvailability();
}, 60000);

document.addEventListener("visibilitychange", () => {
  if (!document.hidden) {
    renderDateButtons();
    refreshAvailability();
    renderClientAppointments();
    renderAdminList();
    renderAdminDaySchedule();
  }
});

init();
