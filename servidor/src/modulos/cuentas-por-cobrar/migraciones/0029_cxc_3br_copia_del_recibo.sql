-- El recibo se reimprime como se entregó: la base copia el nombre del cliente y el de quien recibió al registrar el
-- cobro (por cualquier camino) y no los deja cambiar después.
create or replace function cuentas_por_cobrar.copiar_el_recibo() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if tg_op = 'UPDATE' then
    new.nombre_del_cliente := coalesce(old.nombre_del_cliente, new.nombre_del_cliente);
    new.recibido_por := coalesce(old.recibido_por, new.recibido_por);
    return new;
  end if;
  new.nombre_del_cliente := (select t.nombre_mostrar from terceros.clientes c
    join terceros.terceros t on t.id = c.tercero_id where c.id = new.cliente_id);
  new.recibido_por := (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
    where u.id = new.creado_por);
  return new;
end $$;
--> statement-breakpoint
create trigger cobros_copiar_el_recibo before insert or update on cuentas_por_cobrar.cobros
for each row execute function cuentas_por_cobrar.copiar_el_recibo();
--> statement-breakpoint
-- Los recibos anteriores quedan con los nombres de hoy, que es lo que se venía imprimiendo.
update cuentas_por_cobrar.cobros r set
  nombre_del_cliente = (select t.nombre_mostrar from terceros.clientes c
    join terceros.terceros t on t.id = c.tercero_id where c.id = r.cliente_id),
  recibido_por = (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
    where u.id = r.creado_por);
