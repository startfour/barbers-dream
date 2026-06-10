// Cole este arquivo no editor do Google Apps Script e publique como Web App.
const SHEET_NAME = "AGENDAMENTOS";
const AVAILABILITY_SHEET_NAME = "Disponibilidade";
const SPREADSHEET_ID = "1gfUTHlonpkhu_MOhIQc9YNJTR9kZmHTUSp5BBXxCDzs";

const HEADERS = [
  "ID",
  "Nome",
  "WhatsApp",
  "Serviço",
  "Barbeiro",
  "Data",
  "Horário",
  "Observação",
  "Status",
  "Criado em",
  "Cancelado em",
  "Cancelado por"
];

const AVAILABILITY_HEADERS = [
  "ID",
  "Barbeiro",
  "Data",
  "Horário",
  "Status",
  "Criado em",
  "Atualizado em"
];

function doGet(e) {
  const params = (e && e.parameter) || {};

  try {
    const action = params.action || "ping";
    let data;

    if (action === "createBooking") data = createBooking(params);
    else if (action === "getBookingsByPhone") data = getBookingsByPhone(params);
    else if (action === "cancelBooking") data = cancelBooking(params);
    else if (action === "getAvailability" || action === "availability") data = getAvailability(params);
    else if (action === "getAdminBookings") data = getAdminBookings(params);
    else if (action === "adminCancelBooking") data = adminCancelBooking(params);
    else if (action === "getAvailabilityRules") data = getAvailabilityRules(params);
    else if (action === "setAvailability") data = setAvailability(params);
    else if (action === "getAdminDaySchedule") data = getAdminDaySchedule(params);
    else data = ping();

    return response(data, params.callback);
  } catch (error) {
    return response({ ok: false, message: error.message }, params.callback);
  }
}

function doPost(e) {
  const data = getRequestData(e);
  const action = data.action || "createBooking";

  try {
    if (action === "createBooking") return jsonResponse(createBooking(data));
    if (action === "cancelBooking") return jsonResponse(cancelBooking(data));
    if (action === "adminCancelBooking") return jsonResponse(adminCancelBooking(data));
    if (action === "setAvailability") return jsonResponse(setAvailability(data));
    return jsonResponse({ ok: false, message: "Ação inválida." });
  } catch (error) {
    return jsonResponse({ ok: false, message: error.message });
  }
}

function ping() {
  const sheet = getSheet();
  return {
    ok: true,
    message: "Apps Script conectado com a planilha.",
    spreadsheetId: SPREADSHEET_ID,
    sheetName: sheet.getName()
  };
}

function createBooking(params) {
  const lock = LockService.getScriptLock();
  lock.waitLock(10000);

  try {
    const sheet = getSheet();
    const booking = normalizeBooking(params);

    if (!booking.name || !booking.phone || !booking.service || !booking.barber || !booking.date || !booking.time) {
      throw new Error("Preencha todos os campos obrigatórios.");
    }

    const rows = getRows();
    const exists = rows.some(function(item) {
      return (
        item.barber === booking.barber &&
        item.date === booking.date &&
        item.time === booking.time &&
        item.status === "Confirmado"
      );
    });

    if (exists) {
      return {
        ok: false,
        message: "Esse horário acabou de ser ocupado. Escolha outro horário."
      };
    }

    sheet.appendRow([
      booking.id,
      booking.name,
      booking.phone,
      booking.service,
      booking.barber,
      booking.date,
      booking.time,
      booking.notes,
      "Confirmado",
      new Date(),
      ""
    ]);

    return {
      ok: true,
      message: "Agendamento criado com sucesso.",
      booking: booking
    };
  } finally {
    lock.releaseLock();
  }
}

function getBookingsByPhone(params) {
  const phone = normalizePhone(params.phone || params.whatsapp);

  if (!phone) {
    throw new Error("Informe o WhatsApp.");
  }

  const bookings = getRows()
    .filter(function(item) {
      return normalizePhone(item.phone) === phone;
    })
    .sort(sortByDateTime);

  return { ok: true, bookings: bookings };
}

function cancelBooking(params) {
  return cancelBookingWithActor(params, "Cliente");
}

function cancelBookingWithActor(params, actor) {
  const id = params.id;
  const phone = normalizePhone(params.phone || params.whatsapp);

  if (!id) {
    throw new Error("Informe o ID do agendamento.");
  }

  const sheet = getSheet();
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i += 1) {
    const row = mapRow(values[i], i + 1);

    if (row.id === id && (!phone || normalizePhone(row.phone) === phone)) {
      if (row.status === "Cancelado") {
        return { ok: false, message: "Esse agendamento já foi cancelado." };
      }

      sheet.getRange(i + 1, 9).setValue("Cancelado");
      sheet.getRange(i + 1, 11).setValue(new Date());
      sheet.getRange(i + 1, 12).setValue(actor);
      return { ok: true, message: "Seu agendamento foi cancelado com sucesso." };
    }
  }

  return { ok: false, message: "Agendamento não encontrado." };
}

