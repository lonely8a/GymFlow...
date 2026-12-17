-- =====================================================================
-- GymFlow Perú S.A.C. — Esquema PostgreSQL (Supabase)
-- Ejecutar completo en: Supabase Dashboard > SQL Editor > New query
-- Modelo basado en la Figura 3 (ER) y los RF-01 a RF-10 de la tesis.
-- =====================================================================

create extension if not exists pgcrypto;

-- Fecha "de hoy" en hora peruana (el servidor de Supabase usa UTC)
create or replace function public.hoy_lima() returns date
language sql stable as $$ select (now() at time zone 'America/Lima')::date $$;

-- ---------- Tipos enumerados ----------
do $$ begin
  create type rol_usuario      as enum ('admin','recepcionista','socio');
  create type tipo_documento   as enum ('DNI','CE','RUC');
  create type estado_membresia as enum ('pendiente','activa','congelada','cancelada');
  create type metodo_pago      as enum ('yape','plin','transferencia','efectivo');
  create type estado_pago      as enum ('pendiente','verificado','rechazado');
exception when duplicate_object then null; end $$;

-- ---------- Multi-gimnasio y sedes (RNF-05 Escalabilidad) ----------
create table if not exists gimnasios (
  id           uuid primary key default gen_random_uuid(),
  nombre       text not null,
  ruc          text,
  telefono     text,
  direccion    text,
  horario      text,
  yape_numero  text,
  plin_numero  text,
  created_at   timestamptz not null default now()
);

create table if not exists sedes (
  id           uuid primary key default gen_random_uuid(),
  gimnasio_id  uuid not null references gimnasios(id) on delete cascade,
  nombre       text not null,
  direccion    text,
  aforo        int  not null default 60 check (aforo > 0),
  activo       boolean not null default true
);

-- ---------- Usuarios del sistema (RF-01) ----------
create table if not exists usuarios (
  id             uuid primary key default gen_random_uuid(),
  gimnasio_id    uuid not null references gimnasios(id) on delete cascade,
  nombre         text not null,
  email          text not null,
  password_hash  text not null,                 -- bcrypt
  rol            rol_usuario not null,
  activo         boolean not null default true,
  created_at     timestamptz not null default now()
);
create unique index if not exists usuarios_email_uq on usuarios (lower(email));

-- ---------- Socios (RF-02) ----------
create table if not exists socios (
  id               uuid primary key default gen_random_uuid(),
  gimnasio_id      uuid not null references gimnasios(id) on delete cascade,
  sede_id          uuid references sedes(id) on delete set null,
  usuario_id       uuid unique references usuarios(id) on delete set null,
  tipo_documento   tipo_documento not null default 'DNI',
  nro_documento    text not null,
  nombres          text not null,
  apellidos        text not null,
  telefono         text,
  email            text,
  fecha_nacimiento date,
  codigo_qr        uuid not null unique default gen_random_uuid(),  -- RF-05
  estado           text not null default 'activo' check (estado in ('activo','baja')),
  created_at       timestamptz not null default now(),
  unique (gimnasio_id, nro_documento)
);
create index if not exists socios_busqueda_idx on socios (gimnasio_id, lower(apellidos), lower(nombres));

-- ---------- Planes y membresías (RF-03) ----------
create table if not exists planes (
  id             uuid primary key default gen_random_uuid(),
  gimnasio_id    uuid not null references gimnasios(id) on delete cascade,
  nombre         text not null,
  descripcion    text,
  duracion_dias  int  not null check (duracion_dias > 0),
  precio         numeric(10,2) not null check (precio >= 0),
  activo         boolean not null default true
);

create table if not exists membresias (
  id              uuid primary key default gen_random_uuid(),
  gimnasio_id     uuid not null references gimnasios(id) on delete cascade,
  socio_id        uuid not null references socios(id) on delete cascade,
  plan_id         uuid not null references planes(id),
  fecha_inicio    date not null,
  fecha_fin       date not null,
  estado          estado_membresia not null default 'pendiente',
  precio_pactado  numeric(10,2) not null check (precio_pactado >= 0),
  congelada_desde date,                       -- para extender el vencimiento al descongelar
  creado_por      uuid references usuarios(id) on delete set null,
  created_at      timestamptz not null default now(),
  check (fecha_fin >= fecha_inicio)
);
create index if not exists membresias_socio_idx on membresias (socio_id, fecha_fin desc);
create index if not exists membresias_fin_idx   on membresias (gimnasio_id, fecha_fin) where estado = 'activa';

