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
  // color: color de sus eventos (el texto se pone negro o blanco
  //        automáticamente según lo claro que sea el color)
  // Colores elegidos para que se distingan bien aunque se vean
  // mal los colores (paleta pensada para daltonismo).
  // ----------------------------------------------------------
  familia: [
    { id: "david", nombre: "David", color: "#0072b2" },   // azul
    { id: "papa", nombre: "Papá", color: "#f5d90a" },     // amarillo
    { id: "mama", nombre: "Mamá", color: "#16a34a" },     // verde
    { id: "daniel", nombre: "Daniel", color: "#e88ac0" }, // rosa claro
    { id: "maria", nombre: "María", color: "#ea580c" }    // naranja
  ],

  // Color de los planes familiares (los que son de todos)
  colorFamiliar: "#0f766e",

  // Cuántos días hacia delante mira la pestaña "Disponibilidad"
  diasDisponibilidad: 60
};
