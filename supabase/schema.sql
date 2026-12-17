-- ============================================================================
-- Itzania Lacteos — esquema de base de datos (PostgreSQL / Supabase)
-- Ejecutar en el SQL Editor del proyecto de Supabase.
--
-- Nota de diseno: las lineas de cuajada, despacho y venta se guardan como
-- jsonb para que la demo sea de una sola tabla por documento. En la fase 1 de
-- implementacion se normalizan a tablas hijas (cuajada_productos,
-- despacho_lineas, venta_lineas) sin cambiar la interfaz de la aplicacion.
-- ============================================================================

create extension if not exists "pgcrypto";

-- ------------------------------------------------------------------ catalogos

create table if not exists productos (
  id            text primary key,
  nombre        text not null,
  unidad        text not null default 'kg' check (unidad in ('kg', 'pieza')),
  precio_lista  numeric(10, 2) not null default 0,
  peso_costeo   numeric(6, 3) not null default 1,
  granel        boolean not null default false,
  vida_dias     integer not null default 15,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now()
);

create table if not exists proveedores (
  id            text primary key,
  nombre        text not null,
  rancho        text,
  telefono      text,
  precio_litro  numeric(10, 2) not null default 0,
  activo        boolean not null default true,
  creado_en     timestamptz not null default now()
);

create table if not exists clientes (
  id         text primary key,
  nombre     text not null,
  contacto   text,
  direccion  text,
  poblacion  text,
  telefono   text,
  lat        numeric(10, 6),
  lng        numeric(10, 6),
  dias       text[] not null default '{}',
  orden      integer not null default 0,
  saldo      numeric(12, 2) not null default 0,
  nota       text,
  activo     boolean not null default true,
  creado_en  timestamptz not null default now()
);

-- -------------------------------------------------------------------- acopio

create table if not exists entregas (
  id            text primary key,
  proveedor_id  text not null references proveedores (id),
  fecha         date not null,
  litros        numeric(10, 2) not null check (litros > 0),
  precio_litro  numeric(10, 2) not null,
  tambos        integer not null default 1,
  nota          text,
  pagada        boolean not null default false,
  creado_en     timestamptz not null default now()
);

create index if not exists entregas_fecha_idx on entregas (fecha);
create index if not exists entregas_proveedor_idx on entregas (proveedor_id, fecha);

-- ---------------------------------------------------------------- produccion

create table if not exists cuajadas (
  id             text primary key,
  folio          text not null unique,
  fecha          date not null,
  proveedor_id   text not null references proveedores (id),
  litros         numeric(10, 2) not null check (litros > 0),
  insumos_costo  numeric(10, 2) not null default 0,
  -- [{ "producto_id": "p-asadero", "kilos": 20 }, ...]
  productos      jsonb not null default '[]'::jsonb,
  nota           text,
  creado_en      timestamptz not null default now()
);

create index if not exists cuajadas_fecha_idx on cuajadas (fecha);
create index if not exists cuajadas_proveedor_idx on cuajadas (proveedor_id, fecha);

-- ---------------------------------------------------------------- inventario

create table if not exists movimientos (
  id           text primary key,
  fecha        date not null,
  producto_id  text not null references productos (id),
  tipo         text not null check (
    tipo in ('produccion', 'carga', 'retorno', 'merma', 'venta_changui', 'ajuste')
  ),
  cantidad     numeric(10, 3) not null check (cantidad >= 0),
  referencia   text,
  creado_en    timestamptz not null default now()
);

create index if not exists movimientos_producto_idx on movimientos (producto_id, fecha);

-- ----------------------------------------------------------------- comercial

create table if not exists precios_cliente (
  id           text primary key,
  cliente_id   text not null references clientes (id) on delete cascade,
  producto_id  text not null references productos (id),
  precio       numeric(10, 2) not null check (precio >= 0),
  unique (cliente_id, producto_id)
);

create table if not exists pedidos_recurrentes (
  id           text primary key,
  cliente_id   text not null references clientes (id) on delete cascade,
  producto_id  text not null references productos (id),
  cantidad     numeric(10, 2) not null check (cantidad > 0),
  dia          text not null check (dia in ('martes', 'sabado')),
  unique (cliente_id, producto_id, dia)
);

-- ---------------------------------------------------------------------- ruta

create table if not exists despachos (
  id                text primary key,
  fecha             date not null,
  dia               text not null check (dia in ('martes', 'sabado')),
  repartidor        text not null,
  estado            text not null default 'planeado'
                    check (estado in ('planeado', 'en_ruta', 'cerrado')),
  -- [{ "producto_id": "...", "cargado": 10, "retornado": 2, "merma": 0 }, ...]
  lineas            jsonb not null default '[]'::jsonb,
  efectivo_contado  numeric(12, 2),
  nota              text,
  creado_en         timestamptz not null default now()
);

create index if not exists despachos_fecha_idx on despachos (fecha);

create table if not exists ventas (
  id            text primary key,
  folio         text not null unique,
  fecha         date not null,
  hora          text,
  canal         text not null check (canal in ('ruta', 'changui')),
  despacho_id   text references despachos (id),
  cliente_id    text references clientes (id),
  cliente_libre text,
  -- [{ "producto_id": "...", "cantidad": 2, "unidad": "kg",
  --    "precio_unitario": 165, "importe": 330 }, ...]
  lineas        jsonb not null default '[]'::jsonb,
  total         numeric(12, 2) not null default 0,
  pagado        numeric(12, 2) not null default 0,
  nota          text,
  creado_en     timestamptz not null default now()
);

create index if not exists ventas_fecha_idx on ventas (fecha);
create index if not exists ventas_cliente_idx on ventas (cliente_id, fecha);
create index if not exists ventas_despacho_idx on ventas (despacho_id);

