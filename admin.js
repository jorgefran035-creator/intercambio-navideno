"use strict";
const $ = id => document.getElementById(id);
let auth, db, meta = null, count = 0, ready = false, busy = false, active = false;
function status(message, error = false) {
  $("status").textContent = message;
  $("status").dataset.error = String(error);
}
function render() {
  $("setup").hidden = !active || !ready || Boolean(meta);
  $("share").hidden = !active || !ready || !meta;
  $("create").disabled = busy || !ready || Boolean(meta);
  if (meta) $("progressText").textContent = `${count} de ${meta.total} participantes han consultado su resultado.`;
}
function detach() {
  if (db) { db.ref("navidadV2/meta").off(); db.ref("navidadV2/claims").off(); }
}
async function boot() {
  try {
    if (!window.isSecureContext || !crypto.subtle) throw Error("Abre el sitio publicado mediante HTTPS.");
    const app = firebase.initializeApp(firebaseConfig, "organizador");
    auth = app.auth();
    db = app.database();
    await auth.setPersistence(firebase.auth.Auth.Persistence.SESSION);
    auth.onAuthStateChanged(user => {
      detach(); active = Boolean(user); meta = null; count = 0; ready = false;
      $("loginPanel").hidden = active; $("logout").hidden = !active;
      render();
      if (!user) return;
      status("Sesión iniciada. Tu UID debe estar registrado en las reglas de Firebase.");
      const failed = e => status("No se pudo consultar Firebase. Revisa tus reglas. " + e.code, true);
      db.ref("navidadV2/meta").on("value", snap => { meta = snap.val(); ready = true; render(); }, failed);
      db.ref("navidadV2/claims").on("value", snap => { count = snap.numChildren(); render(); }, failed);
    });
  } catch(e) { status("No se pudo iniciar: " + (e.code || e.message), true); }
}
$("login").addEventListener("submit", async event => {
  event.preventDefault(); if (!auth) return;
  $("loginBtn").disabled = true;
  try { await auth.signInWithEmailAndPassword($("email").value.trim(), $("password").value); }
  catch(e) { status("No se pudo iniciar sesión. Revisa el correo, contraseña y Authentication. " + e.code, true); }
  finally { $("password").value = ""; $("loginBtn").disabled = false; }
});
$("createForm").addEventListener("submit", async event => {
  event.preventDefault();
  if (busy || !ready || meta || !auth.currentUser) return;
  try {
    const names = Sorteo.parseNames($("names").value);
    if (!confirm(`¿Crear el sorteo con ${names.length} participantes? La lista no podrá cambiarse desde la página.`)) return;
    busy = true; render();
    const assignments = await Sorteo.makeAssignments(names);
    // Firebase acepta solo la primera creación, con el UID administrador.
    await db.ref("navidadV2").set({meta:{total:names.length,createdAt:firebase.database.ServerValue.TIMESTAMP},assignments});
    $("names").value = "";
    status("¡Sorteo creado! Copia y comparte el enlace.");
  } catch(e) { status("No se pudo crear: " + (e.code || e.message) + ". Revisa que el UID de las reglas sea el tuyo y no exista ya un sorteo.", true); }
  finally { busy = false; render(); }
});
const link = new URL("index.html", location.href).href;
$("shareLink").value = link;
$("whatsapp").href = "https://wa.me/?text=" + encodeURIComponent("🎄 Participa en nuestro intercambio navideño: " + link);
$("copy").addEventListener("click", async () => {
  try { await navigator.clipboard.writeText(link); status("Enlace copiado."); }
  catch { $("shareLink").select(); status("Selecciona y copia el enlace manualmente."); }
});
$("logout").addEventListener("click", async () => {
  try { await auth.signOut(); status("Sesión cerrada."); }
  catch(e) { status("No se pudo cerrar la sesión.", true); }
});
boot();
