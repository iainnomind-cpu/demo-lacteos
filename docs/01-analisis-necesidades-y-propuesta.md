# Itzania Lácteos — Análisis del levantamiento, necesidades y propuesta de sistema

**Documento:** Análisis de requerimientos y propuesta de solución
**Cliente:** Itzania Lácteos (quesería artesanal) — contacto principal: Ramón; participa también Adriana
**Fuente:** Transcripción de la reunión de levantamiento (`Itzania lacteos.pdf`)
**Fecha del documento:** 1 de diciembre de 2026
**Elaboró:** Equipo de desarrollo
**Entregable asociado:** Demo funcional (Node.js + TypeScript + Next.js), **local-first: opera sin internet**

> **Actualización del 2 de diciembre de 2026.** El cliente informó que en la planta no hay internet o es muy
> limitado. La arquitectura cambió de "nube primero" a **local-first**: los datos viven en el dispositivo y la
> nube pasó a ser un respaldo opcional. La necesidad implícita I11 dejó de ser una mejora y se volvió la
> condición de que el sistema sirva. El detalle está en [`02-operacion-sin-internet.md`](02-operacion-sin-internet.md).

---

## 1. Resumen ejecutivo

Itzania Lácteos es una quesería artesanal que compra leche a productores locales ("lecheros"), transforma esa leche en siete productos (asadero, fresco, cotija, crema, jocoque, requesón y queso horneado) y los distribuye en dos rutas semanales a tiendas de Tamazula y alrededores.

El negocio **funciona y es rentable, pero opera completamente en papel y en la cabeza de una sola persona**. Ramón es el único que conoce la ruta, el único que compra insumos, el único que sabe los precios por cliente y el único que lleva las cuentas. No existe un registro estructurado de nada: ni de la leche que entra, ni de lo que se gastó, ni de lo que se vendió a cada tienda.

El problema de fondo no es "falta de software": es que **el negocio no puede crecer ni delegar porque la información no existe fuera de Ramón**. Textualmente en la reunión: *"básicamente Ramón es el único que sabe dónde están los clientes"*, y su objetivo declarado es *"ya empezar a delegar la ruta"*.

La propuesta es un **ERP ligero vertical para quesería artesanal**, enfocado en cuatro cadenas de valor que hoy están desconectadas:

1. **Acopio de leche** (quién entregó, cuánto, cuánto se le paga, liquidación semanal).
2. **Producción por cuajada/tambo** (cuánta leche entró, cuántos kilos salieron, rendimiento y costo real por kilo).
3. **Inventario y ruta** (carga de salida, venta en ruta, retorno y cotejo contra efectivo).
4. **Clientes y venta** (catálogo con ubicación en mapa, precios por cliente, pedidos recurrentes, ticket digital o impreso).

---

## 2. Situación actual del negocio

### 2.1 Perfil operativo

| Dimensión | Situación actual |
|---|---|
| Giro | Producción artesanal y distribución de lácteos |
| Productos | Queso asadero, queso fresco, queso cotija, crema, jocoque, requesón, queso horneado |
| Materia prima crítica | Leche cruda, entregada **diariamente** por productores locales |
| Pago a proveedores de leche | **Semanal**, por volumen acumulado |
| Unidad de producción | El **tambo** (cada cuajada se hace por tambo; no hay tina de cuajo) |
| Presentación de venta | Preempaquetado por kilo y medio kilo; el **horneado** se vende por pieza / media pieza y a granel en el changüí |
| Canales | Dos rutas de distribución por semana (martes y sábado) + venta a granel en changüí |
| Frecuencia por cliente | Unos clientes 1 vez por semana, otros 2 veces por semana |
| Precios | Diferenciados por cliente/volumen (hay precios "más bajos" con criterio propio) |
| Cobranza | **100% efectivo**. No se emite factura. No se aceptan tarjetas |
| Personal en ruta | Ramón y un acompañante; hoy no hay repartidores adicionales |
| Conectividad | Sí hay internet en el sitio y facilidad para tenerlo (confirmado en reunión) |

