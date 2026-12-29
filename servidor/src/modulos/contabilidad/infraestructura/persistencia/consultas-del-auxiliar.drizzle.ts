import { and, asc, eq, gte, inArray, isNotNull, isNull, lt, lte, sql } from 'drizzle-orm';
import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { transaccionEnCurso } from '../../../core/compartido/infraestructura/unidad-de-trabajo-postgres.js';
import type {
  ConsultasDelAuxiliar,
  LineaDeLibro,
  RangoDeFechas,
  SaldoDeTercero,
  SumasSinTercero,
} from '../../aplicacion/puertos/puertos-de-reportes.js';
import { terceros } from '../../../terceros/infraestructura/persistencia/terceros.tablas.js';
import { sinCierreEnResultados } from './condicion-de-cierre.js';
import { cuentas } from './cuentas.tablas.js';
import { sinCompensarEnSuDocumento, type HastaElCorte } from './lineas-compensadas.js';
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
  movidoAntesDe,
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

const alFinDelRango =
  ({ hasta }: RangoDeFechas): HastaElCorte =>
  (suPartida) =>
    lte(suPartida.fecha, hasta);

const antesDelRango =
  ({ desde }: RangoDeFechas): HastaElCorte =>
  (suPartida) =>
    lt(suPartida.fecha, desde);

/** Lo contabilizado en la cuenta hasta el fin del rango, como lo lee el auxiliar. */
const deLaCuenta = (cuentaId: string, { desde, hasta }: RangoDeFechas) =>
  and(contabilizadasHasta(hasta), eq(lineasDePartida.cuentaId, cuentaId), sinCierreEnResultados(cuentaId, desde));

/** Sale lo que no estaba en cero antes del rango o no lo está al final. */
const sinTerceroEnLaCuenta = (cuentaId: string, rango: RangoDeFechas) =>
  and(
    deLaCuenta(cuentaId, rango),
    isNull(lineasDePartida.terceroId),
    sinCompensarEnSuDocumento(antesDelRango(rango), alFinDelRango(rango)),
  );

/** Las líneas de una cuenta por tercero: las tablas tienen seguridad por empresa y la de terceros, por cuenta (RLS). */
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
      .where(and(deLaCuenta(cuentaId, rango), terceroId ? eq(terceroVisible, terceroId) : undefined))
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
          deLaCuenta(cuentaId, rango),
          gte(partidas.fecha, rango.desde),
          isNotNull(lineasDePartida.terceroId),
          inArray(claveDelAuxiliar, [...terceroIds]),
        ),
      )
      .orderBy(...ordenDelDiario.map((columna) => asc(columna)))
      .limit(tope + 1);
    return filas.map(lineaDeLibro);
  }

  async pideTercero(cuentaId: string): Promise<boolean> {
    const [fila] = await transaccionEnCurso()
      .select({ pideTercero: cuentas.pideTercero })
      .from(cuentas)
      .where(eq(cuentas.id, cuentaId));
    return fila?.pideTercero ?? false;
  }

  async sinTercero({ rango, cuentaId }: { rango: RangoDeFechas; cuentaId: string }): Promise<SumasSinTercero> {
    const [fila] = await transaccionEnCurso()
      .select({
        inicial: inicialDe(rango),
        debe: debeDelRango(rango),
        haber: haberDelRango(rango),
        movidoAntes: movidoAntesDe(rango),
        porAsignar: sql<boolean>`coalesce(bool_or(${sinCompensarEnSuDocumento(alFinDelRango(rango))}), false)`,
      })
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(sinTerceroEnLaCuenta(cuentaId, rango));
    // Una suma sin `group by` siempre devuelve una fila, con ceros si no hay líneas.
    const { inicial, debe, haber, movidoAntes, porAsignar } = fila!;
    return {
      porAsignar,
      inicialCentavos: aCentavos(inicial),
      debeCentavos: aCentavos(debe),
      haberCentavos: aCentavos(haber),
      movidoAntesCentavos: aCentavos(movidoAntes),
    };
  }

  async lineasSinTercero(datos: { rango: RangoDeFechas; cuentaId: string; tope: number }): Promise<LineaDeLibro[]> {
    const { rango, cuentaId, tope } = datos;
    const filas = await transaccionEnCurso()
      .select(columnasDeLineaDeLibro)
      .from(lineasDePartida)
      .innerJoin(partidas, eq(partidas.id, lineasDePartida.partidaId))
      .where(and(sinTerceroEnLaCuenta(cuentaId, rango), gte(partidas.fecha, rango.desde)))
      .orderBy(...ordenDelDiario.map((columna) => asc(columna)))
      .limit(tope + 1);
    return filas.map(lineaDeLibro);
  }
}