-- ------------------------------------------------------------------- gastos

create table if not exists gastos (
  id         text primary key,
  fecha      date not null,
  categoria  text not null check (
    categoria in ('leche', 'insumos', 'empaque', 'combustible',
                  'mantenimiento', 'nomina', 'servicios', 'otros')
  ),
  concepto   text not null,
  monto      numeric(12, 2) not null check (monto >= 0),
  proveedor  text,
  creado_en  timestamptz not null default now()
);

create index if not exists gastos_fecha_idx on gastos (fecha);

-- ------------------------------------------------------- usuarios y permisos

-- Rol de cada usuario de Supabase Auth.
create table if not exists perfiles (
  id      uuid primary key references auth.users (id) on delete cascade,
  nombre  text,
  rol     text not null default 'repartidor'
          check (rol in ('dueno', 'produccion', 'repartidor'))
);

create or replace function rol_actual() returns text
language sql stable security definer set search_path = public as $$
  select coalesce((select rol from perfiles where id = auth.uid()), 'anon');
$$;

-- RLS activo en todas las tablas de operacion.
alter table productos            enable row level security;
alter table proveedores          enable row level security;
alter table clientes             enable row level security;
alter table entregas             enable row level security;
alter table cuajadas             enable row level security;
alter table movimientos          enable row level security;
alter table precios_cliente      enable row level security;
alter table pedidos_recurrentes  enable row level security;
alter table despachos            enable row level security;
alter table ventas               enable row level security;
alter table gastos               enable row level security;
alter table perfiles             enable row level security;

-- Lectura: cualquier usuario autenticado del negocio.
do $$
declare t text;
begin
  foreach t in array array[
    'productos', 'proveedores', 'clientes', 'entregas', 'cuajadas',
    'movimientos', 'precios_cliente', 'pedidos_recurrentes',
    'despachos', 'ventas', 'gastos'
  ] loop
    execute format(
      'drop policy if exists lectura_negocio on %I; '
      'create policy lectura_negocio on %I for select to authenticated using (true);',
      t, t
    );
  end loop;
end $$;

-- Escritura de produccion y acopio: dueno y produccion.
do $$
declare t text;
begin
  foreach t in array array['entregas', 'cuajadas', 'movimientos', 'proveedores'] loop
    execute format(
      'drop policy if exists escritura_produccion on %I; '
      'create policy escritura_produccion on %I for all to authenticated '
      'using (rol_actual() in (''dueno'', ''produccion'')) '
      'with check (rol_actual() in (''dueno'', ''produccion''));',
      t, t
    );
  end loop;
end $$;

-- Ruta: el repartidor puede vender y cerrar su despacho.
do $$
declare t text;
begin
  foreach t in array array['ventas', 'despachos'] loop
    execute format(
      'drop policy if exists escritura_ruta on %I; '
      'create policy escritura_ruta on %I for all to authenticated '
      'using (rol_actual() in (''dueno'', ''produccion'', ''repartidor'')) '
      'with check (rol_actual() in (''dueno'', ''produccion'', ''repartidor''));',
      t, t
    );
  end loop;
end $$;

-- Catalogos comerciales, precios y gastos: solo el dueno.
do $$
declare t text;
begin
  foreach t in array array[
    'productos', 'clientes', 'precios_cliente', 'pedidos_recurrentes', 'gastos'
  ] loop
    execute format(
      'drop policy if exists escritura_dueno on %I; '
      'create policy escritura_dueno on %I for all to authenticated '
      'using (rol_actual() = ''dueno'') with check (rol_actual() = ''dueno'');',
      t, t
    );
  end loop;
end $$;

drop policy if exists perfil_propio on perfiles;
create policy perfil_propio on perfiles for select to authenticated
  using (id = auth.uid() or rol_actual() = 'dueno');

-- ------------------------------------------------------------------- vistas

-- Rendimiento por cuajada: base del detector de leche aguada.
create or replace view v_rendimiento_cuajada as
select
  c.id,
  c.folio,
  c.fecha,
  c.proveedor_id,
  p.nombre as proveedor,
  c.litros,
  coalesce((
    select sum((x ->> 'kilos')::numeric)
    from jsonb_array_elements(c.productos) as x
  ), 0) as kilos,
  case when c.litros > 0 then coalesce((
    select sum((x ->> 'kilos')::numeric)
    from jsonb_array_elements(c.productos) as x
  ), 0) / c.litros else 0 end as rendimiento
from cuajadas c
join proveedores p on p.id = c.proveedor_id;

-- Rendimiento acumulado por lechero.
create or replace view v_rendimiento_proveedor as
select
  proveedor_id,
  proveedor,
  count(*) as cuajadas,
  sum(litros) as litros,
  sum(kilos) as kilos,
  case when sum(litros) > 0 then sum(kilos) / sum(litros) else 0 end as rendimiento
from v_rendimiento_cuajada
group by proveedor_id, proveedor;

-- Existencia en bodega por producto.
create or replace view v_stock_bodega as
select
  p.id as producto_id,
  p.nombre,
  coalesce(sum(
    case m.tipo
      when 'produccion' then m.cantidad
      when 'retorno' then m.cantidad
      when 'ajuste' then m.cantidad
      else -m.cantidad
    end
  ), 0) as existencia
from productos p
left join movimientos m on m.producto_id = p.id
group by p.id, p.nombre;

-- Liquidacion semanal de leche.
create or replace view v_liquidacion_semanal as
select
  date_trunc('week', fecha)::date as semana,
  proveedor_id,
  count(*) as entregas,
  sum(litros) as litros,
  sum(litros * precio_litro) as importe,
  bool_and(pagada) as pagada
from entregas
group by 1, 2;
