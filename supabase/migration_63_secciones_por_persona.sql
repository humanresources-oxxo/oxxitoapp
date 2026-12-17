-- Migration 63: app sections per person, not only per puesto. Run once in
-- Supabase SQL Editor, after 62, and AFTER the DashboardsOxxo Apps Script v89
-- is deployed (v89 reads the list and keeps CCT, DILOS and Cuota sindical
-- closed to whoever does not have them in it).
--
-- Until now the management sections came in one bundle per puesto
-- (puesto_con_permisos: Actas, Estructura, Cuota sindical, CCT, DILOS and the
-- team view of Vacaciones) and Resumen by puesto_ve_ficha. RH asked
-- (2026-12-17) for one person, 5615181 (Recepcionista de RH), to have only
-- Actas, Estructura, Vacaciones del equipo and Resumen, plus the chatbot,
-- Avisos and Votaciones that everybody has.
--
-- accesos_especiales.secciones: when a person has a list, it replaces what
-- their puesto gives; null keeps the puesto. Sections:
--   actas, estructura, vacaciones (team view), resumen, cuota, cct, dilos.
-- "permisos" (the sheets of Estructura, the plantilla con demograficos, the
-- whole Vacaciones sheet and the employee lookup of the actas) is true when
-- the list has actas, estructura, vacaciones, cct or dilos. "ficha" when it
-- has resumen. sesion_validar and sesion_mi_perfil also return the list, so
-- the app shows just those tiles and the Apps Script checks it.
-- To take it away: update accesos_especiales set secciones = null where
-- numero_empleado = '5615181';

begin;

do $$
begin
  if not exists (select 1 from employees where numero_empleado = '5615181') then
    raise exception 'El empleado 5615181 no esta en employees; no se cambio nada.';
  end if;
end $$;

alter table accesos_especiales add column if not exists secciones text[];

insert into accesos_especiales (numero_empleado, gestiona_personal, nota, secciones)
values ('5615181', false, 'Recepcionista de RH: Actas, Estructura, Vacaciones del equipo y Resumen',
        array['actas', 'estructura', 'vacaciones', 'resumen'])
on conflict (numero_empleado) do update set secciones = excluded.secciones, nota = excluded.nota;

-- The person's list, or null when access comes from the puesto.
create or replace function empleado_secciones(p_numero text)
returns text[]
language sql
stable
security definer
set search_path = public
as $$
  select a.secciones from accesos_especiales a where a.numero_empleado = p_numero;
$$;

create or replace function empleado_con_permisos(p_numero text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when empleado_secciones(p_numero) is not null
      then empleado_secciones(p_numero) && array['actas', 'estructura', 'vacaciones', 'cct', 'dilos']
    else coalesce((select puesto_con_permisos(e.puesto) from employees e where e.numero_empleado = p_numero), false)
  end;
$$;

create or replace function empleado_ve_ficha(p_numero text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when empleado_secciones(p_numero) is not null
      then 'resumen' = any(empleado_secciones(p_numero))
    else coalesce((select puesto_ve_ficha(e.puesto) from employees e where e.numero_empleado = p_numero), false)
  end;
$$;

revoke execute on function empleado_secciones(text) from public, anon, authenticated;
revoke execute on function empleado_con_permisos(text) from public, anon, authenticated;
revoke execute on function empleado_ve_ficha(text) from public, anon, authenticated;

-- Same as migration 57, by person and with the list.
create or replace function sesion_validar(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  numero text := sesion_empleado(p_token);
  emp record;
begin
  if numero is null then
    return jsonb_build_object('estado', 'no_session');
  end if;
  select e.nombre, e.puesto into emp from employees e where e.numero_empleado = numero;
  return jsonb_build_object(
    'estado', 'ok',
    'numero', numero,
    'nombre', emp.nombre,
    'puesto', emp.puesto,
    'permisos', empleado_con_permisos(numero),
    'ficha', empleado_ve_ficha(numero),
    'secciones', to_jsonb(empleado_secciones(numero)));
end;
$$;

-- Same as migration 52, plus permisos, ficha and the list for the app.
create or replace function sesion_mi_perfil(p_token text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  numero text := sesion_empleado(p_token);
  emp record;
begin
  if numero is null then
    return jsonb_build_object('estado', 'no_session');
  end if;
  select e.nombre, e.tienda, e.plaza, e.asesor, e.puesto, e.created_at into emp
  from employees e where e.numero_empleado = numero;
  return jsonb_build_object(
    'estado', 'ok',
    'numero', numero,
    'nombre', emp.nombre,
    'tienda', emp.tienda,
    'plaza', emp.plaza,
    'asesor', emp.asesor,
    'puesto', emp.puesto,
    'created_at', emp.created_at,
    'permisos', empleado_con_permisos(numero),
    'ficha', empleado_ve_ficha(numero),
    'secciones', to_jsonb(empleado_secciones(numero)));
end;
$$;

-- Same as migration 52, by person: the actas look up employees by number.
create or replace function sesion_buscar_empleado(p_token text, p_numero text)
returns jsonb
language plpgsql
security definer
set search_path = public, extensions
as $$
declare
  numero text := sesion_empleado(p_token);
  emp record;
begin
  if numero is null then
    return jsonb_build_object('estado', 'no_session');
  end if;
  if not empleado_con_permisos(numero) then
    return jsonb_build_object('estado', 'not_allowed');
  end if;
  select e.nombre, e.puesto, e.tienda into emp from employees e where e.numero_empleado = trim(p_numero);
  if not found then
    return jsonb_build_object('estado', 'not_found');
  end if;
  return jsonb_build_object('estado', 'ok', 'nombre', emp.nombre, 'puesto', emp.puesto, 'tienda', emp.tienda);
end;
$$;

grant execute on function sesion_validar(text) to anon, authenticated;
grant execute on function sesion_mi_perfil(text) to anon, authenticated;
grant execute on function sesion_buscar_empleado(text, text) to anon, authenticated;

-- Who has a list now (shows in the SQL Editor's result).
select a.numero_empleado, e.puesto, a.secciones,
       empleado_con_permisos(a.numero_empleado) as permisos,
       empleado_ve_ficha(a.numero_empleado) as ficha
from accesos_especiales a join employees e using (numero_empleado)
where a.secciones is not null;

commit;

NOTIFY pgrst, 'reload schema';
