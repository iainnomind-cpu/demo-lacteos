# Itzania ERP — demo funcional

Sistema de control a la medida para **Itzania Lácteos**, quesería artesanal de Tamazula.
Construido a partir del levantamiento de requerimientos de la reunión con Ramón y Adriana.

- Análisis, necesidades y propuesta: [`docs/01-analisis-necesidades-y-propuesta.md`](docs/01-analisis-necesidades-y-propuesta.md)
- Operación sin internet: [`docs/02-operacion-sin-internet.md`](docs/02-operacion-sin-internet.md)
- Stack: **Node.js + TypeScript + Next.js 15 (App Router) + Tailwind CSS 4**, con la base de datos
  **en el propio dispositivo** (IndexedDB) y **Supabase opcional** como respaldo

---

## Qué incluye la demo

| Módulo | Ruta | Qué hace |
|---|---|---|
| Tablero | `/` | Indicadores de la semana, alertas de rendimiento, faltantes de ruta y diferencias de caja |
| Acopio de leche | `/acopio` | Captura de la entrega diaria por lechero, matriz semanal y padrón de proveedores |
| Liquidación semanal | `/acopio/liquidacion` | Lo que se le paga a cada lechero, con comprobante imprimible por proveedor |
| Cuajadas | `/produccion` | Registro de cada tambo, rendimiento kg/L, costeo del lote y costo real por kilo |
| Calidad de leche | `/calidad` | Rendimiento por lechero, alerta de leche rebajada y tambos bajo umbral |
| Inventario | `/inventario` | Existencia en bodega y en ruta, valor al costo, merma, ajustes y kardex |
| Clientes | `/clientes` | Ficha de tienda, persona que recibe, precios especiales y pedido fijo |
| Mapa de clientes | `/clientes/mapa` | Croquis de ubicaciones, orden de visita y hoja de ruta con navegación |
| Rutas y pedidos | `/rutas` | Pedido del día por tienda y carga sugerida para la camioneta |
| Despacho y cuadre | `/despacho` | Salida, venta, retorno, merma y cuadre de efectivo por repartidor |
| Punto de venta | `/pos` | Venta en ruta y a granel por gramos, con ticket de 58 mm y envío por WhatsApp |
| Gastos | `/gastos` | Egresos por categoría y concepto |
| Balance semanal | `/reportes` | Estado de resultados, producción contra venta, margen por producto y por cliente |

---

## Funciona sin internet

En la planta no hay internet y la ruta pasa por zonas sin señal, así que el sistema es
**local-first**: la verdad de los datos vive en el dispositivo y la nube es solo un respaldo.

- **Base local en cada equipo** (IndexedDB): toda captura se guarda al instante, con o sin señal.
- **Aplicación instalable** (service worker + manifest): abre y opera con el celular en modo avión.
- **Cola de sincronización**: lo capturado sin conexión se sube solo cuando vuelve la señal, en
  orden, y si algo falla se queda en la cola en lugar de perderse.
- **Estado visible** en el menú: *Guardado en este equipo* / *Sin conexión · N por subir* /
  *Respaldado en la nube*.

Lo que dependía de internet quedó así:

| Función | Sin internet |
|---|---|
| Ticket impreso | Impresora térmica Bluetooth de 58 mm, directo del celular |
| Ticket por WhatsApp | Se guarda en cola y se manda al volver la señal |
| Mapa de clientes | Croquis propio con las coordenadas guardadas en el equipo |
| Navegar a una tienda | Enlace `geo:` que abre la app de mapas con la zona descargada |

El detalle, las tres formas de montarlo y los límites están en
[`docs/02-operacion-sin-internet.md`](docs/02-operacion-sin-internet.md).

### Comprobar la operación sin conexión

El service worker solo se registra en una compilación de producción:

```powershell
npm run build; if ($?) { npm start }
```

Abre http://localhost:3000, navega por los módulos una vez, y después en las herramientas del
navegador: pestaña **Red → Sin conexión**, y recarga. El sistema sigue abriendo y operando.

---

## Correr la demo

```powershell
npm install
```

```powershell
npm run dev
```

Abre http://localhost:3000.

### Modo demo (predeterminado)

Sin credenciales de Supabase, el sistema arranca con **datos semilla realistas** de las últimas tres
semanas (acopio diario, cuajadas, dos rutas por semana, venta en changüí y gastos) y guarda lo que
captures en el navegador. Todo es funcional: puedes registrar entregas, cuajadas, abrir una ruta,
vender, cerrar con cuadre de caja y ver cómo cambian los reportes.

Para volver al estado original: **Balance semanal → Reiniciar datos de la demo**.

### Modo Supabase

