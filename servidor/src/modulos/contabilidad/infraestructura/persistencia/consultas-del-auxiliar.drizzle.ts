import { and, asc, eq, gte, inArray, isNotNull } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDelAuxiliar,
  LineaDeLibro,
  RangoDeFechas,
  SaldoDeTercero,
} from '../../aplicacion/puertos/puertos-de-reportes.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { cuentas } from './cuentas.tablas.js';
import { lineasDePartida } from './lineas-de-partida.tablas.js';
import { claveDelAuxiliar, nombreDelAuxiliar, terceroVisible } from './lectura-reservada.js';
import { partidas } from './partidas.tablas.js';
import {
  columnasDeLineaDeLibro,
  contabilizadasHasta,
  debeDelRango,
  haberDelRango,
  inicialDe,
  lineaDeLibro,
  ordenDelDiario,
} from './sumas-de-reportes.js';

function aSaldoDeTercero(fila: {
  terceroId: string;
  nombre: string;
  inicial: string;
  debe: string;
  haber: string;
}): SaldoDeTercero {
  const { inicial, debe, haber, ...tercero } = fila;
  return {
    ...tercero,
    inicialCentavos: aCentavos(inicial),
    debeCentavos: aCentavos(debe),
    haberCentavos: aCentavos(haber),
  };
}

/** Las líneas con tercero de una cuenta: las tablas tienen seguridad por empresa y la de terceros, por cuenta (RLS). */
export class ConsultasDelAuxiliarDrizzle implements ConsultasDelAuxiliar {
  async saldos(datos: { rango: RangoDeFechas; cuentaId: string; terceroId?: string }): Promise<SaldoDeTercero[]> {
    const { rango, cuentaId, terceroId } = datos;
    const filas = await transaccionEnCurso()
      .select({
        terceroId: claveDelAuxiliar,
        nombre: nombreDelAuxiliar,
        inicial: inicialDe(rango),
        debe: debeDelRango(rango),
        haber: haberDelRango(rango),
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .innerJoin(cuentas, eq(cuentas.id, lineasDePartida.cuentaId))
      .innerJoin(terceros, eq(terceros.id, lineasDePartida.terceroId))
      .where(
        and(
          contabilizadasHasta(rango.hasta),
          eq(lineasDePartida.cuentaId, cuentaId),
          terceroId ? eq(terceroVisible, terceroId) : undefined,
        ),
      )
      .groupBy(claveDelAuxiliar, nombreDelAuxiliar)
      .orderBy(asc(nombreDelAuxiliar));
    return filas.map(aSaldoDeTercero);
  }

  async lineas(datos: {
    rango: RangoDeFechas;
    cuentaId: string;
    terceroIds: readonly string[];
    tope: number;
  }): Promise<LineaDeLibro[]> {
    const { rango, cuentaId, terceroIds, tope } = datos;
    if (terceroIds.length === 0) return [];
    const filas = await transaccionEnCurso()
      .select({ ...columnasDeLineaDeLibro, terceroId: claveDelAuxiliar })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(
        and(
          contabilizadasHasta(rango.hasta),
          gte(partidas.fecha, rango.desde),
          eq(lineasDePartida.cuentaId, cuentaId),
          isNotNull(lineasDePartida.terceroId),
          inArray(claveDelAuxiliar, [...terceroIds]),
        ),
      )
      .orderBy(...ordenDelDiario.map((columna) => asc(columna)))
      .limit(tope + 1);
    return filas.map(lineaDeLibro);
  }
}
