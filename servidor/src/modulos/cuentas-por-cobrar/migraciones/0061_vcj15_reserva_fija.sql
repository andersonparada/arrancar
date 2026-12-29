-- La reserva de intereses del recibo se fija al registrar el cobro y el recibo entregado no se reescribe: fuera de la
-- transacción que lo crea, la base conserva la que tenía (también la ausencia en los recibos anteriores).
create or replace function cuentas_por_cobrar.copiar_el_recibo() returns trigger
language plpgsql set search_path = pg_catalog, pg_temp as $$
begin
  if tg_op = 'UPDATE' then
    new.nombre_del_cliente := coalesce(old.nombre_del_cliente, new.nombre_del_cliente);
    new.recibido_por := coalesce(old.recibido_por, new.recibido_por);
    if old.creado_en <> now() then
      new.reserva_de_intereses := old.reserva_de_intereses;
      new.texto_de_reserva := old.texto_de_reserva;
    end if;
    return new;
  end if;
  new.nombre_del_cliente := (select t.nombre_mostrar from terceros.clientes c
    join terceros.terceros t on t.id = c.tercero_id where c.id = new.cliente_id);
  new.recibido_por := (select nullif(trim(u.nombres || ' ' || u.apellidos), '') from core.usuarios u
    where u.id = new.creado_por);
  return new;
end $$;
