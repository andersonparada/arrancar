import { and, eq, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { CostosDeProduccionDelMes } from '../../dominio/cierre/costos-de-produccion.js';
import type { ClaveDePeriodo } from '../../dominio/periodo.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida as l } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';

const PASADOS = 'costos_pasados_a_produccion';
const MANO_DE_OBRA = 'mano_de_obra_de_produccion';

const pasado = (llave: string) =>
  sql<string>`coalesce(sum(${l.haber} - ${l.debe}) filter (where ${l.rol} = ${PASADOS} and ${l.llave} = ${llave}), 0)`;

/** Los indirectos gastados: las cuentas de costo de producción que no son mano de obra, variación ni lo ya pasado. */
const indirectosGastados = sql<string>`coalesce(sum(${l.debe} - ${l.haber}) filter (where ${cuentas.rubro} = 'costo_de_produccion'
  and coalesce(${l.rol}, '') not in (${MANO_DE_OBRA}, ${PASADOS}, 'variacion_de_produccion', 'variacion_de_produccion_agricola')), 0)`;

export async function costosDeProduccionDelMes({ ejercicio, mes }: ClaveDePeriodo): Promise<CostosDeProduccionDelMes> {
  const [fila] = await transaccionEnCurso()
    .select({
      manoDeObraPasada: pasado('mano_de_obra'),
      manoDeObraGastada: sql<string>`coalesce(sum(${l.debe} - ${l.haber}) filter (where ${l.rol} = ${MANO_DE_OBRA}), 0)`,
      indirectosPasados: pasado('gastos_indirectos'),
      indirectosGastados,
    })
    .from(l)
    .innerJoin(partidas, eq(partidas.id, l.partidaId))
    .innerJoin(cuentas, eq(cuentas.id, l.cuentaId))
    .where(and(eq(partidas.ejercicio, ejercicio), eq(partidas.mes, mes), eq(partidas.estado, 'contabilizada')));
  return {
    manoDeObra: { pasado: aCentavos(fila!.manoDeObraPasada), gastado: aCentavos(fila!.manoDeObraGastada) },
    gastosIndirectos: { pasado: aCentavos(fila!.indirectosPasados), gastado: aCentavos(fila!.indirectosGastados) },
  };
}