### 2.2 Cómo se registra hoy la información

- **Ventas:** en papel. Se sabe el total del día ("vendí 50 kilos de asadero"), **no** lo vendido a cada tienda.
- **Gastos / compras de insumos:** en papel y de forma aproximada. Se tiene *"un aproximado de cuánto se gastó, pero no un exacto de cuánto gastaron y en qué gastaron cada cosa"*.
- **Acopio de leche:** no hay registro formal; se liquida de memoria/papel al final de la semana.
- **Producción:** no hay control. Se estima globalmente: *"gasté $5,000 en asadero y saqué tantos kilos"*.
- **Costos:** conocen de forma empírica el costo y el precio de venta por kilo, pero **no se calcula con datos reales por lote**.
- **Clientes y ruta:** sólo en la memoria de Ramón. No hay direcciones escritas ni ubicaciones.
- **Control de carga:** salen "con un control" en papel y al regresar revisan el sobrante, sin historial ni cotejo sistemático.

### 2.3 Riesgos concretos de la situación actual

1. **Riesgo de continuidad (crítico).** Si Ramón falta un día, la ruta no sale: nadie más sabe dónde están los clientes ni cuánto compra cada uno. Es un punto único de falla sobre el 100% del ingreso.
2. **Imposibilidad de delegar.** No se puede contratar un repartidor porque no hay nada que entregarle: ni ruta, ni direcciones, ni pedidos, ni precios.
3. **Costos reales desconocidos.** Sin rendimiento por cuajada no se sabe si un producto gana o pierde dinero, ni se puede defender un precio.
4. **Fraude en materia prima no medible.** Problema reconocido explícitamente: **los lecheros entregan "agua con leche"**. Hoy se detecta por intuición al cuajar el tambo, sin evidencia histórica por proveedor.
5. **Fuga de efectivo no detectable.** Al ser todo efectivo y sin detalle por tienda, no hay forma de cotejar "lo que salió" contra "lo que se cobró".
6. **Inventario invisible.** No se sabe en tiempreal qué hay en cámara, qué está comprometido para la ruta y qué regresó.
7. **Decisiones sin datos.** No existe un balance semanal real, que es justamente el ciclo natural del negocio (la leche se paga semanalmente).

---

## 3. Necesidades detectadas

### 3.1 Necesidades explícitas (dichas textualmente en la reunión)

| # | Necesidad | Evidencia en la reunión |
|---|---|---|
| E1 | Control de materia prima (leche) por proveedor lechero | *"Yo lo que quiero es un control de materia prima, que es la leche... porque son primarios lecheros"* |
| E2 | Registro de entrega diaria por lechero con pago semanal | *"Miriam del Toro entregó 50 litros y se le pagó tanto"* / *"Semanal, porque se paga la leche semanal"* |
| E3 | Control de producción (cuánto se produjo de cada producto) | *"Y ahí la producción y venta"* |
| E4 | Control de gastos con detalle de **en qué** se gastó | *"no un exacto de cuánto gastaron y en qué gastaron cada cosa"* |
| E5 | Costo por kilo y precio de venta por producto | *"de ahí pueden estimar cuánto les costó por kilo de cotija y cuánto vendieron"* |
| E6 | Registro de venta **por tienda**, no sólo el total del día | *"no exactamente cuánto le vendiste a cada tienda. — No."* |
| E7 | Catálogo de clientes con persona que recibe, dirección y productos | *"la persona que recibe, la dirección de la tienda y los productos que compran"* |
| E8 | Visualización de clientes en mapa | *"incluso que los puedas visualizar en el mapa"* |
| E9 | Pedidos preasignados por tienda para delegar la ruta | *"ya nada más decirme: en la tienda de la garita son 10 kilos a la semana, ve y llévalos. Y esta es la dirección"* |
| E10 | Ticket de venta (digital por WhatsApp y/o impreso en térmica) | *"se le haga un ticket de mil pesos... no impreso, sino por WhatsApp se lo puede mandar"* / *"habría que comprar las impresoras... como 500 pesos"* |
| E11 | Control de carga de salida y retorno de ruta | *"salen con un control. Y cuando regresan, revisan cuánto les quedó"* |
| E12 | Punto de venta para granel (changüí), por gramos y por dinero | *"en el changüí ahí sí vendemos a granel... lo saque ya por gramos y lo saque también en dinero"* |
| E13 | Cotejo de venta registrada vs. efectivo físico | *"hacen el cotejo de cuánto se vendió y realmente cuánto traen en físico"* |
| E14 | Balance **semanal** | *"¿qué les sirve, un balance diario o semanal? — Semanal"* |
| E15 | Inventario de producto terminado | *"cuánto tienes en inventario, a la salida, al regreso"* |