function getAvailability(params) {
  const date = params.date;
  const barber = params.barber;

  if (!date || !barber) {
    throw new Error("Informe data e barbeiro.");
  }

  const bookedTimes = getRows()
    .filter(function(item) {
      return item.date === date && item.barber === barber && item.status === "Confirmado";
    })
    .map(function(item) {
      return item.time;
    });

  const blockedTimes = getAvailabilityRows()
    .filter(function(item) {
      return item.date === date && item.barber === barber && item.status === "Indisponível";
    })
    .map(function(item) {
      return item.time;
    });

  return {
    ok: true,
    date: date,
    barber: barber,
    unavailableTimes: uniqueValues(bookedTimes.concat(blockedTimes)),
    bookedTimes: bookedTimes,
    blockedTimes: blockedTimes
  };
}

function getAdminBookings(params) {
  const date = params.date || "";
  const barber = params.barber || "";
  const status = params.status || "";
  const bookings = getRows()
    .filter(function(item) {
      return !date || item.date === date;
    })
    .filter(function(item) {
      return !barber || item.barber === barber;
    })
    .filter(function(item) {
      return !status || item.status === status;
    })
    .sort(sortByDateTime);

  return { ok: true, bookings: bookings };
}

function adminCancelBooking(params) {
  return cancelBookingWithActor({ id: params.id }, "Admin");
}

function getAvailabilityRules(params) {
  const date = params.date;
  const barber = params.barber;

  if (!date || !barber) {
    throw new Error("Informe data e barbeiro.");
  }

  const rules = getAvailabilityRows()
    .filter(function(item) {
      return item.date === date && item.barber === barber;
    })
    .sort(sortByDateTime);

  return { ok: true, rules: rules };
}

function setAvailability(params) {
  const barber = String(params.barber || "").trim();
  const date = String(params.date || "").trim();
  const time = normalizeTime(params.time || "");
  const status = String(params.status || "").trim();

  if (!barber || !date || !time || !status) {
    throw new Error("Informe barbeiro, data, horário e status.");
  }

  if (status !== "Disponível" && status !== "Indisponível") {
    throw new Error("Status de disponibilidade inválido.");
  }

  const hasConfirmedBooking = getRows().some(function(item) {
    return item.barber === barber && item.date === date && item.time === time && item.status === "Confirmado";
  });

  if (hasConfirmedBooking) {
    return {
      ok: false,
      message: "Este horário possui um agendamento confirmado. Cancele o agendamento antes de alterar a disponibilidade."
    };
  }

  const sheet = getAvailabilitySheet();
  const values = sheet.getDataRange().getValues();

  for (let i = 1; i < values.length; i += 1) {
    const item = mapAvailabilityRow(values[i], i + 1);

    if (item.barber === barber && item.date === date && item.time === time) {
      sheet.getRange(i + 1, 5).setValue(status);
      sheet.getRange(i + 1, 7).setValue(new Date());
      return { ok: true, message: "Disponibilidade atualizada." };
    }
  }

  sheet.appendRow([
    "AV-" + new Date().getTime(),
    barber,
    date,
    time,
    status,
    new Date(),
    new Date()
  ]);

  return { ok: true, message: "Disponibilidade salva." };
}

function getAdminDaySchedule(params) {
  const barber = String(params.barber || "").trim();
  const date = String(params.date || "").trim();

  if (!barber || !date) {
    throw new Error("Informe data e barbeiro.");
  }

  const bookings = getRows().filter(function(item) {
    return item.barber === barber && item.date === date && item.status === "Confirmado";
  });
  const rules = getAvailabilityRows().filter(function(item) {
    return item.barber === barber && item.date === date;
  });
  const slots = generateTimeSlots().map(function(time) {
    const booking = bookings.find(function(item) {
      return item.time === time;
    });
    const rule = rules.find(function(item) {
      return item.time === time;
    });

    if (booking) {
      return {
        time: time,
        status: "Ocupado",
        bookingId: booking.id,
        clientName: booking.name,
        service: booking.service
      };
    }

    if (rule && rule.status === "Indisponível") {
      return { time: time, status: "Indisponível" };
    }

    return { time: time, status: "Livre" };
  });

  return { ok: true, barber: barber, date: date, slots: slots };
}

function normalizeBooking(params) {
  return {
    id: params.id || "BD-" + new Date().getTime(),
    name: String(params.name || params.clientName || "").trim(),
    phone: normalizePhone(params.phone || params.whatsapp || ""),
    service: String(params.service || params.servico || "").trim(),
    barber: String(params.barber || params.profissional || "").trim(),
    date: String(params.date || params.data || "").trim(),
    time: normalizeTime(params.time || params.hora || ""),
    notes: String(params.notes || params.observacao || "").trim()
  };
}

