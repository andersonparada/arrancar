import { sql } from 'drizzle-orm';
import { filtroDeAuditoria } from '../../../../core/bitacora/filtro-de-auditoria.js';
import type { FiltroDeAuditoriaDeVentas } from '../../../aplicacion/puertos/puertos-de-auditoria-de-ventas.js';
import type { EntradaDeAuditoria } from '../../../dominio/reportes-de-ventas/auditoria.js';
import { diaDeGuatemala, filasDe, nombreDeUsuario, siFiltra } from './comunes.sql.js';

const PREFIJO = 'cuentas-por-cobrar.';

/** Las tablas de una caja cuyo registro puede ser el de una entrada; la seguridad de cada una decide qué se ve. */
const TABLAS_DE_CAJA = ['ventas', 'turnos', 'movimientos_de_caja', 'arqueos'];

/**
 * La caja directa la ve toda la empresa (política `alcance_ver` de `cajas`), pero en ella cada quien ve solo lo suyo
 * (§24.8-M): sin tenerla asignada, el `cajaId` de una entrada no basta y decide la visibilidad de su registro.
 */
const sinLaDirectaAjena = (soloDe: string) => sql`and (c.clase <> 'directa' or exists (
  select 1 from cuentas_por_cobrar.accesos_a_cajas x where x.caja_id = c.id and x.usuario_id = ${soloDe}))`;

/** La entrada es de la caja `cajaId`, o de cualquiera visible sin ella; con `soloDe`, visible para esa persona. */
function deUnaCaja({ cajaId, soloDe }: Pick<FiltroDeAuditoriaDeVentas, 'cajaId' | 'soloDe'>) {
  const enLaCaja = (columna: string) => (cajaId ? sql`and ${sql.raw(columna)} = ${cajaId}` : sql``);
  const porRegistro = TABLAS_DE_CAJA.map(
    (tabla) => sql`exists (select 1 from ${sql.raw(`cuentas_por_cobrar.${tabla}`)} x
      where x.id::text = a.registro_id ${enLaCaja('x.caja_id')})`,
  );
  const porDato = sql`exists (select 1 from cuentas_por_cobrar.cajas c
    where c.id::text = a.anterior->>'cajaId' ${enLaCaja('c.id')} ${soloDe ? sinLaDirectaAjena(soloDe) : sql``})`;
  return sql`(${sql.join([porDato, ...porRegistro], sql` or `)})`;
}

const alcance = ({ cajaId, soloDe }: FiltroDeAuditoriaDeVentas) => {
  const porCaja = cajaId ? sql`and ${deUnaCaja({ cajaId })}` : sql``;
  return soloDe ? sql`${porCaja} and (a.usuario_id = ${soloDe} or ${deUnaCaja({ soloDe })})` : porCaja;
};

/** `core.auditoria` solo limita por cuenta: la empresa se filtra siempre aquí (§1.16). */
export async function entradasDeAuditoria(filtro: FiltroDeAuditoriaDeVentas): Promise<EntradaDeAuditoria[]> {
  const { desde, hasta, usuarioId, accion, recurso } = filtro;
  const filas = await filasDe<Record<string, unknown>>(sql`
    select ${diaDeGuatemala('a.creado_en')}::text as fecha,
           to_char(a.creado_en at time zone 'America/Guatemala', 'HH24:MI:SS') as hora,
           ${nombreDeUsuario('a.usuario_id')} as usuario, a.accion, a.recurso, a.motivo, a.anterior,
           coalesce((select coalesce(v.numero_impreso, v.foto_fiscal->>'numeroDeFactura', v.numero::text) from cuentas_por_cobrar.ventas v
                      where v.id::text = a.registro_id), a.anterior->>'numeroImpreso', a.anterior->>'numero',
                    a.registro_id) as referencia
      from core.auditoria a
     where a.empresa_id = nullif(current_setting('app.empresa_id', true), '')::uuid
       and a.recurso like ${`${PREFIJO}%`} and ${diaDeGuatemala('a.creado_en')} between ${desde}::date and ${hasta}::date
       ${siFiltra('a.usuario_id', usuarioId)} ${siFiltra('a.accion', accion)}
       ${siFiltra('a.recurso', recurso && `${PREFIJO}${recurso}`)} ${alcance(filtro)}
     order by a.creado_en desc`);
  // Turnos y arqueos guardan lo esperado: sin su permiso salen sin el detalle ni el motivo.
  return filtroDeAuditoria
    .filtrar(filas as unknown as EntradaDeAuditoria[], filtro.permisos)
    .map((entrada) => ({ ...entrada, recurso: entrada.recurso.slice(PREFIJO.length) }));
}