### 3.2 Necesidades implícitas (no pedidas, pero que el negocio requiere)

| # | Necesidad implícita | Por qué surge |
|---|---|---|
| I1 | **Trazabilidad de rendimiento por tambo y por proveedor** | El problema de "leche con agua" sólo se vuelve medible comparando litros entregados contra kilos obtenidos por tambo. Como cada cuajada = un tambo de un lechero identificable, el sistema puede calcular rendimiento (kg/L) por proveedor y alertar desviaciones. Ramón hoy lo detecta "a ojo"; el sistema lo convierte en evidencia para negociar o cortar al proveedor |
| I2 | **Costeo real por lote y costo promedio ponderado por producto** | Piden costo por kilo (E5), pero sin repartir el costo del lote entre los coproductos de la cuajada el dato no es confiable. Una cuajada produce asadero *y* requesón *y* jocoque del mismo tambo: hay que distribuir el costo |
| I3 | **Lista de precios por cliente** | Dijeron que hay precios distintos por cliente, pero no pidieron administrarlos. Al delegar la ruta, un repartidor que no sabe el precio de cada tienda cobra mal: el precio debe viajar con el pedido |
| I4 | **Plantilla de pedido recurrente por cliente y día de ruta** | La ruta tiene patrón fijo (semanal / 2× por semana). Para "sólo decirle al repartidor qué llevar" hace falta una plantilla que genere la carga sugerida automáticamente |
| I5 | **Cálculo de carga sugerida de ruta** | Si el sistema conoce los pedidos del día, puede decir exactamente cuántos kilos de cada producto subir a la camioneta, evitando sobrecarga (merma) o falta (venta perdida) |
| I6 | **Cuadre de caja por ruta y por repartidor** | El cotejo (E13) sólo tiene valor si está asociado a un responsable. Con efectivo al 100% y personal nuevo, esto es el control antifraude básico |
| I7 | **Roles y permisos** | Al delegar, el repartidor no debe ver costos de producción ni márgenes; el dueño sí. Sin esto, delegar expone información sensible del negocio |
| I8 | **Cuentas por cobrar (fiado)** | Aunque "todo es efectivo", en distribución a tiendas el fiado aparece solo. Conviene dejar el saldo por cliente desde el día uno, aunque arranque en cero |
| I9 | **Caducidad / rotación de inventario (PEPS)** | El queso fresco y la crema son perecederos. El inventario por lote con fecha permite despachar lo más viejo primero y medir merma |
| I10 | **Registro de merma y devoluciones** | El producto que regresa de ruta no siempre es revendible. Sin registrarlo, el inventario miente y el costeo se distorsiona |
| I11 | **Operación sin internet, no solo tolerante** | En la reunión se dijo que había internet en la planta. Al revisarlo con el cliente resultó inexistente o intermitente, y la ruta pasa por zonas sin señal. Es la necesidad que define la arquitectura: el sistema completo tiene que funcionar con el equipo desconectado |
| I12 | **Historial de precios de compra de leche** | El precio por litro se mueve por temporada; el costeo histórico necesita el precio vigente en la fecha, no el actual |
| I13 | **Indicadores de margen por producto y por cliente** | Con costo real y precio por cliente se puede saber qué tienda y qué producto realmente dejan dinero — hoy es completamente desconocido |
| I14 | **Respaldo de la información del negocio** | El papel se pierde, se mancha y se moja. La digitalización es, por sí misma, continuidad del negocio |

