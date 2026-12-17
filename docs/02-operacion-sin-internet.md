# Itzania Lácteos — Operación sin internet

**Documento:** Cambio de arquitectura a local-first
**Fecha:** 2 de diciembre de 2026
**Motivo:** En la planta no hay internet, o es intermitente, y la ruta pasa por zonas sin señal.

---

## 1. El cambio, en una frase

Antes el sistema vivía en la nube y el dispositivo era una ventana. **Ahora el sistema vive en el
dispositivo y la nube es solo un respaldo.** Nada de lo que se captura depende de que haya señal.

Esto no es un parche: cambia dónde está la verdad de los datos. Si Ramón registra una entrega de
leche a las 6 de la mañana sin una barra de señal, esa entrega ya está guardada y contada, y el
balance de la semana ya la incluye.

---

## 2. Qué dependía de internet y cómo quedó

| Pieza | Antes | Ahora |
|---|---|---|
| Que la aplicación abra | Se descargaba de Vercel cada vez | Se instala en el equipo y abre sola, sin red |
| Dónde viven los datos | Supabase (nube) | Base local en el dispositivo (IndexedDB) |
| Guardar una captura | Viaje a la nube, fallaba sin señal | Instantáneo y local; la nube se pone al día después |
| Ticket por WhatsApp | Requería internet | Se guarda en cola y se manda al volver la señal |
| Ticket impreso | Diálogo del navegador | **Impresora térmica por Bluetooth**, sin pasar por la red |
| Mapa de clientes | Mapa embebido de OpenStreetMap | Croquis propio con las coordenadas guardadas |
| Navegar a una tienda | Enlace a Google Maps | Enlace `geo:` que abre la app de mapas con mapas descargados |

---

## 3. Cómo funciona ahora

### La base de datos está en el equipo

Cada celular y cada computadora guarda el sistema completo en su propia base local: productos,
lecheros, clientes, entregas, cuajadas, inventario, rutas, ventas y gastos. Se usa IndexedDB y no el
almacenamiento simple del navegador porque el acopio diario y dos rutas por semana rebasan los 5 MB
del almacenamiento simple en menos de un año.

Todo lo que se captura responde al instante. No hay pantallas de espera, no hay "reintentando",
no hay capturas perdidas.

### La cola de cambios

Cuando el proyecto está conectado a un respaldo en la nube, cada cambio se guarda **además** en una
cola. Al volver la señal el sistema sube la cola solo, en el mismo orden en que se capturó. Si algo
falla se detiene ahí y lo deja en la cola: nunca se descarta un movimiento del negocio.

El estado se ve siempre en la esquina del menú:

- **Guardado en este equipo** — sin respaldo configurado, todo local.
- **Sin conexión · 3 por subir** — trabajando sin señal, con tres cambios en espera.
- **Respaldado en la nube** — al día.

### La aplicación se instala

El sistema es una aplicación instalable. En el celular: abrir con señal una vez, menú del navegador
→ *Agregar a pantalla de inicio*. Queda con su ícono, abre a pantalla completa y ya no necesita
internet. En la computadora de la planta, lo mismo desde Chrome o Edge.

La primera apertura con señal guarda todo lo necesario; de ahí en adelante arranca desde el propio
equipo.

---

## 4. Las tres formas de montarlo

**A. Solo celulares y la computadora de la planta (lo más simple).**
Se instala una vez donde haya señal —en el pueblo, con datos del celular— y a partir de ahí cada
equipo opera por su cuenta, sin internet. Cada dispositivo guarda lo suyo.
*Para quién:* arranque inmediato, un solo usuario por área.

**B. Servidor en la planta, sin internet (lo recomendado al crecer).**
Una computadora o mini-PC en la planta corre el sistema, y un router de WiFi —sin servicio de
internet contratado— da cobertura en la planta. Los celulares entran por la red local, consolidan
ahí sus capturas al regresar de la ruta, y el dueño ve todo junto.
*Para quién:* cuando haya más de un repartidor o se quiera un solo balance consolidado.
*Pendiente:* montar la base en ese servidor. El esquema (`supabase/schema.sql`) y la cola de
sincronización ya están hechos; solo cambia a dónde apunta el sistema.

**C. Respaldo en la nube cuando haya internet (opcional, encima de A o B).**
Si en algún momento llega internet al pueblo o al celular de Ramón, se configuran las credenciales
y el sistema empieza a respaldar sin que nada más cambie en la forma de trabajar.

