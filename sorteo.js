// Lógica compartida, sin dependencias externas.
(function (global) {
  "use strict";
  function normalize(name) {
    return name.normalize("NFKC").trim().replace(/\s+/g, " ").toLocaleLowerCase("es");
  }
  function parseNames(text) {
    const names = text.split(/\r?\n/).map(n => n.normalize("NFKC").trim().replace(/\s+/g, " ")).filter(Boolean);
    if (names.length < 2 || names.length > 100) throw Error("Escribe entre 2 y 100 nombres, uno por línea.");
    if (names.some(n => n.length > 80)) throw Error("Cada nombre puede tener máximo 80 caracteres.");
    if (new Set(names.map(normalize)).size !== names.length) throw Error("Hay nombres repetidos. Usa apellidos o apodos distintos.");
    return names;
  }
  async function nameKey(name) {
    const bytes = new TextEncoder().encode(normalize(name));
    const digest = await crypto.subtle.digest("SHA-256", bytes);
    return Array.from(new Uint8Array(digest), b => b.toString(16).padStart(2, "0")).join("");
  }
  function randomIndex(max) {
    // Evita sesgo al convertir un entero aleatorio a un rango pequeño.
    const limit = Math.floor(4294967296 / max) * max;
    const a = new Uint32Array(1);
    do { crypto.getRandomValues(a); } while (a[0] >= limit);
    return a[0] % max;
  }
  function makePairs(names) {
    if (names.length < 2 || new Set(names.map(normalize)).size !== names.length) throw Error("Lista inválida.");
    // Permutación aleatoria sin puntos fijos: no se repiten destinatarios.
    for (let attempt = 0; attempt < 1000; attempt++) {
      const recipients = [...names];
      for (let i = recipients.length - 1; i > 0; i--) {
        const j = randomIndex(i + 1);
        [recipients[i], recipients[j]] = [recipients[j], recipients[i]];
      }
      if (recipients.every((n, i) => normalize(n) !== normalize(names[i]))) return recipients;
    }
    throw Error("No fue posible generar el sorteo. Intenta otra vez.");
  }
  async function makeAssignments(names) {
    const recipients = makePairs(names);
    const keys = await Promise.all(names.map(nameKey));
    return Object.fromEntries(keys.map((key, i) => [key, recipients[i]]));
  }
  const api = { normalize, parseNames, nameKey, makePairs, makeAssignments };
  if (typeof module !== "undefined") module.exports = api;
  else global.Sorteo = api;
})(globalThis);