### 3.3 Exclusiones acordadas (no entran al alcance)

- **Recetario / formulación.** Se ofreció y lo rechazaron explícitamente (*"¿te interesa que tuviera un recetario? — No"*). El sistema registra litros que entran y kilos que salen, sin receta obligatoria.
- **Facturación electrónica (CFDI).** No la piden ni la emiten sus clientes.
- **Pagos con tarjeta / terminal.** No aplica, todo es efectivo.
- **Registro de análisis de calidad de laboratorio.** Preguntado y descartado en la reunión; se resuelve indirectamente vía rendimiento por tambo (I1).

---

## 4. Propuesta de sistema

### 4.1 Concepto

**Itzania ERP** — sistema web responsive (usable desde el celular en ruta y desde computadora en la planta) que cubre el ciclo completo:

```
  LECHEROS ──► ACOPIO ──► CUAJADA/PRODUCCIÓN ──► INVENTARIO ──► CARGA DE RUTA ──► VENTA ──► CUADRE DE CAJA
     │            │              │                                                  │            │
     └─ Liquidación semanal      └─ Rendimiento kg/L y costo real por kilo           │            └─ Balance semanal
                                                                                     └─ Ticket WhatsApp / impresora térmica
```

### 4.2 Módulos

| Módulo | Qué resuelve | Necesidades cubiertas |
|---|---|---|
| **1. Tablero (Dashboard)** | Foto del día y de la semana: litros acopiados, kilos producidos, venta, costo, margen, alertas de rendimiento y de inventario | E14, I13 |
| **2. Proveedores de leche (Acopio)** | Padrón de lecheros, captura de entrega diaria (litros + precio vigente), acumulado semanal y **liquidación imprimible** por proveedor | E1, E2, I12 |
| **3. Producción (Cuajadas)** | Cada cuajada = un tambo con origen identificado. Se capturan litros de entrada y kilos obtenidos por producto. El sistema calcula **rendimiento (kg/L)**, **costo real del lote** y **costo por kilo** distribuido entre coproductos | E3, E5, I1, I2 |
| **4. Control de calidad por rendimiento** | Comparativo de rendimiento histórico por lechero y alerta cuando un tambo rinde por debajo del umbral (detector de leche aguada basado en datos) | I1 |
| **5. Inventario** | Existencias por producto y por lote con fecha, estados (disponible / comprometido en ruta / vendido / merma), movimientos y rotación PEPS | E15, I9, I10 |
| **6. Clientes y mapa** | Ficha por cliente: nombre de la tienda, persona que recibe, dirección, teléfono (WhatsApp), coordenadas, día(s) de ruta, frecuencia, **lista de precios propia** y pedido recurrente. Vista de mapa con todos los puntos | E7, E8, I3 |
| **7. Rutas y pedidos** | Rutas por día (martes / sábado), orden de visita, generación automática de los **pedidos del día** a partir de las plantillas recurrentes y **carga sugerida** total para la camioneta | E9, I4, I5 |
| **8. Despacho y retorno** | Salida con carga registrada, captura de entregas en ruta, retorno con sobrante y **cotejo automático** (salida − entregado = retorno esperado) | E11, E13, I6, I11 |
| **9. Punto de venta (ruta y changüí)** | Venta rápida: por pieza, por kilo y **a granel por gramos** (captura del peso de la báscula), con cálculo de importe; genera **ticket** para enviar por WhatsApp o imprimir en térmica | E6, E10, E12 |
| **10. Gastos y compras** | Registro de egresos **por categoría y concepto** (leche, cuajo, sal, empaque, gas, combustible, mantenimiento, nómina), con comprobante opcional | E4 |
| **11. Reportes y balance semanal** | Balance semanal del negocio: ingresos, costo de leche, otros gastos, utilidad; producción vs. venta; margen por producto y por cliente; liquidación de lecheros | E14, I13 |
| **12. Usuarios y roles** | Dueño (todo), Producción (acopio, cuajadas, inventario), Repartidor (sólo su ruta, sin costos ni márgenes) | I7 |

