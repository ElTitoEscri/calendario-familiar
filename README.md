# Calendario Familiar

Una app para el móvil donde cada miembro de la familia apunta sus planes (cada uno con su color) y se ve de un vistazo qué días estáis todos libres para hacer algo juntos.

## Qué hace

- **Calendario** con vista de mes, semana o lista. Cada evento sale del color de quien lo añadió, y los planes familiares salen en verde azulado con una ★.
- **Filtros por persona**: tocando los nombres de arriba se muestran u ocultan sus eventos.
- **Disponibilidad**: los próximos 60 días con un punto por persona (relleno si está ocupado, hueco si está libre). Los días con todos libres salen en verde. Si tocas un día, propones un plan familiar para esa fecha.
- **Permisos**: cada uno edita y borra lo suyo. Los planes familiares los puede editar cualquiera.
- **Tiempo real**: con Firebase configurado, cuando alguien añade algo aparece al momento en los móviles de todos.
- **Se instala en el móvil** como una app (es una PWA) y funciona también sin cobertura.

## Archivos

| Archivo | Para qué sirve |
|---|---|
| `index.html` | La estructura de la página |
| `css/styles.css` | El diseño |
| `js/config.js` | **Lo que se personaliza:** miembros, colores y Firebase |
| `js/store.js` | Guarda y lee los eventos (Firebase o modo demo) |
| `js/app.js` | La lógica: calendario, formulario y disponibilidad |
| `sw.js` + `manifest.json` | Para poder instalarla en el móvil |
| `firestore.rules` | Las reglas de seguridad de la base de datos |

---

## Paso 1: probarla ya (modo demo)

Haz doble clic en `index.html`. Se abre en el navegador en **modo demo**, donde los eventos se guardan solo en ese navegador. Sirve para ver cómo funciona y proponer cambios.

## Paso 2: crear la base de datos compartida (Firebase, gratis)

1. Entra en https://console.firebase.google.com con tu cuenta de Google y pulsa **Crear proyecto**. Ponle un nombre como `calendario-familiar`. Google Analytics no hace falta.
2. **Base de datos**: en el menú, ve a *Compilación → Firestore Database → Crear base de datos*. Elige la ubicación `eur3 (europe-west)` y empieza en **modo de producción**.
3. **Reglas**: en Firestore, abre la pestaña *Reglas* y pega el contenido de `firestore.rules`. **Cambia los correos de ejemplo por los correos de Gmail reales de cada uno** y pulsa *Publicar*.
4. **Login**: ve a *Compilación → Authentication → Comenzar → Google* y actívalo.
5. **Conectar la app**: ve a *Configuración del proyecto* (el engranaje) → *Tus apps* → icono `</>` (Web). Registra la app y copia el objeto `firebaseConfig` que te da. Pega sus valores en `js/config.js`, en el apartado `firebase`.
6. Cambia los nombres de `familia` en `js/config.js` si quieres poner nombres reales.

## Paso 3: publicarla (GitHub Pages, gratis)

1. Crea un repositorio en GitHub, por ejemplo `calendario-familiar`, y sube todos estos archivos.
2. En el repositorio, ve a *Settings → Pages → Branch: main / root → Save*.
3. En un minuto estará en `https://eltitoescri.github.io/calendario-familiar/`.
4. **Importante:** en Firebase, ve a *Authentication → Configuración → Dominios autorizados* y añade `eltitoescri.github.io`. Sin esto el login con Google falla.

> El login con Google no funciona abriendo el archivo con doble clic (`file://`). Con Firebase configurado, pruébala desde la web publicada.

## Paso 4: instalarla en los móviles

- **iPhone (Safari):** abre el enlace, pulsa el botón Compartir y luego **Añadir a pantalla de inicio**.
- **Android (Chrome):** abre el enlace, pulsa el menú ⋮ y luego **Instalar app** (o *Añadir a pantalla de inicio*).

La primera vez, cada uno entra con su cuenta de Google y elige quién es.

## Si cambias algo y no se actualiza en el móvil

Sube la versión en `sw.js` (`calendario-familiar-v1` → `v2`), vuelve a publicar y cierra y abre la app.
