import type { Conciliatoria, CorteDeConciliatorias } from '../../dominio/cierre/conciliatorias.js';
import { conciliatoriasAlCorte } from './conciliatorias.js';
import { cierreDelEjercicio } from './condicion-de-cierre.js';
import { and, asc, eq, inArray, ne, not, or, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type { ConsultasDeSaldos, LineaDeLibro, RangoDeFechas } from '../../aplicacion/puertos/puertos-de-reportes.js';
import type { CuentaDelBalance, MovimientoDeCuenta } from '../../dominio/reportes/balance-de-comprobacion.js';
import { compararCodigos } from '../../dominio/reportes/seleccion-de-cuentas.js';
import { cuentas } from './cuentas.tablas.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { nombreDelAuxiliar, terceroVisible } from './lectura-reservada.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { partidas } from './partidas.tablas.js';
import {
  columnasDeLineaDeLibro,
  contabilizadasHasta,
  contabilizadasHastaElFinDe,
  desdeDelRango,
  debeDelRango,
  haberDelRango,
  inicialDe,
  lineaDeLibro,
  ordenDelDiario,
} from './sumas-de-reportes.js';

type PedidoDeMovimientos = Parameters<ConsultasDeSaldos['movimientos']>[0];

/** Qué líneas suman los movimientos pedidos; la consulta las junta con su partida y su cuenta. */
function deLosMovimientos(pedido: PedidoDeMovimientos) {
  const { rango, cuentaIds, sinCierreEnResultados, sinCierreDelEjercicio } = pedido;
  return and(
    contabilizadasHastaElFinDe(rango),
    cuentaIds && inArray(lineasDePartida.cuentaId, [...cuentaIds]),
    sinCierreEnResultados
      ? or(ne(cuentas.tipo, 'resultados'), ne(partidas.tipo, 'cierre'), not(desdeDelRango(rango)))
      : undefined,
    sinCierreDelEjercicio ? not(cierreDelEjercicio(sinCierreDelEjercicio)) : undefined,
  );
}

/** Las tablas tienen seguridad por empresa (RLS): solo se cuenta lo de la empresa activa. */
export class ConsultasDeSaldosDrizzle implements ConsultasDeSaldos {
  conciliatorias(corte: CorteDeConciliatorias): Promise<Conciliatoria[]> {
    return conciliatoriasAlCorte(corte);
  }

  async cuentas(): Promise<CuentaDelBalance[]> {
    const filas = await transaccionEnCurso()
      .select({
        id: cuentas.id,
        codigo: cuentas.codigo,
        nombre: cuentas.nombre,
        padreId: cuentas.padreId,
        nivel: cuentas.nivel,
        esDeDetalle: cuentas.esDeDetalle,
      })
      .from(cuentas);
    return filas.sort((a, b) => compararCodigos(a.codigo, b.codigo));
  }

  async movimientos(datos: PedidoDeMovimientos): Promise<MovimientoDeCuenta[]> {
    const { rango, cuentaIds } = datos;
    if (cuentaIds?.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({
        cuentaId: lineasDePartida.cuentaId,
        inicial: inicialDe(rango),
        debe: debeDelRango(rango),
        haber: haberDelRango(rango),
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
      .where(deLosMovimientos(datos))
      .groupBy(lineasDePartida.cuentaId);
    return filas.map(({ cuentaId, inicial, debe, haber }) => ({
      cuentaId,
      inicialCentavos: aCentavos(inicial),
      debeCentavos: aCentavos(debe),
      haberCentavos: aCentavos(haber),
    }));
  }

  async lineas(datos: { rango: RangoDeFechas; cuentaIds: readonly string[]; tope: number }): Promise<LineaDeLibro[]> {
    const { rango, cuentaIds, tope } = datos;
    if (cuentaIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ ...columnasDeLineaDeLibro, tercero: nombreDelAuxiliar })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .leftJoin(terceros, eq(terceros.id, terceroVisible))
      .where(
        and(contabilizadasHastaElFinDe(rango), desdeDelRango(rango), inArray(lineasDePartida.cuentaId, [...cuentaIds])),
      )
      .orderBy(asc(lineasDePartida.cuentaId), ...ordenDelDiario.map((columna) => asc(columna)))
      .limit(tope + 1);
    return filas.map(lineaDeLibro);
  }

  async ejercicioCerrado(corte: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ hay: sql<boolean>`true` })
      .from(partidas)
      .where(and(contabilizadasHasta(corte), cierreDelEjercicio(Number(corte.slice(0, 4)))))
      .limit(1);
    return fila !== undefined;
  }

  async saldoAFecha(corte: string, cuentaIds: readonly string[]): Promise<Map<string, number>> {
    if (cuentaIds.length === 0) return new Map();
    const filas = await transaccionEnCurso()
      .select({
        cuentaId: lineasDePartida.cuentaId,
        saldo: sql<string>`coalesce(sum(${lineasDePartida.debe} - ${lineasDePartida.haber}), 0)`,
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(contabilizadasHasta(corte), inArray(lineasDePartida.cuentaId, [...cuentaIds])))
      .groupBy(lineasDePartida.cuentaId);
    return new Map(filas.map(({ cuentaId, saldo }) => [cuentaId, aCentavos(saldo)]));
  }
}