### 4.3 Reglas de negocio clave del diseño

1. **La cuajada es la unidad de costeo.** Un tambo de leche de un proveedor → una cuajada → varios productos. El costo del lote = litros × precio/litro + insumos directos cargados a la cuajada. Ese costo se distribuye entre los coproductos por **peso ponderado configurable** (el asadero absorbe más costo que el requesón, que es subproducto).
2. **Rendimiento = kilos equivalentes obtenidos / litros de entrada.** Es el indicador de calidad de la leche y la base del detector de adulteración. El umbral se configura por producto y se calibra con el histórico del propio negocio.
3. **Precio efectivo = precio especial del cliente, si existe; si no, precio de lista del producto.** El repartidor nunca decide el precio.
4. **Inventario comprometido ≠ inventario vendido.** Al cargar la camioneta el producto cambia a "en ruta"; sólo se descarga definitivamente al registrar la entrega. El sobrante regresa a disponible o se marca como merma.
5. **La semana es el periodo contable natural.** Corte semanal alineado al pago de la leche; todos los reportes principales son semanales.
6. **Todo en efectivo, con cuadre obligatorio.** Cada ruta cerrada exige capturar el efectivo físico; la diferencia queda registrada y visible.

### 4.4 Arquitectura técnica

| Capa | Tecnología | Razón |
|---|---|---|
| Frontend / Backend | **Next.js 16 (App Router) + TypeScript** | Un solo proyecto, render en servidor para el tablero y Server Actions para la captura; responsive para uso en celular en ruta |
| Base de datos | **IndexedDB en el dispositivo** | La verdad de los datos vive en el equipo: toda captura responde al instante y sobrevive sin señal |
| Respaldo (opcional) | **Supabase (PostgreSQL)** | Cuando hay internet: respaldo, consolidación entre equipos y Row Level Security por rol. El sistema funciona completo sin él |
| Autenticación | **Supabase Auth** | Usuarios por rol (dueño, producción, repartidor) sin construir login propio |
| Instalación | **Aplicación instalable (PWA)** | Se instala una vez donde haya señal y después abre y opera sin red. Se puede servir desde Vercel o desde una computadora en la propia planta por WiFi local |
| Estilos | **Tailwind CSS** | Interfaz de botones grandes y legible, pensada para el celular y la mano del repartidor |
| Mapa | Mapa embebido con coordenadas de cliente | Visualización de clientes y orden de ruta (E8) |
| Ticket | Plantilla de ticket 58 mm → enlace de WhatsApp y/o impresión térmica | Cubre las dos formas pedidas (E10) |
| Operación sin red | Service worker + cola de cambios | La aplicación abre sin internet y lo capturado se sube solo al volver la señal (I11) |
| Ticket impreso | Impresora térmica Bluetooth de 58 mm | Imprime sin pasar por la red, en cualquier tienda (E10) |

### 4.5 Modelo de datos (resumen)

```
proveedores_leche ──< entregas_leche >── (semana) ──> liquidaciones_leche
productos ──< precios_cliente >── clientes ──< pedidos_recurrentes
entregas_leche ──> cuajadas ──< cuajada_productos ──> lotes_inventario
lotes_inventario ──< movimientos_inventario
rutas ──< ruta_dias ──< despachos ──< despacho_lineas (carga)
despachos ──< ventas ──< venta_lineas ──> tickets
gastos (categoría, concepto, monto, fecha, comprobante)
usuarios (rol)
```

### 4.6 Alcance de la demo funcional entregada

