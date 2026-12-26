import { sql } from 'drizzle-orm';
import { deLaTransaccion } from '../../../core/base-datos/columnas.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { FotoDeAccesos } from '../../dominio/perdidas-de-autorizacion.js';

/** Lo que la app audita cuando cambia lo que alguien puede autorizar. */
const eventos = (dias: number) => sql`
  select recurso, accion, registro_id, anterior, creado_en, id
  from core.auditoria
  where cuenta_id = ${deLaTransaccion.cuenta()}
    and creado_en > now() - make_interval(days => ${dias})
    and (
      (recurso in ('core.usuarios', 'core.empresas-de-usuario', 'core.roles-de-usuario', 'core.permisos-de-usuario',
          'core.permisos-de-rol', 'core.roles')
        and accion in ('asignar', 'quitar', 'inactivar', 'reactivar', 'eliminar'))
      or (recurso = 'cuentas-por-cobrar.accesos-a-cajas' and accion = 'quitar'
        and empresa_id = ${deLaTransaccion.empresa()})
    )`;

/** Los de la empresa y los que aparecen entrando o saliendo de una; el superacceso no cuenta. */
const personas = sql`
  select json_agg(json_build_object(
    'usuarioId', u.id,
    'activa', u.activo,
    'enLaEmpresa', exists (select 1 from core.empresa_usuarios e
      where e.usuario_id = u.id and e.empresa_id = ${deLaTransaccion.empresa()}),
    'directos', array(select p.permiso from core.usuario_permisos p
      where p.usuario_id = u.id and p.cuenta_id = ${deLaTransaccion.cuenta()}),
    'rolIds', array(select r.rol_id from core.usuario_roles r
      where r.usuario_id = u.id and r.cuenta_id = ${deLaTransaccion.cuenta()})
  ))
  from core.usuarios u
  where not u.es_superacceso and u.id::text in (
    select usuario_id::text from core.empresa_usuarios where empresa_id = ${deLaTransaccion.empresa()}
    union select registro_id from eventos where recurso = 'core.empresas-de-usuario')`;

const roles = sql`
  select json_agg(json_build_object(
    'rolId', r.id,
    'accesoTotal', r.acceso_total,
    'permisos', array(select p.permiso from core.rol_permisos p where p.rol_id = r.id)
  ))
  from core.roles r
  where r.cuenta_id = ${deLaTransaccion.cuenta()}`;

const cambios = sql`
  select json_agg(json_build_object(
    'recurso', recurso, 'accion', accion, 'registroId', registro_id, 'anterior', anterior, 'momento', creado_en
  ) order by creado_en desc, id)
  from eventos`;

/** El estado de hoy y lo auditado en los últimos días, en una sola consulta: una sola foto de la base. */
export async function fotoDeAccesos(dias: number): Promise<FotoDeAccesos> {
  const resultado = await transaccionEnCurso().execute(sql`
    with eventos as (${eventos(dias)})
    select coalesce((${personas}), '[]') as personas,
      coalesce((${roles}), '[]') as roles,
      coalesce((${cambios}), '[]') as cambios`);
  return resultado.rows[0] as unknown as FotoDeAccesos;
}
