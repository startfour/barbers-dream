// Este arquivo fica no site.
// Ele apenas envia os dados do formulário para a URL publicada do Google Apps Script.
// Não cole aqui o código com doGet, doPost, SpreadsheetApp ou LockService.
const SHEET_WEB_APP_URL = "https://script.google.com/macros/s/AKfycbyCOSqxccYmelGxV2AjoYNOkNKmPX0Wx0aniuHNpYVd2iaQKao5yiflTKP_OD_05mVK1g/exec";

async function sendToGoogleSheet(appointment) {
  if (!SHEET_WEB_APP_URL) {
    throw new Error("Configure a URL do Google Apps Script no arquivo google-sheets-client.js.");
  }

  const payload = new URLSearchParams();
  Object.entries(appointment).forEach(([key, value]) => {
    payload.append(key, value);
  });

  await fetch(SHEET_WEB_APP_URL, {
    method: "POST",
    mode: "no-cors",
    body: payload
  });
}