La demo incluye los módulos 1, 2, 3, 4, 5, 6, 7, 8, 9, 10 y 11 operando con datos semilla realistas (los siete productos, lecheros, clientes de Tamazula y las dos rutas), con:

- esquema SQL completo listo para ejecutar en Supabase (`supabase/schema.sql`),
- datos semilla (`supabase/seed.sql`),
- capa de datos que usa Supabase cuando hay credenciales y un **modo demo en memoria** cuando no las hay, para poder presentar sin conexión a base de datos,
- operación completa sin internet: base local, aplicación instalable y cola de sincronización.

El módulo 12 (usuarios y roles) se entrega como diseño de políticas en el esquema; el login real se activa en la fase de implementación.

### 4.7 Plan de implementación sugerido

| Fase | Contenido | Duración estimada |
|---|---|---|
| **0. Demo y validación** | Presentación de esta demo, ajuste de productos, precios y clientes reales | ya entregada |
| **1. Núcleo productivo** | Acopio de leche + liquidación semanal + cuajadas con rendimiento y costo | 2 semanas |
| **2. Comercial** | Clientes, mapa, precios por cliente, pedidos recurrentes, inventario | 2 semanas |
| **3. Ruta y caja** | Despacho/retorno, POS con granel, ticket WhatsApp e impresora térmica, cuadre | 2 semanas |
| **4. Control** | Reportes, balance semanal, alertas de rendimiento, roles y capacitación | 1–2 semanas |

**Requerimiento de hardware del cliente:** un celular Android por repartidor, impresora térmica Bluetooth 58 mm (~$500 MXN, ya contemplada por el cliente) y la báscula que ya usan.

---

## 5. Beneficios esperados

1. **El negocio deja de depender de una sola persona.** La ruta, las direcciones, los precios y los pedidos quedan en el sistema: se puede contratar un repartidor y que salga el primer día.
2. **Costo real por kilo, por producto y por lote.** Base para fijar precios con criterio y detectar productos que no dejan margen.
3. **Evidencia dura contra la leche adulterada.** Rendimiento histórico por lechero: se negocia o se corta con datos, no con sospechas.
4. **Cuadre de efectivo en cada ruta.** Control antifraude indispensable al delegar el manejo de dinero.
5. **Liquidación semanal de lecheros en minutos** y sin discusiones, con comprobante por proveedor.
6. **Inventario confiable**, con merma y devoluciones visibles.
7. **Balance semanal real** del negocio, en la misma periodicidad en la que ya piensan.
8. **Información respaldada**, accesible desde cualquier lugar y a prueba de pérdida de papeles.

---

## 6. Supuestos y puntos a confirmar con el cliente

1. **Distribución de costo entre coproductos de una cuajada:** la demo usa pesos ponderados por defecto; hay que calibrarlos con Ramón.
2. **Umbral de rendimiento normal (kg/L)** por producto, para la alerta de leche aguada.
3. **Precio por litro de leche vigente** y si varía por proveedor.
4. **Lista de clientes reales con direcciones y coordenadas** (se capturan en la primera visita con el celular).
5. **Criterio de precios diferenciados:** en la reunión quedó indicado que hay precios más bajos por volumen; falta la regla exacta.
6. **Cuántos usuarios** y si habrá más de un repartidor desde el inicio.
7. **Manejo de fiado:** si de facto existe en alguna tienda, para activar cuentas por cobrar.

---

## 7. Conclusión

Itzania Lácteos no necesita un ERP corporativo: necesita **convertir en datos lo que hoy vive en papel y en la memoria de Ramón**, en el orden exacto en el que el negocio ocurre — leche que entra, cuajada que rinde, inventario que sale a la ruta, venta que entra en efectivo y balance al cierre de la semana.

La propuesta es deliberadamente vertical: cada módulo responde a una frase dicha en la reunión, y la columna vertebral del sistema (la cuajada por tambo) es la que simultáneamente resuelve el costeo real y el problema de la leche adulterada. Eso es lo que hace que el sistema sea *a la medida* y no un paquete genérico de inventarios.
