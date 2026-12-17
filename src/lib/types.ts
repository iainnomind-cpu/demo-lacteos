// Modelo de datos de Itzania ERP.
// Un solo archivo de tipos compartido por la capa de datos y la interfaz.

export type ID = string;

export type DiaRuta = "martes" | "sabado";

export type Unidad = "kg" | "pieza";

/** Catalogo de productos terminados. */
export interface Producto {
  id: ID;
  nombre: string;
  unidad: Unidad;
  /** Precio de lista (el precio por cliente lo sobreescribe). */
  precio_lista: number;
  /** Peso relativo con el que el producto absorbe el costo de la cuajada. */
  peso_costeo: number;
  /** Se vende a granel por gramos (changui). */
  granel: boolean;
  /** Dias de vida util para alertas de rotacion. */
  vida_dias: number;
  activo: boolean;
}

/** Productores de leche ("lecheros"). */
export interface Proveedor {
  id: ID;
  nombre: string;
  rancho: string;
  telefono: string;
  /** Precio por litro vigente para este proveedor. */
  precio_litro: number;
  activo: boolean;
}

/** Entrega diaria de leche. Cada entrega llega en tambos. */
export interface EntregaLeche {
  id: ID;
  proveedor_id: ID;
  fecha: string; // YYYY-MM-DD
  litros: number;
  precio_litro: number;
  tambos: number;
  nota?: string;
  /** Marca si ya quedo incluida en una liquidacion semanal pagada. */
  pagada: boolean;
}

/** Linea de produccion obtenida de una cuajada. */
export interface CuajadaProducto {
  producto_id: ID;
  kilos: number;
}

/**
 * La cuajada es la unidad de costeo del negocio: un tambo de un lechero
 * identificable que se transforma en varios coproductos.
 */
export interface Cuajada {
  id: ID;
  folio: string;
  fecha: string;
  proveedor_id: ID;
  litros: number;
  /** Costo de insumos directos cargados a la cuajada (cuajo, sal, gas, empaque). */
  insumos_costo: number;
  productos: CuajadaProducto[];
  nota?: string;
}

export type TipoMovimiento =
  | "produccion"
  | "carga"
  | "retorno"
  | "merma"
  | "venta_changui"
  | "ajuste";

/** Kardex de bodega. El signo lo define el tipo de movimiento. */
export interface Movimiento {
  id: ID;
  fecha: string;
  producto_id: ID;
  tipo: TipoMovimiento;
  cantidad: number;
  referencia: string;
}

export interface Cliente {
  id: ID;
  nombre: string;
  /** Persona que recibe la mercancia. */
  contacto: string;
  direccion: string;
  poblacion: string;
  telefono: string;
  lat: number;
  lng: number;
  dias: DiaRuta[];
  orden: number;
  saldo: number;
  nota?: string;
  activo: boolean;
}

/** Precio especial de un producto para un cliente. */
export interface PrecioCliente {
  id: ID;
  cliente_id: ID;
  producto_id: ID;
  precio: number;
}

/** Plantilla de pedido recurrente: lo que esa tienda lleva siempre. */
export interface PedidoRecurrente {
  id: ID;
  cliente_id: ID;
  producto_id: ID;
  cantidad: number;
  dia: DiaRuta;
}

export interface DespachoLinea {
  producto_id: ID;
  cargado: number;
  retornado: number;
  merma: number;
}

export type EstadoDespacho = "planeado" | "en_ruta" | "cerrado";

/** Salida de ruta: carga, venta, retorno y cuadre de efectivo. */
export interface Despacho {
  id: ID;
  fecha: string;
  dia: DiaRuta;
  repartidor: string;
  estado: EstadoDespacho;
  lineas: DespachoLinea[];
  efectivo_contado: number | null;
  nota?: string;
}

export interface VentaLinea {
  producto_id: ID;
  cantidad: number;
  unidad: Unidad | "g";
  precio_unitario: number;
  importe: number;
}

export type CanalVenta = "ruta" | "changui";

export interface Venta {
  id: ID;
  folio: string;
  fecha: string;
  hora: string;
  canal: CanalVenta;
  despacho_id: ID | null;
  cliente_id: ID | null;
  cliente_libre?: string;
  lineas: VentaLinea[];
  total: number;
  pagado: number;
  nota?: string;
}

export type CategoriaGasto =
  | "leche"
  | "insumos"
  | "empaque"
  | "combustible"
  | "mantenimiento"
  | "nomina"
  | "servicios"
  | "otros";

export interface Gasto {
  id: ID;
  fecha: string;
  categoria: CategoriaGasto;
  concepto: string;
  monto: number;
  proveedor?: string;
}

/** Estado completo del sistema. */
export interface DataState {
  productos: Producto[];
  proveedores: Proveedor[];
  entregas: EntregaLeche[];
  cuajadas: Cuajada[];
  movimientos: Movimiento[];
  clientes: Cliente[];
  precios_cliente: PrecioCliente[];
  pedidos_recurrentes: PedidoRecurrente[];
  despachos: Despacho[];
  ventas: Venta[];
  gastos: Gasto[];
}

export type TablaNombre = keyof DataState;
