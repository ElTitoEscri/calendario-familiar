// ============================================================
//  LÓGICA PRINCIPAL DE LA APP
// ============================================================

(function () {
  const cfg = window.APP_CONFIG;
  const Store = window.Store;
  const $ = sel => document.querySelector(sel);

  let yo = null;              // { uid, nombreCuenta, miembroId }
  let eventos = [];           // todos los eventos tal cual vienen del Store
  let calendario = null;      // instancia de FullCalendar
  let dejarDeEscuchar = null; // para cancelar la suscripción en tiempo real
  let eventoEditando = null;  // evento abierto en el formulario (null = nuevo)
  let ocultos = new Set(cargarJSON("cf_ocultos", []));

  // ---------------- UTILIDADES ----------------
  function cargarJSON(clave, porDefecto) {
    try { const v = JSON.parse(localStorage.getItem(clave)); return v == null ? porDefecto : v; }
    catch (e) { return porDefecto; }
  }
  function guardarJSON(clave, valor) {
    try { localStorage.setItem(clave, JSON.stringify(valor)); } catch (e) {}
  }
  function miembro(id) { return cfg.familia.find(m => m.id === id); }
  function aISO(fecha) {
    const y = fecha.getFullYear();
    const m = String(fecha.getMonth() + 1).padStart(2, "0");
    const d = String(fecha.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }
  function desdeISO(iso) {
    const [y, m, d] = iso.split("-").map(Number);
    return new Date(y, m - 1, d);
  }
  function sumarDias(iso, n) {
    const f = desdeISO(iso);
    f.setDate(f.getDate() + n);
    return aISO(f);
  }
  function hoyISO() { return aISO(new Date()); }
  function finDe(ev) { return ev.fechaFin && ev.fechaFin >= ev.fechaInicio ? ev.fechaFin : ev.fechaInicio; }
  function colorDe(ev) {
    if (ev.familiar) return cfg.colorFamiliar;
    const m = miembro(ev.creadoPor);
    return m ? m.color : "#64748b";
  }
  // Texto negro sobre colores claros (amarillo...) y blanco sobre oscuros
  function colorTexto(hex) {
    const n = parseInt(hex.replace("#", ""), 16);
    const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    const luminancia = (0.299 * r + 0.587 * g + 0.114 * b) / 255;
    return luminancia > 0.6 ? "#1f2933" : "#ffffff";
  }
  // Un evento "no bloqueante" aparece en el calendario pero no te marca como ocupado
  function bloquea(ev) { return !ev.familiar && ev.bloquea !== false; }
  function puedeEditar(ev) { return ev.familiar || ev.creadoPor === yo.miembroId; }
  function escapar(txt) {
    const div = document.createElement("div");
    div.textContent = txt == null ? "" : String(txt);
    return div.innerHTML;
  }
  function textoHora(ev) {
    if (ev.todoElDia || !ev.horaInicio) return "";
    return ev.horaFin ? `${ev.horaInicio}–${ev.horaFin}` : ev.horaInicio;
  }

  let temporizadorToast = null;
  function toast(msg) {
    const t = $("#toast");
    t.textContent = msg;
    t.hidden = false;
    clearTimeout(temporizadorToast);
    temporizadorToast = setTimeout(() => { t.hidden = true; }, 2600);
  }

  // ---------------- PANTALLA DE INICIO ----------------
  function mostrarInicio(seccion) {
    $("#pantalla-inicio").hidden = false;
    $("#app").hidden = true;
    ["inicio-cargando", "inicio-login", "inicio-sin-permiso", "inicio-elegir"].forEach(id => {
      document.getElementById(id).hidden = id !== seccion;
    });
  }

  function pintarListaMiembros() {
    const cont = $("#lista-miembros");
    cont.innerHTML = "";
    cfg.familia.forEach(m => {
      const b = document.createElement("button");
      b.className = "btn-miembro";
      b.style.setProperty("--color", m.color);
      b.innerHTML = `<span class="punto"></span>${escapar(m.nombre)}`;
      b.addEventListener("click", async () => {
        try {
          await Store.elegirMiembro(m.id);
          yo.miembroId = m.id;
          arrancarApp();
        } catch (e) {
          console.error(e);
          toast("No se pudo guardar. ¿Tienes conexión?");
        }
      });
      cont.appendChild(b);
    });
    $("#btn-cerrar-sesion").hidden = Store.modo !== "firebase";
    $("#btn-volver").hidden = !yo || !yo.miembroId;
  }

  $("#btn-login").addEventListener("click", async () => {
    $("#login-error").hidden = true;
    try { await Store.iniciarSesion(); }
    catch (e) {
      console.error(e);
      $("#login-error").textContent = "No se pudo iniciar sesión: " + (e.message || e.code);
      $("#login-error").hidden = false;
    }
  });
  $("#btn-salir-sin-permiso").addEventListener("click", () => Store.cerrarSesion());
  $("#btn-cerrar-sesion").addEventListener("click", () => Store.cerrarSesion());
  $("#btn-volver").addEventListener("click", () => arrancarApp());
  $("#btn-yo").addEventListener("click", () => {
    pintarListaMiembros();
    mostrarInicio("inicio-elegir");
  });

  // ---------------- ARRANQUE ----------------
  function alCambiarUsuario(usuario) {
    if (dejarDeEscuchar) { dejarDeEscuchar(); dejarDeEscuchar = null; }
    yo = usuario;
    if (!usuario) { mostrarInicio("inicio-login"); return; }
    if (usuario.sinPermiso) {
      $("#cuenta-sin-permiso").textContent = usuario.nombreCuenta;
      mostrarInicio("inicio-sin-permiso");
      return;
    }
    if (!usuario.miembroId || !miembro(usuario.miembroId)) {
      pintarListaMiembros();
      mostrarInicio("inicio-elegir");
      return;
    }
    arrancarApp();
  }

  // Guarda la altura de la cabecera de la app en una variable CSS, para que
  // la fila de días del calendario se quede pegada justo debajo de ella
  const cabecera = document.querySelector(".cabecera");
  function medirCabecera() {
    document.documentElement.style.setProperty("--alto-cabecera", cabecera.offsetHeight + "px");
  }
  if (window.ResizeObserver) new ResizeObserver(medirCabecera).observe(cabecera);
  window.addEventListener("resize", medirCabecera);

  function arrancarApp() {
    $("#pantalla-inicio").hidden = true;
    $("#app").hidden = false;
    $("#aviso-demo").hidden = Store.modo !== "demo";

    const m = miembro(yo.miembroId);
    $("#yo-nombre").textContent = m.nombre;
    $("#yo-punto").style.background = m.color;

    pintarFiltros();
    pintarLeyendaDisponibilidad();
    if (!calendario) crearCalendario();

    if (!dejarDeEscuchar) {
      dejarDeEscuchar = Store.escucharEventos(
        lista => { eventos = lista; refrescar(); },
        err => {
          console.error(err);
          if (err.code === "permission-denied") {
            $("#cuenta-sin-permiso").textContent = yo.nombreCuenta;
            mostrarInicio("inicio-sin-permiso");
          } else {
            toast("Error al cargar los eventos");
          }
        }
      );
    }
    // FullCalendar necesita recalcular el tamaño cuando pasa de oculto a visible
    setTimeout(() => { medirCabecera(); if (calendario) calendario.updateSize(); }, 0);
  }

  function refrescar() {
    if (calendario) {
      calendario.removeAllEventSources();
      calendario.addEventSource(eventos.filter(esVisible).map(aEventoCalendario));
    }
    pintarDisponibilidad();
  }

  // ---------------- FILTROS POR PERSONA ----------------
  function claveFiltro(ev) { return ev.familiar ? "_familiar" : ev.creadoPor; }
  function esVisible(ev) { return !ocultos.has(claveFiltro(ev)); }

  function pintarFiltros() {
    const cont = $("#filtros");
    cont.innerHTML = "";
    const opciones = cfg.familia.map(m => ({ clave: m.id, nombre: m.nombre, color: m.color }))
      .concat([{ clave: "_familiar", nombre: "Familiar", color: cfg.colorFamiliar }]);
    opciones.forEach(o => {
      const b = document.createElement("button");
      b.className = "chip-filtro" + (ocultos.has(o.clave) ? " apagado" : "");
      b.style.setProperty("--color", o.color);
      b.innerHTML = `<span class="punto"></span>${escapar(o.nombre)}`;
      b.addEventListener("click", () => {
        if (ocultos.has(o.clave)) ocultos.delete(o.clave); else ocultos.add(o.clave);
        guardarJSON("cf_ocultos", [...ocultos]);
        b.classList.toggle("apagado");
        refrescar();
      });
      cont.appendChild(b);
    });
  }

  // ---------------- CALENDARIO ----------------
  function aEventoCalendario(ev) {
    const fin = finDe(ev);
    const color = colorDe(ev);
    const noBloquea = !ev.familiar && ev.bloquea === false;
    const base = {
      id: ev.id,
      title: (ev.familiar ? "★ " : "") + ev.titulo,
      // Los no bloqueantes se ven "huecos": fondo suave con el borde del color
      backgroundColor: noBloquea ? color + "33" : color,
      borderColor: color,
      textColor: noBloquea ? "#1f2933" : colorTexto(color),
      classNames: noBloquea ? ["no-bloquea"] : []
    };
    if (ev.todoElDia || !ev.horaInicio) {
      // En FullCalendar el final de un evento de día completo es "exclusivo"
      return Object.assign(base, { allDay: true, start: ev.fechaInicio, end: sumarDias(fin, 1) });
    }
    const inicio = `${ev.fechaInicio}T${ev.horaInicio}`;
    const final = ev.horaFin ? `${fin}T${ev.horaFin}` : (fin !== ev.fechaInicio ? `${fin}T23:59` : null);
    return Object.assign(base, { allDay: false, start: inicio, end: final });
  }

  function crearCalendario() {
    const esMovil = window.matchMedia("(max-width: 700px)").matches;
    calendario = new FullCalendar.Calendar($("#calendario"), {
      locale: "es",
      firstDay: 1,
      initialView: "dayGridMonth",
      height: "auto",
      headerToolbar: { left: "title", right: "prev,next" },
      footerToolbar: { left: "today", right: "dayGridMonth,timeGridWeek,timeGridDay,listMonth" },
      buttonText: { today: "Hoy", month: "Mes", week: "Semana", day: "Día", list: "Lista" },
      // Los números de día (mes) y las cabeceras (semana) llevan a la vista de ese día
      navLinks: true,
      navLinkDayClick: fecha => calendario.changeView("timeGridDay", fecha),
      dayMaxEvents: esMovil ? 2 : 4,
      eventDisplay: "block",
      displayEventEnd: true,
      nowIndicator: true,
      // La fila con los días se queda fija arriba al hacer scroll
      stickyHeaderDates: true,
      views: {
        timeGridWeek: { dayHeaderFormat: { weekday: "short", day: "numeric" } },
        timeGridDay: { dayHeaderFormat: { weekday: "long", day: "numeric", month: "long" } }
      },
      slotMinTime: "07:00:00",
      allDayText: "Día",
      noEventsContent: "No hay eventos",
      dateClick: info => {
        // En el mes, tocar un día abre ese día para ver sus planes
        if (info.view.type === "dayGridMonth") {
          calendario.changeView("timeGridDay", info.dateStr);
          return;
        }
        // En semana/día, tocar un hueco crea un evento a esa hora
        const hora = info.allDay ? null : info.dateStr.slice(11, 16);
        abrirFormulario(null, info.dateStr.slice(0, 10), false, hora);
      },
      eventClick: info => abrirFormulario(info.event.id),
      // Se llama cada vez que cambia la vista o las fechas mostradas
      datesSet: info => {
        const st = history.state || {};
        const nuevo = { pestana: pestanaActual, vista: info.view.type, fecha: aISO(calendario.getDate()), modal: false };
        // Cambio de vista (p. ej. mes -> semana): entrada nueva en el historial.
        // Moverse con las flechas dentro de la misma vista: solo se actualiza la actual.
        if (st.vista && st.vista !== info.view.type) history.pushState(nuevo, "");
        else history.replaceState(Object.assign({}, st, nuevo), "");
      }
    });
    calendario.render();
  }

  // ---------------- PESTAÑAS ----------------
  let pestanaActual = "calendario";
  function mostrarPestana(vista) {
    pestanaActual = vista;
    document.querySelectorAll(".pestana").forEach(x => x.classList.toggle("activa", x.dataset.vista === vista));
    $("#vista-calendario").hidden = vista !== "calendario";
    $("#vista-disponibilidad").hidden = vista !== "disponibilidad";
    if (vista === "calendario" && calendario) calendario.updateSize();
  }
  document.querySelectorAll(".pestana").forEach(p => {
    p.addEventListener("click", () => {
      if (p.dataset.vista === pestanaActual) return;
      mostrarPestana(p.dataset.vista);
      // Nueva entrada en el historial: el botón "atrás" volverá a la pestaña anterior
      history.pushState(Object.assign({}, history.state, { pestana: pestanaActual, modal: false }), "");
    });
  });

  // ---------------- BOTÓN "ATRÁS" DEL MÓVIL ----------------
  // Cada cambio de pestaña, de vista (mes/semana/día/lista) o abrir el formulario
  // se apunta en el historial del navegador. Al pulsar "atrás" se deshace el último
  // paso en lugar de salir de la app.
  window.addEventListener("popstate", e => {
    const st = e.state;
    if (!st) return;
    if (!$("#modal").hidden && !st.modal) cerrarFormulario(true);
    if (st.pestana && st.pestana !== pestanaActual) mostrarPestana(st.pestana);
    if (calendario && st.vista) {
      if (calendario.view.type !== st.vista) calendario.changeView(st.vista, st.fecha);
      else if (st.fecha) calendario.gotoDate(st.fecha);
    }
  });

  // ---------------- DISPONIBILIDAD ----------------
  const NOMBRES_DIA = ["dom", "lun", "mar", "mié", "jue", "vie", "sáb"];
  const NOMBRES_MES = ["enero", "febrero", "marzo", "abril", "mayo", "junio", "julio",
                       "agosto", "septiembre", "octubre", "noviembre", "diciembre"];

  function pintarLeyendaDisponibilidad() {
    $("#disp-leyenda").innerHTML =
      `<span><span class="punto lleno" style="--color:#475569"></span> ocupado</span>` +
      `<span><span class="punto vacio" style="--color:#475569"></span> libre</span>` +
      `<span class="texto-suave">Toca un día para proponer un plan familiar</span>`;
  }

  function pintarDisponibilidad() {
    const cont = $("#lista-disponibilidad");
    if (!cont) return;
    const soloFinde = $("#solo-finde").checked;
    const soloLibres = $("#solo-libres").checked;
    const hoy = hoyISO();
    let html = "";
    let mesActual = null;
    let algunDia = false;

    for (let i = 0; i < cfg.diasDisponibilidad; i++) {
      const iso = sumarDias(hoy, i);
      const fecha = desdeISO(iso);
      const diaSemana = fecha.getDay();
      const esFinde = diaSemana === 0 || diaSemana === 6;
      if (soloFinde && !esFinde) continue;

      const delDia = eventos.filter(ev => iso >= ev.fechaInicio && iso <= finDe(ev));
      const planes = delDia.filter(ev => ev.familiar);
      const personales = delDia.filter(ev => !ev.familiar);
      const ocupados = new Set(personales.filter(bloquea).map(ev => ev.creadoPor));
      const todosLibres = ocupados.size === 0;
      if (soloLibres && !todosLibres) continue;
      algunDia = true;

      if (fecha.getMonth() !== mesActual) {
        mesActual = fecha.getMonth();
        html += `<h3 class="disp-mes">${NOMBRES_MES[mesActual]} ${fecha.getFullYear()}</h3>`;
      }

      const puntos = cfg.familia.map(m => {
        const ocupado = ocupados.has(m.id);
        return `<span class="punto ${ocupado ? "lleno" : "vacio"}" style="--color:${m.color}"
                 title="${escapar(m.nombre)}: ${ocupado ? "ocupado" : "libre"}"></span>`;
      }).join("");

      const detalles = personales.map(ev => {
        const m = miembro(ev.creadoPor);
        const h = textoHora(ev);
        const libre = !bloquea(ev);
        return `<span class="disp-item ${libre ? "no-bloquea" : ""}" style="--color:${colorDe(ev)}">
                  <strong>${escapar(m ? m.nombre : "?")}</strong>: ${escapar(ev.titulo)}${h ? " (" + h + ")" : ""}${libre ? " · sigue disponible" : ""}
                </span>`;
      }).join("");

      const planesHtml = planes.map(ev =>
        `<span class="disp-plan">★ ${escapar(ev.titulo)}${textoHora(ev) ? " (" + textoHora(ev) + ")" : ""}</span>`
      ).join("");

      const libres = cfg.familia.filter(m => !ocupados.has(m.id)).map(m => m.nombre);
      const resumen = todosLibres
        ? `<span class="badge-libre">¡Todos libres!</span>`
        : `<span class="texto-suave">Libres: ${libres.length ? escapar(libres.join(", ")) : "nadie"}</span>`;

      html += `
        <button class="disp-dia ${todosLibres ? "todos-libres" : ""} ${esFinde ? "finde" : ""}" data-fecha="${iso}">
          <div class="disp-fecha">
            <span class="disp-dia-semana">${NOMBRES_DIA[diaSemana]}</span>
            <span class="disp-num">${fecha.getDate()}</span>
          </div>
          <div class="disp-cuerpo">
            <div class="disp-puntos">${puntos} ${resumen}</div>
            ${planesHtml}
            ${detalles ? `<div class="disp-detalles">${detalles}</div>` : ""}
          </div>
        </button>`;
    }

    if (!algunDia) html = `<p class="texto-suave vacio-msg">No hay días que cumplan el filtro en los próximos ${cfg.diasDisponibilidad} días.</p>`;
    cont.innerHTML = html;
    cont.querySelectorAll(".disp-dia").forEach(b => {
      b.addEventListener("click", () => abrirFormulario(null, b.dataset.fecha, true));
    });
  }
  $("#solo-finde").addEventListener("change", pintarDisponibilidad);
  $("#solo-libres").addEventListener("change", pintarDisponibilidad);

  // ---------------- FORMULARIO ----------------
  const form = $("#form-evento");
  const camposEditables = () => form.querySelectorAll("input, textarea");

  function actualizarCamposHora() {
    $("#campos-hora").hidden = $("#f-todo-dia").checked;
  }
  // La opción "no me ocupa" solo tiene sentido en eventos personales
  function actualizarOpcionBloquea() {
    $("#opcion-bloquea").hidden = form.tipo.value === "familiar";
  }
  form.querySelectorAll("input[name=tipo]").forEach(r => r.addEventListener("change", actualizarOpcionBloquea));
  $("#f-todo-dia").addEventListener("change", actualizarCamposHora);
  $("#f-fecha-inicio").addEventListener("change", () => {
    const ini = $("#f-fecha-inicio").value;
    const fin = $("#f-fecha-fin");
    if (!fin.value || fin.value < ini) fin.value = ini;
  });

  function abrirFormulario(id, fecha, esFamiliar, hora) {
    form.reset();
    $("#form-error").hidden = true;
    eventoEditando = id ? eventos.find(e => e.id === id) : null;
    const ev = eventoEditando;
    const editable = !ev || puedeEditar(ev);

    if (ev) {
      $("#modal-titulo").textContent = editable ? "Editar evento" : "Evento";
      $("#f-titulo").value = ev.titulo;
      form.tipo.value = ev.familiar ? "familiar" : "personal";
      $("#f-fecha-inicio").value = ev.fechaInicio;
      $("#f-fecha-fin").value = finDe(ev);
      $("#f-todo-dia").checked = !!ev.todoElDia || !ev.horaInicio;
      $("#f-hora-inicio").value = ev.horaInicio || "";
      $("#f-hora-fin").value = ev.horaFin || "";
      $("#f-notas").value = ev.notas || "";
      $("#f-no-bloquea").checked = ev.bloquea === false;
      const autor = miembro(ev.creadoPor);
      $("#modal-autor").innerHTML = `<span class="punto" style="background:${autor ? autor.color : "#64748b"}"></span>
        Añadido por <strong>${escapar(autor ? autor.nombre : "?")}</strong>` +
        (ev.familiar ? " · plan familiar (cualquiera puede editarlo)" : "");
      $("#modal-autor").hidden = false;
    } else {
      $("#modal-titulo").textContent = esFamiliar ? "Nuevo plan familiar" : "Nuevo evento";
      form.tipo.value = esFamiliar ? "familiar" : "personal";
      const f = fecha || hoyISO();
      $("#f-fecha-inicio").value = f;
      $("#f-fecha-fin").value = f;
      $("#f-todo-dia").checked = !hora;
      if (hora) {
        // Por defecto, una hora de duración
        const h = Math.min(Number(hora.slice(0, 2)) + 1, 23);
        $("#f-hora-inicio").value = hora;
        $("#f-hora-fin").value = String(h).padStart(2, "0") + hora.slice(2);
      }
      $("#modal-autor").hidden = true;
    }

    camposEditables().forEach(c => { c.disabled = !editable; });
    $("#btn-guardar").hidden = !editable;
    $("#btn-borrar").hidden = !(ev && editable);
    if (ev && !editable) {
      $("#modal-autor").innerHTML += "<br><em>Solo quien lo creó puede cambiarlo.</em>";
    }
    actualizarCamposHora();
    actualizarOpcionBloquea();
    $("#modal").hidden = false;
    // Así el botón "atrás" cierra el formulario en vez de salir
    history.pushState(Object.assign({}, history.state, { modal: true }), "");
    if (!ev) setTimeout(() => $("#f-titulo").focus(), 50);
  }

  function cerrarFormulario(desdeHistorial) {
    if ($("#modal").hidden) return;
    $("#modal").hidden = true;
    eventoEditando = null;
    // Si se cierra con un botón, quitamos también la entrada que añadió al abrirse
    if (desdeHistorial !== true && history.state && history.state.modal) history.back();
  }
  document.querySelectorAll("[data-cerrar]").forEach(el => el.addEventListener("click", () => cerrarFormulario()));
  document.addEventListener("keydown", e => { if (e.key === "Escape" && !$("#modal").hidden) cerrarFormulario(); });
  $("#btn-nuevo").addEventListener("click", () => {
    const enDisponibilidad = !$("#vista-disponibilidad").hidden;
    // Si estás viendo un día concreto, el evento nuevo se crea en ese día
    const fecha = !enDisponibilidad && calendario && calendario.view.type === "timeGridDay"
      ? aISO(calendario.getDate()) : null;
    abrirFormulario(null, fecha, enDisponibilidad);
  });

  function errorFormulario(msg) {
    $("#form-error").textContent = msg;
    $("#form-error").hidden = false;
  }

  form.addEventListener("submit", async e => {
    e.preventDefault();
    const titulo = $("#f-titulo").value.trim();
    const fechaInicio = $("#f-fecha-inicio").value;
    const fechaFin = $("#f-fecha-fin").value || fechaInicio;
    const todoElDia = $("#f-todo-dia").checked;
    const horaInicio = todoElDia ? "" : $("#f-hora-inicio").value;
    const horaFin = todoElDia ? "" : $("#f-hora-fin").value;

    if (!titulo) return errorFormulario("Ponle un título.");
    if (!fechaInicio) return errorFormulario("Elige la fecha.");
    if (fechaFin < fechaInicio) return errorFormulario("La fecha de fin no puede ser anterior a la de inicio.");
    if (!todoElDia && !horaInicio) return errorFormulario("Pon la hora de inicio o marca \"Todo el día\".");
    if (!todoElDia && horaFin && fechaFin === fechaInicio && horaFin <= horaInicio) {
      return errorFormulario("La hora de fin tiene que ser después de la de inicio.");
    }

    const datos = {
      titulo,
      familiar: form.tipo.value === "familiar",
      fechaInicio,
      fechaFin,
      todoElDia: todoElDia,
      bloquea: form.tipo.value === "familiar" ? true : !$("#f-no-bloquea").checked,
      horaInicio,
      horaFin,
      notas: $("#f-notas").value.trim()
    };

    const btn = $("#btn-guardar");
    btn.disabled = true;
    try {
      if (eventoEditando) {
        await Store.actualizar(eventoEditando.id, datos);
        toast("Evento actualizado");
      } else {
        datos.creadoPor = yo.miembroId;
        await Store.crear(datos);
        toast("Evento añadido");
      }
      cerrarFormulario();
    } catch (err) {
      console.error(err);
      errorFormulario("No se pudo guardar: " + (err.message || err));
    } finally {
      btn.disabled = false;
    }
  });

  $("#btn-borrar").addEventListener("click", async () => {
    if (!eventoEditando) return;
    const btn = $("#btn-borrar");
    if (btn.dataset.confirmar !== "1") {
      btn.dataset.confirmar = "1";
      btn.textContent = "¿Seguro? Toca otra vez";
      setTimeout(() => { btn.dataset.confirmar = ""; btn.textContent = "Borrar"; }, 3000);
      return;
    }
    btn.dataset.confirmar = "";
    btn.textContent = "Borrar";
    try {
      await Store.borrar(eventoEditando.id);
      toast("Evento borrado");
      cerrarFormulario();
    } catch (err) {
      console.error(err);
      errorFormulario("No se pudo borrar: " + (err.message || err));
    }
  });

  // ---------------- PWA (instalable en el móvil) ----------------
  if ("serviceWorker" in navigator && location.protocol.startsWith("http")) {
    navigator.serviceWorker.register("sw.js").catch(err => console.warn("SW no registrado", err));
  }

  // ---------------- INICIO ----------------
  mostrarInicio("inicio-cargando");
  if (typeof FullCalendar === "undefined") {
    document.getElementById("inicio-cargando").innerHTML =
      '<p class="texto-error">No se pudo cargar el calendario. Revisa tu conexión a internet.</p>';
    return;
  }
  Store.iniciar(alCambiarUsuario);
})();
