// ============================================================
//  CONFIGURACIÓN DEL CALENDARIO FAMILIAR
//  Este es el único archivo que tienes que tocar para personalizarlo.
// ============================================================

window.APP_CONFIG = {
  // ----------------------------------------------------------
  // 1) FIREBASE
  // Mientras esté vacío, la app funciona en "modo demo": los eventos
  // se guardan solo en este navegador (sirve para probarla).
  // Cuando pegues aquí la configuración de tu proyecto de Firebase
  // (ver README.md), todos veréis los mismos eventos en tiempo real.
  // ----------------------------------------------------------
  firebase: {
    apiKey: "AIzaSyDHCnrZhtWmoo042DTnzpFmGHsMkGIHHrE",
    authDomain: "calendario-familiar-f82b4.firebaseapp.com",
    projectId: "calendario-familiar-f82b4",
    storageBucket: "calendario-familiar-f82b4.firebasestorage.app",
    messagingSenderId: "957512062466",
    appId: "1:957512062466:web:d9fa1297de7c781ab4791b"
  },

  // ----------------------------------------------------------
  // 2) MIEMBROS DE LA FAMILIA
  // id: identificador interno (sin espacios ni tildes, no lo cambies
  //     una vez haya eventos creados)
  // nombre: lo que se ve en la app
  // color: color de sus eventos
  // ----------------------------------------------------------
  familia: [
    { id: "david", nombre: "David", color: "#2563eb" },
    { id: "papa", nombre: "Papá", color: "#dc2626" },
    { id: "mama", nombre: "Mamá", color: "#16a34a" },
    { id: "daniel", nombre: "Daniel", color: "#9333ea" },
    { id: "maria", nombre: "María", color: "#ea580c" }
  ],

  // Color de los planes familiares (los que son de todos)
  colorFamiliar: "#0f766e",

  // Cuántos días hacia delante mira la pestaña "Disponibilidad"
  diasDisponibilidad: 60
};