1. Crea un proyecto en Supabase.
2. En el SQL Editor ejecuta, en este orden:
   - `supabase/schema.sql` (tablas, índices, RLS por rol y vistas de rendimiento)
   - `supabase/seed.sql` (productos, lecheros, clientes, precios y pedidos fijos reales)
3. Copia `.env.example` a `.env.local` y llena:

```
NEXT_PUBLIC_SUPABASE_URL=https://xxxxx.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=xxxxx
```

4. Reinicia `npm run dev`. La aplicación detecta las credenciales y pasa a leer y escribir en
   PostgreSQL sin ningún otro cambio.

---

## Despliegue en Vercel

1. Sube el proyecto a un repositorio de Git.
2. En Vercel: **New Project → importar el repositorio**. Next.js se detecta solo.
3. Agrega las variables de entorno `NEXT_PUBLIC_SUPABASE_URL` y `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   (omítelas si quieres presentar en modo demo).
4. Deploy. No hace falta configuración adicional.

---

## Estructura

```
docs/      Análisis de requerimientos y propuesta de sistema
supabase/  schema.sql (estructura, RLS y vistas) y seed.sql (catálogos)
src/app/   Una carpeta por módulo del sistema
src/lib/   types.ts (modelo), calc.ts (reglas de negocio), store.tsx (estado y
           operaciones), db.ts (base local IndexedDB), repo.ts (capa local-first y
           cola de sincronización), impresora.ts (térmica Bluetooth),
           envios.ts (WhatsApp en cola), demo-data.ts (semilla)
public/    sw.js (service worker), manifest.webmanifest, iconos
src/components/  Interfaz compartida
```

Las reglas de negocio están concentradas en `src/lib/calc.ts`: costeo por cuajada, rendimiento por
lechero, existencia en bodega y en ruta, precio efectivo por cliente, carga sugerida, cuadre de
despacho y balance semanal.

---

## Supuestos a calibrar con el cliente

1. **Peso de costeo** de cada producto, que reparte el costo del tambo entre los coproductos.
2. **Umbral de rendimiento** para la alerta de leche rebajada (hoy: 8% por debajo del promedio propio).
3. Precio por litro vigente de cada lechero y lista de precios especiales por tienda.
4. Direcciones y coordenadas reales de los clientes (se capturan con el celular en la primera visita).
5. Usuarios y roles: dueño, producción y repartidor (el esquema ya trae las políticas RLS).

## Notas técnicas

- Las líneas de cuajada, despacho y venta se guardan como `jsonb`. En la fase 1 se normalizan a
  tablas hijas sin cambiar la interfaz.
- `npm audit` reporta dos avisos heredados de dependencias internas de Next.js (`postcss` anidado);
  se resuelven con la siguiente versión mayor de Next y no afectan la ejecución.

---

## Criterios de diseño

El sistema es un instrumento de trabajo, no un sitio de marketing. Tres reglas lo gobiernan:

1. **El color siempre quiere decir lo mismo.** Este es el código, y es el mismo en los trece módulos:

   | Color | Significa | Dónde aparece |
   |---|---|---|
   | **Azul** | Lo que entra al negocio | Litros acopiados, leche procesada, paradas de ruta, clientes |
   | **Ámbar** | Lo que cuesta o hay que vigilar | Producción, inventario, gastos, pago a lecheros |
   | **Verde** | Dinero que entra y lo que está en orden | Venta, utilidad, caja que cuadra, existencia suficiente |
   | **Rojo** | Problema que hay que atender | Faltante, merma, caja descuadrada, leche rebajada, agotado |

   El estado se ve de cuatro formas, de menor a mayor urgencia: la barra de color de cada cifra, la
   etiqueta de la fila, el **fondo teñido de la fila entera** cuando hay problema, y la etiqueta de
   relleno macizo para lo que no se puede pasar por alto.

2. **El tablero abre con un semáforo.** Cuatro luces —calidad de la leche, producto para la próxima
   ruta, caja y margen— responden "¿qué necesita atención hoy?" antes de cualquier número.

3. **Una pantalla, un botón primario.** El resto de acciones van calladas. El color nunca se usa para
   decorar un botón: la acción principal va en tinta.

Paleta: fondo `#E6EAE8`, paneles blancos, tinta `#141A18`, y las cuatro señales en tres intensidades
(texto con contraste AA, "vivo" para marcas y barras, "tenue" para fondos).
Tipografía: Archivo, una sola familia. Etiquetas en minúscula, nunca en versalitas.

En el celular el menú lateral se convierte en una hoja de pantalla completa, los campos miden 44px para
el dedo, y el menú avisa cuando hay una ruta abierta o falta producto para la próxima salida.
