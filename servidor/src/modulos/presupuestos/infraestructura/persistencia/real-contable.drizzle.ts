import { and, eq, gte, lt, ne, sql } from 'drizzle-orm';
import { cuentas } from '../../../contabilidad/infraestructura/persistencia/cuentas.tablas.js';
import { lineasDePartida } from '../../../contabilidad/infraestructura/persistencia/lineas-de-partida.tablas.js';
import { partidas } from '../../../contabilidad/infraestructura/persistencia/partidas.tablas.js';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { LecturaContable, RangoDelReporte } from '../../aplicacion/puertos/lecturas-del-reporte.js';
import type {
  Columna,
  CuentaDeResultados,
  GastoSinContabilizar,
  MovimientoContable,
  MovimientoDeSiembra,
} from '../../dominio/contra-real/entrada.js';
import { pendientesDeContabilizar } from './pendiente-de-contabilizar.drizzle.js';
import { siembrasDelRango } from './siembras-del-reporte.drizzle.js';

const mesDeLaPartida = sql<string>`to_char(${partidas.fecha}, 'YYYY-MM-01')`;

/** El período 13 va aparte; la apertura a media anualidad, como lo que se traía. */
const columna = sql<Columna>`case when ${partidas.mes} = 13 then 'ajuste'
  when ${partidas.tipo} = 'apertura' then 'apertura' else 'mes' end`;

/** La apertura del 1 de enero trae los ejercicios anteriores: no es gasto de este. */
const loDelEjercicio = sql`(${partidas.tipo} <> 'apertura' or to_char(${partidas.fecha}, 'MM-DD') <> '01-01')`;

/** Las tablas tienen seguridad por empresa (RLS): solo se lee lo de la empresa activa. */
export class RealContableDrizzle implements LecturaContable {
  cuentas(): Promise<CuentaDeResultados[]> {
    return transaccionEnCurso()
      .select({
        id: cuentas.id,
        nombre: sql<string>`${cuentas.codigo} || ' ' || ${cuentas.nombre}`,
        rubroContable: cuentas.rubro,
        naturaleza: cuentas.naturaleza,
      })
      .from(cuentas)
      .where(eq(cuentas.tipo, 'resultados'));
  }

  async movimientos({ desde, antesDe }: RangoDelReporte): Promise<MovimientoContable[]> {
    const filas = await transaccionEnCurso()
      .select({
        cuentaId: lineasDePartida.cuentaId,
        mes: mesDeLaPartida,
        columna,
        saldo: sql<string>`sum(${lineasDePartida.debe} - ${lineasDePartida.haber})`,
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
      .where(
        and(
          eq(cuentas.tipo, 'resultados'),
          eq(partidas.estado, 'contabilizada'),
          ne(partidas.tipo, 'cierre'),
          gte(partidas.fecha, desde),
          lt(partidas.fecha, antesDe),
          loDelEjercicio,
        ),
      )
      .groupBy(sql`1, 2, 3`);
    return filas.map(({ saldo, ...fila }) => ({ ...fila, centavos: aCentavos(saldo) }));
  }

  sinContabilizar(rango: RangoDelReporte): Promise<GastoSinContabilizar[]> {
    return pendientesDeContabilizar(rango);
  }

  siembras(rango: RangoDelReporte): Promise<MovimientoDeSiembra[]> {
    return siembrasDelRango(rango);
  }
}