-- ---------- Pagos (RF-04) ----------
create table if not exists pagos (
  id               uuid primary key default gen_random_uuid(),
  gimnasio_id      uuid not null references gimnasios(id) on delete cascade,
  membresia_id     uuid not null references membresias(id) on delete cascade,
  monto            numeric(10,2) not null check (monto > 0),
  metodo           metodo_pago not null,
  codigo_operacion text,
  estado           estado_pago not null default 'pendiente',
  observacion      text,
  registrado_por   uuid references usuarios(id) on delete set null,
  verificado_por   uuid references usuarios(id) on delete set null,
  fecha_pago       timestamptz not null default now(),
  verificado_en    timestamptz,
  -- Yape/Plin/transferencia exigen código de operación; efectivo no.
  check (metodo = 'efectivo' or codigo_operacion is not null)
);
-- Un mismo código de operación no puede usarse dos veces (anti-fraude por reutilización de capturas).
create unique index if not exists pagos_codigo_uq
  on pagos (gimnasio_id, metodo, codigo_operacion)
  where codigo_operacion is not null and estado <> 'rechazado';
create index if not exists pagos_fecha_idx on pagos (gimnasio_id, fecha_pago desc);

-- ---------- Asistencias por QR (RF-05) ----------
create table if not exists asistencias (
  id            uuid primary key default gen_random_uuid(),
  gimnasio_id   uuid not null references gimnasios(id) on delete cascade,
  socio_id      uuid references socios(id) on delete set null,
  sede_id       uuid references sedes(id) on delete set null,
  fecha_hora    timestamptz not null default now(),
  resultado     text not null check (resultado in ('permitido','denegado')),
  motivo        text,
  validacion_ms int            -- tiempo de validación: indicador de la tesis (s)
);
create index if not exists asistencias_fecha_idx on asistencias (gimnasio_id, fecha_hora desc);

-- ---------- Agente conversacional (RF-06) ----------
create table if not exists conversaciones (
  id           uuid primary key default gen_random_uuid(),
  gimnasio_id  uuid not null references gimnasios(id) on delete cascade,
  socio_id     uuid references socios(id) on delete set null,
  usuario_id   uuid references usuarios(id) on delete set null,
  estado       text not null default 'abierta' check (estado in ('abierta','resuelta','derivada')),
  created_at   timestamptz not null default now()
);

create table if not exists mensajes (
  id               uuid primary key default gen_random_uuid(),
  conversacion_id  uuid not null references conversaciones(id) on delete cascade,
  rol              text not null check (rol in ('usuario','agente')),
  contenido        text not null,
  created_at       timestamptz not null default now()
);
create index if not exists mensajes_conv_idx on mensajes (conversacion_id, created_at);

-- ---------- Notificaciones / recordatorios (RF-07) ----------
create table if not exists notificaciones (
  id            uuid primary key default gen_random_uuid(),
  gimnasio_id   uuid not null references gimnasios(id) on delete cascade,
  socio_id      uuid references socios(id) on delete cascade,
  membresia_id  uuid references membresias(id) on delete cascade,
  tipo          text not null check (tipo in ('por_vencer','vence_hoy','vencida','derivacion','general')),
  canal         text not null default 'app' check (canal in ('app','whatsapp')),
  mensaje       text not null,
  estado        text not null default 'pendiente' check (estado in ('pendiente','enviada','leida')),
  fecha_ref     date not null default public.hoy_lima(),
  created_at    timestamptz not null default now()
);
-- Evita duplicar el mismo recordatorio el mismo día si el cron corre dos veces.
create unique index if not exists notif_dedup_uq
  on notificaciones (membresia_id, tipo, fecha_ref) where membresia_id is not null;

-- ---------- Vista: estado vigente de cada socio ----------
-- security_invoker evita que la vista esquive RLS (alerta típica de Supabase).
create or replace view v_socios_estado with (security_invoker = true) as
select
  s.id as socio_id, s.gimnasio_id, s.sede_id, s.nombres, s.apellidos,
  s.tipo_documento, s.nro_documento, s.telefono, s.email, s.estado as estado_socio,
  m.id as membresia_id, m.plan_id, m.fecha_inicio, m.fecha_fin,
  case
    when s.estado = 'baja'                  then 'baja'
    when m.id is null                       then 'sin_membresia'
    when m.estado = 'congelada'             then 'congelada'
    when m.fecha_fin < public.hoy_lima()    then 'vencida'
    else 'vigente'
  end as estado_membresia,
  (m.fecha_fin - public.hoy_lima()) as dias_restantes
from socios s
left join lateral (
  select * from membresias mm
  where mm.socio_id = s.id and mm.estado in ('activa','congelada')
  order by mm.fecha_fin desc limit 1
) m on true;

-- =====================================================================
-- SEGURIDAD (RNF-02): RLS activado y SIN políticas.
-- Así la anon key pública de Supabase NO puede leer nada; solo el backend
-- (que se conecta con la cadena de conexión de Postgres) accede a los datos.
-- =====================================================================
alter table gimnasios      enable row level security;
alter table sedes          enable row level security;
alter table usuarios       enable row level security;
alter table socios         enable row level security;
alter table planes         enable row level security;
alter table membresias     enable row level security;
alter table pagos          enable row level security;
alter table asistencias    enable row level security;
alter table conversaciones enable row level security;
alter table mensajes       enable row level security;
alter table notificaciones enable row level security;
