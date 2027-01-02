-- LC-DP-11: aclarar un «No sé todavía» tiene permiso propio; quien ya podía corregir lo conserva.
insert into "core"."rol_permisos" ("rol_id", "permiso")
select "rol_id", 'libro-de-compras.pagos.aclarar' from "core"."rol_permisos"
 where "permiso" = 'libro-de-compras.pagos.corregir'
on conflict do nothing;--> statement-breakpoint
insert into "core"."usuario_permisos" ("usuario_id", "cuenta_id", "permiso")
select "usuario_id", "cuenta_id", 'libro-de-compras.pagos.aclarar' from "core"."usuario_permisos"
 where "permiso" = 'libro-de-compras.pagos.corregir'
on conflict do nothing;
