import { sql } from 'drizzle-orm';
import type { Rango } from '../../../dominio/reportes-de-cartera/rango.js';
import type { VentanaDeFuncion } from '../../../dominio/reportes-de-ventas/auditoria.js';
import { aCentavos, deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { diaDeGuatemala, filasDe, nombreDeUsuario } from './comunes.sql.js';

const NOMBRES: Record<string, string> = {
  caja: 'Caja',
  credito: 'Crédito',
  cartera: 'Cartera',
  controlDeExistencias: 'Control de existencias',
};

/**
 * De la auditoría de `funciones`: cada apagado (antes encendida, después no) abre una ventana que cierra el siguiente
 * cambio que la enciende. Cuenta las ventas vigentes hechas dentro, en las cajas que ve quien pide.
 */
const consulta = ({ desde, hasta }: Rango) => sql`
  with cambios as (
    select a.creado_en, a.usuario_id, a.motivo, f.clave as funcion,
           (a.anterior->'antes'->>f.clave)::boolean as antes, (a.anterior->'despues'->>f.clave)::boolean as despues,
           a.anterior->>'autorizacionId' as autorizacion
      from core.auditoria a
     cross join (values ('caja'), ('credito'), ('cartera'), ('controlDeExistencias')) f(clave)
     where a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       and a.recurso = 'cuentas-por-cobrar.funciones'),
  ventanas as (
    select c.funcion, c.creado_en as inicio, c.usuario_id, c.motivo, c.autorizacion,
           (select min(e.creado_en) from cambios e
             where e.funcion = c.funcion and e.creado_en > c.creado_en and e.despues and not e.antes) as fin
      from cambios c where c.antes and not c.despues)
  select w.funcion, ${diaDeGuatemala('w.inicio')}::text as desde, ${diaDeGuatemala('w.fin')}::text as hasta,
         ${nombreDeUsuario('w.usuario_id')} as "apagadaPor",
         ${nombreDeUsuario('cuentas_por_cobrar.autorizadora_de_operacion(w.autorizacion::uuid)')} as "autorizadaPor",
         w.motivo, count(v.id)::integer as ventas, coalesce(sum(v.total), 0)::text as total
    from ventanas w
    left join cuentas_por_cobrar.ventas v
      on v.estado = 'vigente' and v.vendida_en >= w.inicio and (w.fin is null or v.vendida_en < w.fin)
   where ${diaDeGuatemala('w.inicio')} <= ${hasta}::date
     and (w.fin is null or ${diaDeGuatemala('w.fin')} >= ${desde}::date)
   group by w.funcion, w.inicio, w.fin, w.usuario_id, w.motivo, w.autorizacion
   order by w.inicio, w.funcion`;

export async function ventanasDeFunciones(rango: Rango): Promise<VentanaDeFuncion[]> {
  const filas = await filasDe<Record<string, unknown>>(consulta(rango));
  return (filas as unknown as VentanaDeFuncion[]).map((fila) => ({
    ...fila,
    funcion: NOMBRES[fila.funcion] ?? fila.funcion,
    total: deCentavos(aCentavos(fila.total)),
  }));
}