El respaldo protege contra la pérdida del equipo, que hoy es el único riesgo real de quedarse solo
con la base local.

---

## 4 bis. Cómo decide el sistema dónde guardar

No hay que elegir ni acordarse de nada. La regla es una sola:

> **Siempre guarda en el equipo. Si además hay internet y respaldo configurado, sube una copia.**

En detalle, los cuatro casos posibles:

| Situación | Qué hace |
|---|---|
| Sin respaldo configurado | Guarda local. El sistema funciona completo. No hay cola ni espera |
| Con respaldo y con señal | Guarda local y sube la copia en segundo plano |
| Con respaldo y sin señal | Guarda local y apunta el cambio en la cola |
| Vuelve la señal | Sube la cola sola, en orden, sin que nadie la active |

Lo importante: **guardar nunca espera a la red**. La captura responde al instante en los cuatro
casos. Subir es una tarea aparte, que ocurre atrás y puede tardar lo que tenga que tardar.

### El primer respaldo sube el historial completo

El negocio puede operar meses sin respaldo. El día que se contrate uno, el sistema detecta que es
la primera vez y **sube todo lo que hay en el equipo**: acopio, cuajadas, inventario, clientes,
rutas, ventas y gastos, no solo lo nuevo. De ahí en adelante basta con la cola de cambios.

Sin esto, todo lo capturado antes de contratar el respaldo se quedaría fuera de la nube para
siempre, que es justo lo que no se quiere de un respaldo.

### Dar de alta un equipo nuevo

En *Balance semanal → Dónde están guardados los datos* está el botón **Traer el respaldo a este
equipo**: descarga la nube y deja el equipo nuevo con todo el historial. Es también la forma de
recuperar un celular perdido o cambiado.

No se usa en la operación diaria: ahí manda lo local.

---

## 5. El ticket sin internet

**Impresora térmica Bluetooth de 58 mm** (la de ~$500 que ya tenía contemplada el cliente). Se
conecta directo del celular a la impresora: no pasa por internet, así que imprime igual en una
tienda sin señal. La primera vez se elige la impresora en una lista; después imprime con un toque.

**WhatsApp** sí necesita internet, no hay vuelta. Cuando no hay señal el botón cambia a *Guardar
para mandar con señal*: el ticket queda en una lista y, al volver la cobertura, el sistema avisa
cuántos quedaron pendientes y se mandan con un toque, sin tener que acordarse de cuáles eran.

---

## 6. El mapa sin internet

El croquis de clientes se dibuja con las coordenadas guardadas en el equipo, así que se ve igual sin
señal, con el orden de visita y la hoja de ruta completa.

Para navegar, cada parada abre la aplicación de mapas del celular con un enlace `geo:`. Si se
descarga la zona una sola vez con wifi —en Google Maps: Menú → Mapas sin conexión → descargar
Tamazula— la navegación funciona todo el año sin datos.

---

## 7. Lo que hay que hacer en el arranque

1. Instalar la aplicación en los equipos, una vez, donde haya señal.
2. Comprar la impresora térmica Bluetooth de 58 mm y emparejarla con el celular de la ruta.
3. Descargar la zona de Tamazula en la app de mapas de cada celular de ruta.
4. Capturar las coordenadas reales de cada tienda en la primera visita, con el botón
   *Usar mi ubicación* de la ficha del cliente.
5. Decidir si se monta el servidor de planta (opción B) desde el inicio o más adelante.

---

## 8. Límites, dichos con claridad

- **Un dispositivo, su propia base.** Con la opción A, lo capturado en el celular de la ruta vive en
  ese celular hasta que se monte el servidor de planta o el respaldo en la nube. Si se pierde el
  equipo, se pierde lo que no se haya respaldado. Es el motivo principal para pasar a B o C.
- **La instalación necesita señal una vez.** Después no, pero la primera carga sí.
- **Las actualizaciones del sistema llegan cuando hay señal.** Sin conexión, el equipo sigue
  trabajando con la versión que tiene, que es el comportamiento correcto.
- **La impresión por Bluetooth funciona en Android con Chrome.** En iPhone el navegador no permite
  Bluetooth: ahí el ticket se manda por WhatsApp o se imprime por el diálogo del sistema.
