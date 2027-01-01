import { sql } from 'drizzle-orm';
import { lineasDePartida } from '../../../contabilidad/infraestructura/persistencia/lineas-de-partida.tablas.js';
import { partidas } from '../../../contabilidad/infraestructura/persistencia/partidas.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { RangoDelReporte } from '../../aplicacion/puertos/lecturas-del-reporte.js';
import type { ClaseDeSiembra, MovimientoDeSiembra } from '../../dominio/contra-real/entrada.js';

/**
 * Lo que Cultivos llevó a «en proceso», «en formación» o la bolsa de la finca. No cuentan la cosecha, el cierre ni el
 * paso de una plantación a producción, que lo sacan de ahí; una reversa toma el origen de la partida que deshace.
 */
export async function siembrasDelRango({ desde, antesDe }: RangoDelReporte): Promise<MovimientoDeSiembra[]> {
  const { rows } = await transaccionEnCurso().execute<{ mes: string; clase: ClaseDeSiembra; monto: string }>(sql`
    select to_char(${partidas.fecha}, 'YYYY-MM-01') as mes,
      case coalesce(${partidas.origenModulo}, original.origen_modulo)
        when 'cultivos.aplicaciones' then 'insumos'
        when 'cultivos.labores' then 'mano_de_obra'
        when 'cultivos.costos-de-planilla' then 'mano_de_obra'
        when 'cultivos.reclasificaciones-de-planilla' then 'mano_de_obra'
        else 'otros' end as clase,
      sum(${lineasDePartida.debe} - ${lineasDePartida.haber}) as monto
    from ${lineasDePartida}
    join ${partidas} on ${partidas.id} = ${lineasDePartida.partidaId}
    left join ${partidas} original on original.id = ${partidas.reversaDeId}
    where ${partidas.estado} = 'contabilizada'
      and ${lineasDePartida.rol} in ('cultivos_en_proceso', 'plantaciones_en_formacion', 'costos_agricolas_por_distribuir')
      and coalesce(${partidas.origenModulo}, original.origen_modulo) like 'cultivos.%'
      and coalesce(${partidas.origenModulo}, original.origen_modulo) not in
        ('cultivos.cosechas', 'cultivos.cierres', 'cultivos.plantaciones')
      and ${partidas.fecha} >= ${desde}::date and ${partidas.fecha} < ${antesDe}::date
    group by 1, 2`);
  return rows.map(({ monto, ...fila }) => ({ ...fila, centavos: aCentavos(monto) }));
}