function getRows() {
  const sheet = getSheet();
  const values = sheet.getDataRange().getValues();
  const rows = [];

  for (let i = 1; i < values.length; i += 1) {
    rows.push(mapRow(values[i], i + 1));
  }

  return rows;
}

function mapRow(row, rowNumber) {
  return {
    rowNumber: rowNumber,
    id: String(row[0] || ""),
    name: String(row[1] || ""),
    phone: normalizePhone(row[2] || ""),
    service: String(row[3] || ""),
    barber: String(row[4] || ""),
    date: normalizeDate(row[5]),
    time: normalizeTime(row[6]),
    notes: String(row[7] || ""),
    status: String(row[8] || "Confirmado"),
    createdAt: normalizeDateTime(row[9]),
    cancelledAt: normalizeDateTime(row[10]),
    cancelledBy: String(row[11] || "")
  };
}

function getAvailabilityRows() {
  const sheet = getAvailabilitySheet();
  const values = sheet.getDataRange().getValues();
  const rows = [];

  for (let i = 1; i < values.length; i += 1) {
    rows.push(mapAvailabilityRow(values[i], i + 1));
  }

  return rows;
}

function mapAvailabilityRow(row, rowNumber) {
  return {
    rowNumber: rowNumber,
    id: String(row[0] || ""),
    barber: String(row[1] || ""),
    date: normalizeDate(row[2]),
    time: normalizeTime(row[3]),
    status: String(row[4] || "Disponível"),
    createdAt: normalizeDateTime(row[5]),
    updatedAt: normalizeDateTime(row[6])
  };
}

function getSheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(SHEET_NAME);
  }

  const headerRange = sheet.getRange(1, 1, 1, HEADERS.length);
  const currentHeaders = headerRange.getValues()[0];
  const needsHeaders = currentHeaders.join("") === "" || currentHeaders[0] !== HEADERS[0];

  if (needsHeaders) {
    headerRange.setValues([HEADERS]);
  }

  return sheet;
}

function getAvailabilitySheet() {
  const spreadsheet = SpreadsheetApp.openById(SPREADSHEET_ID);
  let sheet = spreadsheet.getSheetByName(AVAILABILITY_SHEET_NAME);

  if (!sheet) {
    sheet = spreadsheet.insertSheet(AVAILABILITY_SHEET_NAME);
  }

  const headerRange = sheet.getRange(1, 1, 1, AVAILABILITY_HEADERS.length);
  const currentHeaders = headerRange.getValues()[0];
  const needsHeaders = currentHeaders.join("") === "" || currentHeaders[0] !== AVAILABILITY_HEADERS[0];

  if (needsHeaders) {
    headerRange.setValues([AVAILABILITY_HEADERS]);
  }

  return sheet;
}

function getRequestData(e) {
  if (e.parameter && Object.keys(e.parameter).length) return e.parameter;
  if (e.postData && e.postData.contents) return JSON.parse(e.postData.contents);
  return {};
}

function normalizePhone(value) {
  return String(value || "").replace(/\D/g, "");
}

function normalizeDate(value) {
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd");
  }

  return String(value || "");
}

function normalizeDateTime(value) {
  if (!value) return "";

  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "yyyy-MM-dd HH:mm:ss");
  }

  return String(value || "");
}

function normalizeTime(value) {
  if (Object.prototype.toString.call(value) === "[object Date]") {
    return Utilities.formatDate(value, Session.getScriptTimeZone(), "HH:mm");
  }

  const parts = String(value || "").split(":");
  if (parts.length >= 2) {
    return parts[0].padStart(2, "0") + ":" + parts[1].padStart(2, "0");
  }

  return String(value || "");
}

function generateTimeSlots() {
  const slots = [];
  const start = 9 * 60;
  const lastStart = 20 * 60 - 40;

  for (let minutes = start; minutes <= lastStart; minutes += 40) {
    const hour = String(Math.floor(minutes / 60)).padStart(2, "0");
    const minute = String(minutes % 60).padStart(2, "0");
    slots.push(hour + ":" + minute);
  }

  return slots;
}

function uniqueValues(values) {
  return Array.from(new Set(values));
}

function sortByDateTime(a, b) {
  return (a.date + " " + a.time).localeCompare(b.date + " " + b.time);
}

function response(data, callback) {
  if (callback) return jsonpResponse(data, callback);
  return jsonResponse(data);
}

function jsonResponse(data) {
  return ContentService
    .createTextOutput(JSON.stringify(data))
    .setMimeType(ContentService.MimeType.JSON);
}

function jsonpResponse(data, callback) {
  const safeCallback = String(callback).replace(/[^\w$.]/g, "");

  if (!safeCallback) return jsonResponse(data);

  return ContentService
    .createTextOutput(safeCallback + "(" + JSON.stringify(data) + ");")
    .setMimeType(ContentService.MimeType.JAVASCRIPT);
}
