-- LC-DP: quien anulaba documentos aclara y corrige pagos; quien veía documentos ve la lista de compras ya pagadas.
insert into "core"."rol_permisos" ("rol_id", "permiso")
select "rol_id", 'libro-de-compras.pagos.corregir' from "core"."rol_permisos"
 where "permiso" = 'libro-de-compras.documentos.anular'
on conflict do nothing;--> statement-breakpoint
insert into "core"."usuario_permisos" ("usuario_id", "cuenta_id", "permiso")
select "usuario_id", "cuenta_id", 'libro-de-compras.pagos.corregir' from "core"."usuario_permisos"
 where "permiso" = 'libro-de-compras.documentos.anular'
on conflict do nothing;--> statement-breakpoint
insert into "core"."rol_permisos" ("rol_id", "permiso")
select "rol_id", 'libro-de-compras.compras-pagadas.ver' from "core"."rol_permisos"
 where "permiso" = 'libro-de-compras.documentos.ver'
on conflict do nothing;--> statement-breakpoint
insert into "core"."usuario_permisos" ("usuario_id", "cuenta_id", "permiso")
select "usuario_id", "cuenta_id", 'libro-de-compras.compras-pagadas.ver' from "core"."usuario_permisos"
 where "permiso" = 'libro-de-compras.documentos.ver'
on conflict do nothing;
