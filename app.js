"use strict";
const $ = id => document.getElementById(id);
let db, uid, meta = null, count = 0, online = false, busy = false;
function status(message, error = false) {
  $("status").textContent = message;
  $("status").dataset.error = String(error);
}
function controls() {
  $("draw").disabled = !uid || !meta || !online || busy;
}
function progress() {
  $("bar").max = meta ? meta.total : 1;
  $("bar").value = count;
  $("progressText").textContent = meta ? `${count} de ${meta.total} participantes han sacado su nombre.` : "El organizador aún no ha creado el sorteo.";
  controls();
}
async function boot() {
  try {
    if (!window.isSecureContext || !crypto.subtle) throw Error("Abre el enlace publicado con HTTPS; no abras el archivo directamente.");
    firebase.initializeApp(firebaseConfig);
    const auth = firebase.auth();
    await new Promise((resolve, reject) => {
      const stop = auth.onAuthStateChanged(user => { stop(); resolve(user); }, reject);
    });
    if (!auth.currentUser || !auth.currentUser.isAnonymous) {
      if (auth.currentUser) await auth.signOut();
      await auth.signInAnonymously();
    }
    uid = auth.currentUser.uid;
    db = firebase.database();
    const error = e => { status("No se pudo acceder a Firebase. Pide al organizador revisar las reglas. " + e.code, true); };
    db.ref("navidadV2/meta").on("value", snap => { meta = snap.val(); progress(); }, error);
    db.ref("navidadV2/claims").on("value", snap => { count = snap.numChildren(); progress(); }, error);
    db.ref(".info/connected").on("value", snap => {
      online = snap.val() === true;
      controls();
      if (!busy && $("result").hidden) status(online ? "Escribe tu nombre para participar." : "Sin conexión. Espera a que vuelva internet.");
    });
  } catch (e) {
    status("Error de conexión: " + (e.code || e.message), true);
  }
}
$("drawForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || !db || !uid || !meta || !online) return;
  const name = $("name").value;
  if (!Sorteo.normalize(name)) { status("Escribe tu nombre.", true); return; }
  $("result").hidden = true;
  $("recipient").textContent = "";
  busy = true; controls();
  status("Consultando tu asignación…");
  try {
    const key = await Sorteo.nameKey(name);
    // La regla del servidor solo permite el primer UID o el mismo UID.
    // No se leen asignaciones antes de obtener el derecho a esa clave.
    await db.ref("navidadV2/claims/" + key).set(uid);
    const snap = await db.ref("navidadV2/assignments/" + key).once("value");
    if (typeof snap.val() !== "string") throw Error("No se encontró el resultado. Intenta con el mismo navegador.");
    $("recipient").textContent = snap.val();
    $("result").hidden = false;
    $("name").value = "";
    status("¡Listo! Si lo olvidas, puedes volver a consultar desde este mismo navegador.");
  } catch (e) {
    if (String(e.code || e.message).toLowerCase().includes("permission")) {
      status("Nombre no registrado, ya utilizado desde otro navegador o reglas sin configurar. Verifica con el organizador.", true);
    } else {
      status("No se pudo completar la consulta. Reintenta con el mismo nombre y navegador. " + (e.code || e.message), true);
    }
  } finally { busy = false; controls(); }
});
$("hide").addEventListener("click", () => {
  $("recipient").textContent = "";
  $("result").hidden = true;
  status("Resultado ocultado.");
});
boot();
