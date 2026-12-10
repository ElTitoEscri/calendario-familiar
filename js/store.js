// ============================================================
//  ALMACENAMIENTO DE DATOS
//  Dos modos con la misma interfaz:
//   - Firebase: datos compartidos en tiempo real entre todos los móviles
//   - Demo (local): datos guardados solo en este navegador
// ============================================================

(function () {
  const cfg = window.APP_CONFIG;
  const usarFirebase = !!(cfg.firebase && cfg.firebase.apiKey && cfg.firebase.projectId);

  // ---------------- MODO DEMO (localStorage) ----------------
  function crearStoreLocal() {
    const KEY_EVENTOS = "cf_eventos";
    const KEY_YO = "cf_yo";
    let suscriptores = [];

    function leer() {
      try { return JSON.parse(localStorage.getItem(KEY_EVENTOS)) || []; }
      catch (e) { return []; }
    }
    function guardar(lista) {
      try { localStorage.setItem(KEY_EVENTOS, JSON.stringify(lista)); } catch (e) {}
      notificar();
    }
    function notificar() {
      const lista = leer();
      suscriptores.forEach(fn => fn(lista));
    }
    // Si abres la app en dos pestañas, se sincronizan entre sí
    window.addEventListener("storage", e => { if (e.key === KEY_EVENTOS) notificar(); });

    return {
      modo: "demo",
      async iniciar(onUsuario) {
        let miembroId = null;
        try { miembroId = localStorage.getItem(KEY_YO); } catch (e) {}
        onUsuario({ uid: miembroId || "local", nombreCuenta: "Modo demo", miembroId });
      },
      async elegirMiembro(miembroId) {
        try { localStorage.setItem(KEY_YO, miembroId); } catch (e) {}
      },
      async iniciarSesion() {},
      async cerrarSesion() {
        try { localStorage.removeItem(KEY_YO); } catch (e) {}
        location.reload();
      },
      escucharEventos(fn, _onError) {
        suscriptores.push(fn);
        fn(leer());
        return () => { suscriptores = suscriptores.filter(s => s !== fn); };
      },
      async crear(evento) {
        const lista = leer();
        evento.id = "ev_" + Date.now() + "_" + Math.random().toString(36).slice(2, 7);
        evento.creadoEn = Date.now();
        lista.push(evento);
        guardar(lista);
      },
      async actualizar(id, datos) {
        guardar(leer().map(ev => ev.id === id ? Object.assign({}, ev, datos) : ev));
      },
      async borrar(id) {
        guardar(leer().filter(ev => ev.id !== id));
      }
    };
  }

  // ---------------- MODO FIREBASE ----------------
  function crearStoreFirebase() {
    firebase.initializeApp(cfg.firebase);
    const auth = firebase.auth();
    const db = firebase.firestore();
    // Guarda una copia en el móvil para que cargue rápido y funcione sin cobertura
    db.enablePersistence({ synchronizeTabs: true }).catch(() => {});

    let usuarioActual = null;

    return {
      modo: "firebase",
      iniciar(onUsuario) {
        auth.onAuthStateChanged(async user => {
          if (!user) { usuarioActual = null; onUsuario(null); return; }
          usuarioActual = user;
          let miembroId = null;
          try {
            const doc = await db.collection("usuarios").doc(user.uid).get();
            if (doc.exists) miembroId = doc.data().miembroId;
          } catch (e) {
            onUsuario({ uid: user.uid, nombreCuenta: user.email, sinPermiso: true });
            return;
          }
          onUsuario({ uid: user.uid, nombreCuenta: user.email, miembroId });
        });
      },
      async elegirMiembro(miembroId) {
        await db.collection("usuarios").doc(usuarioActual.uid).set({
          miembroId,
          email: usuarioActual.email,
          actualizado: firebase.firestore.FieldValue.serverTimestamp()
        });
      },
      async iniciarSesion() {
        const proveedor = new firebase.auth.GoogleAuthProvider();
        try {
          await auth.signInWithPopup(proveedor);
        } catch (e) {
          // En algunos móviles los popups fallan: usamos redirección
          if (e.code === "auth/popup-blocked" || e.code === "auth/operation-not-supported-in-this-environment") {
            await auth.signInWithRedirect(proveedor);
          } else if (e.code !== "auth/popup-closed-by-user" && e.code !== "auth/cancelled-popup-request") {
            throw e;
          }
        }
      },
      async cerrarSesion() { await auth.signOut(); },
      escucharEventos(fn, onError) {
        return db.collection("eventos").onSnapshot(
          snap => fn(snap.docs.map(d => Object.assign({ id: d.id }, d.data()))),
          err => onError && onError(err)
        );
      },
      async crear(evento) {
        evento.creadoEn = Date.now();
        evento.creadorUid = usuarioActual.uid;
        await db.collection("eventos").add(evento);
      },
      async actualizar(id, datos) {
        await db.collection("eventos").doc(id).update(datos);
      },
      async borrar(id) {
        await db.collection("eventos").doc(id).delete();
      }
    };
  }

  window.Store = usarFirebase ? crearStoreFirebase() : crearStoreLocal();
})();
