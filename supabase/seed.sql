-- ============================================================================
-- Datos iniciales de Itzania Lacteos: catalogos reales del negocio.
-- Ejecutar despues de schema.sql.
-- El historial de operacion (acopio, cuajadas, rutas y ventas) se va generando
-- con el uso del sistema.
-- ============================================================================

insert into productos (id, nombre, unidad, precio_lista, peso_costeo, granel, vida_dias) values
  ('p-asadero',  'Queso asadero',  'kg',    165, 1.00, false, 20),
  ('p-fresco',   'Queso fresco',   'kg',    125, 0.90, false, 10),
  ('p-cotija',   'Queso cotija',   'kg',    195, 1.20, false, 60),
  ('p-crema',    'Crema',          'kg',    115, 0.70, false, 12),
  ('p-jocoque',  'Jocoque',        'kg',     95, 0.50, false, 15),
  ('p-requeson', 'Requeson',       'kg',     75, 0.35, false,  7),
  ('p-horneado', 'Queso horneado', 'pieza', 160, 1.00, true,  20)
on conflict (id) do nothing;

insert into proveedores (id, nombre, rancho, telefono, precio_litro) values
  ('v-miriam', 'Miriam del Toro', 'Rancho El Sauz',    '358 112 4455', 10.50),
  ('v-edgar',  'Edgar Garcia',    'La Ladera',         '358 118 9021', 10.80),
  ('v-julian', 'Julian Ceja',     'El Tepame',         '358 105 3377', 10.20),
  ('v-lucia',  'Lucia Barajas',   'Puerta del Monte',  '358 133 7788', 11.00)
on conflict (id) do nothing;

insert into clientes (id, nombre, contacto, direccion, poblacion, telefono, lat, lng, dias, orden, nota) values
  ('c-garita',  'Abarrotes La Garita',          'Dona Carmen',      'Carr. a Zapotlan 14, La Garita',    'Tamazula',      '358 110 2244', 19.681200, -103.246100, '{martes,sabado}', 1, null),
  ('c-santafe', 'Cremeria Santa Fe',            'Jose Luis Ramos',  'Portal Morelos 8, centro',          'Tamazula',      '358 114 7781', 19.675100, -103.252200, '{martes,sabado}', 2, null),
  ('c-donbeto', 'Tienda Don Beto',              'Alberto Nunez',    'Hidalgo 203, col. Centro',          'Tamazula',      '358 119 3310', 19.672600, -103.248700, '{sabado}',        3, null),
  ('c-puente',  'Mini Super El Puente',         'Silvia Cardenas',  'Av. Juarez s/n, junto al puente',   'Tamazula',      '358 112 8890', 19.669800, -103.255900, '{martes,sabado}', 4, 'Precio preferente por volumen'),
  ('c-lupita',  'Abarrotes Lupita',             'Guadalupe Mora',   'Camino al Rodeo 6',                 'Contla',        '358 136 2017', 19.655400, -103.269800, '{sabado}',        5, null),
  ('c-vega',    'Cremeria La Vega',             'Martin Vega',      'Independencia 41',                  'Vista Hermosa', '358 141 5503', 19.645900, -103.230100, '{sabado}',        6, null),
  ('c-mercado', 'Local 12 Mercado Municipal',   'Rosa Elena',       'Mercado Municipal, local 12',       'Tamazula',      '358 117 6642', 19.674300, -103.250500, '{martes}',        7, null),
  ('c-tepames', 'Tienda Los Tepames',           'Nicolas Fajardo',  'Carretera a Teocuitatlan km 4',     'Los Tepames',   '358 150 9988', 19.692100, -103.221400, '{sabado}',        8, null)
on conflict (id) do nothing;

insert into precios_cliente (id, cliente_id, producto_id, precio) values
  ('pc-1', 'c-puente',  'p-asadero',  155),
  ('pc-2', 'c-puente',  'p-fresco',   118),
  ('pc-3', 'c-santafe', 'p-asadero',  158),
  ('pc-4', 'c-santafe', 'p-cotija',   188),
  ('pc-5', 'c-garita',  'p-asadero',  160),
  ('pc-6', 'c-vega',    'p-requeson',  70)
on conflict (id) do nothing;

insert into pedidos_recurrentes (id, cliente_id, producto_id, cantidad, dia) values
  ('pr-1',  'c-garita',  'p-asadero',  10, 'sabado'),
  ('pr-2',  'c-garita',  'p-fresco',    6, 'sabado'),
  ('pr-3',  'c-garita',  'p-asadero',   5, 'martes'),
  ('pr-4',  'c-santafe', 'p-asadero',  12, 'sabado'),
  ('pr-5',  'c-santafe', 'p-cotija',    4, 'sabado'),
  ('pr-6',  'c-santafe', 'p-crema',     5, 'martes'),
  ('pr-7',  'c-donbeto', 'p-fresco',    8, 'sabado'),
  ('pr-8',  'c-donbeto', 'p-requeson',  4, 'sabado'),
  ('pr-9',  'c-puente',  'p-asadero',  15, 'sabado'),
  ('pr-10', 'c-puente',  'p-fresco',   10, 'sabado'),
  ('pr-11', 'c-puente',  'p-asadero',   8, 'martes'),
  ('pr-12', 'c-lupita',  'p-fresco',    5, 'sabado'),
  ('pr-13', 'c-lupita',  'p-jocoque',   3, 'sabado'),
  ('pr-14', 'c-vega',    'p-cotija',    3, 'sabado'),
  ('pr-15', 'c-vega',    'p-requeson',  5, 'sabado'),
  ('pr-16', 'c-mercado', 'p-asadero',   6, 'martes'),
  ('pr-17', 'c-mercado', 'p-jocoque',   4, 'martes'),
  ('pr-18', 'c-tepames', 'p-horneado',  6, 'sabado'),
  ('pr-19', 'c-tepames', 'p-fresco',    4, 'sabado'),
  ('pr-20', 'c-garita',  'p-horneado',  4, 'sabado')
on conflict (id) do nothing;
