import { and, eq, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';
import type { CostosDeProduccionDelMes } from '../../dominio/cierre/costos-de-produccion.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { cuentas } from './cuentas.tablas.js';
import { enlaces } from './enlaces.tablas.js';
import { lineasDePartida as l } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const PASADOS = 'costos_pasados_a_produccion';
const MANO_DE_OBRA = 'mano_de_obra_de_produccion';
const VARIACION = 'variacion_de_produccion';

const hayEnlace = (rol: RolDeCuenta) => sql`exists (select 1 from ${enlaces} where ${enlaces.rol} = ${rol})`;

/** Una línea sin rol (partida manual) en una cuenta enlazada a ese rol. */
const manualEnCuentaDe = (rol: RolDeCuenta) =>
  sql`(${l.rol} is null and exists (select 1 from ${enlaces} where ${enlaces.rol} = ${rol} and ${enlaces.cuentaId} = ${l.cuentaId}))`;

const pasado = (llave: string) =>
  sql<string>`coalesce(sum(${l.haber} - ${l.debe}) filter (where ${l.rol} = ${PASADOS} and ${l.llave} = ${llave}), 0)`;

const pasadoDeOtrosGastos = (llave: string) =>
  sql<boolean>`coalesce(bool_or(${cuentas.rubro} in ('gastos_de_administracion', 'gastos_de_venta')) filter (where ${l.rol} = ${PASADOS} and ${l.llave} = ${llave}), false)`;

/** Lo que mueve una cuenta de producción sin ser gasto del mes: lo ya pasado a los lotes y las variaciones. */
const noEsGasto = sql`(coalesce(${l.rol}, '') in (${PASADOS}, ${VARIACION}, 'variacion_de_produccion_agricola')
  or ${manualEnCuentaDe(VARIACION)})`;

/**
 * Se mide por cuenta, la haya movido quien la haya movido (Planilla, Bancos, Caja chica, Compras o una partida manual):
 * las líneas con el rol propio y las demás de las cuentas enlazadas a él.
 */
const esManoDeObra = sql`(coalesce(${l.rol}, '') = ${MANO_DE_OBRA} or (not ${noEsGasto} and exists (select 1
  from ${enlaces} where ${enlaces.rol} = ${MANO_DE_OBRA} and ${enlaces.cuentaId} = ${l.cuentaId})))`;

const manoDeObraGastada = sql<string>`coalesce(sum(${l.debe} - ${l.haber}) filter (where ${esManoDeObra}), 0)`;

/** Lo de planilla que se separó por no deducible y lo asentado en una cuenta marcada así (LAT art. 23). */
const manoDeObraNoDeducible = sql<string>`coalesce(sum(${l.debe} - ${l.haber}) filter (where ${esManoDeObra}
  and (coalesce(${l.llave}, '') = 'no_deducible' or ${cuentas.tratamientoFiscal} = 'no_deducible')), 0)`;

/** Los indirectos gastados: las cuentas de costo de producción que no son mano de obra, variación ni lo ya pasado. */
const indirectosGastados = sql<string>`coalesce(sum(${l.debe} - ${l.haber}) filter (where ${cuentas.rubro} = 'costo_de_produccion'
  and not ${noEsGasto} and not ${esManoDeObra}), 0)`;

const contabilizadasDel = ({ ejercicio }: ClaveDePeriodo) =>
  and(eq(partidas.ejercicio, ejercicio), eq(partidas.estado, 'contabilizada'));

export async function costosDeProduccionDelMes(clave: ClaveDePeriodo): Promise<CostosDeProduccionDelMes> {
  const [fila] = await transaccionEnCurso()
    .select({
      ...{ manoDeObraPasada: pasado('mano_de_obra'), manoDeObraGastada, manoDeObraNoDeducible },
      ...{ indirectosPasados: pasado('gastos_indirectos'), indirectosGastados },
      manoDeObraEnOtros: pasadoDeOtrosGastos('mano_de_obra'),
      indirectosEnOtros: pasadoDeOtrosGastos('gastos_indirectos'),
      sinCuentaDeManoDeObra: sql<boolean>`not ${hayEnlace(MANO_DE_OBRA)}`,
    })
    .from(l)
    .innerJoin(partidas, eq(partidas.id, l.partidaId))
    .innerJoin(cuentas, eq(cuentas.id, l.cuentaId))
    .where(and(contabilizadasDel(clave), eq(partidas.mes, clave.mes)));
  const clase = (pasada: string, gastada: string, enOtrosGastos: boolean) => ({
    ...{ pasado: aCentavos(pasada), gastado: aCentavos(gastada), enOtrosGastos },
  });
  return {
    manoDeObra: clase(fila!.manoDeObraPasada, fila!.manoDeObraGastada, fila!.manoDeObraEnOtros),
    gastosIndirectos: clase(fila!.indirectosPasados, fila!.indirectosGastados, fila!.indirectosEnOtros),
    manoDeObraSinCuenta: fila!.sinCuentaDeManoDeObra,
    manoDeObraNoDeducible: aCentavos(fila!.manoDeObraNoDeducible),
  };
}

/**
 * Debe menos haber de la variación de producción en el ejercicio hasta ese período: lo que los módulos asentaron en ella
 * y, si es una cuenta de costo de producción, lo que se le anotó a mano (una de costo de ventas puede ser compartida).
 */
export async function saldoDeLaVariacionDeProduccion(clave: ClaveDePeriodo): Promise<number> {
  const [fila] = await transaccionEnCurso()
    .select({ saldo: sql<string>`coalesce(sum(${l.debe} - ${l.haber}), 0)` })
    .from(l)
    .innerJoin(partidas, eq(partidas.id, l.partidaId))
    .innerJoin(cuentas, eq(cuentas.id, l.cuentaId))
    .where(
      and(
        contabilizadasDel(clave),
        lte(partidas.mes, clave.mes),
        sql`(${l.rol} = ${VARIACION} or (${cuentas.rubro} = 'costo_de_produccion' and ${manualEnCuentaDe(VARIACION)}))`,
      ),
    );
  return aCentavos(fila!.saldo);
}
