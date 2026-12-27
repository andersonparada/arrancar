/**
 * Lo que vuelve y lo que vale, sin Vue. Repite los redondeos del servidor solo para mostrarlos (y para que la nota de
 * una factura coincida al centavo); el servidor vuelve a calcular y a revisar todo.
 */
import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { DatosParaDevolver, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';

/** Cuánto vuelve: por línea, o por lote cuando la línea salió de varios (`movimiento de salida → cantidad`). */
export interface CantidadesEscritas {
  cantidades: Record<string, string>;
  lotes: Record<string, string>;
}

const FORMATO = /^(\d{1,9})(?:\.(\d{1,4}))?$/;

/** Una cantidad escrita en diezmilésimas; vacía es cero y lo que no se entiende, `null`. */
export function diezmilesimas(escrito: string | undefined): number | null {
  const texto = sinMiles(escrito ?? '').trim();
  if (!texto) return 0;
  const partes = FORMATO.exec(texto);
  return partes ? Number(partes[1]! + (partes[2] ?? '').padEnd(4, '0')) : null;
}

/** Diezmilésimas como se escriben: `25000` es `2.5`. */
export function comoCantidad(valor: number): string {
  const fraccion = String(valor % 10_000)
    .padStart(4, '0')
    .replace(/0+$/, '');
  return `${Math.floor(valor / 10_000)}${fraccion ? `.${fraccion}` : ''}`;
}

const dividir = (a: bigint, b: bigint): number => Number((a * 2n + b) / (b * 2n));

/** `redondeo(a × b ÷ c)` de enteros. */
export const proporcion = (a: number, b: number, c: number): number => dividir(BigInt(a) * BigInt(b), BigInt(c));

/** Las líneas que se piden; las de un combo van dentro de él. */
export const lineasVisibles = (datos: DatosParaDevolver): LineaParaDevolver[] =>
  datos.lineas.filter((linea) => linea.lineaDeComboId === null);

export const componentesDe = (datos: DatosParaDevolver, combo: LineaParaDevolver): LineaParaDevolver[] =>
  datos.lineas.filter((linea) => linea.lineaDeComboId === combo.lineaId);

export const lotesConSaldo = (linea: LineaParaDevolver) =>
  linea.salidas.filter((salida) => (diezmilesimas(salida.porDevolver) ?? 0) > 0);

/** Con un solo lote no se pregunta; con varios, la persona dice cuánto de cada uno (no se propone un reparto). */
export const pideLotes = (linea: LineaParaDevolver): boolean =>
  linea.tipo !== 'combo' && lotesConSaldo(linea).length > 1;

export function sumaDeLotes(linea: LineaParaDevolver, lotes: Record<string, string>): number {
  return lotesConSaldo(linea).reduce((suma, s) => suma + (diezmilesimas(lotes[s.movimientoDeSalidaId]) ?? 0), 0);
}

/** Lo que vuelve de una línea visible, en diezmilésimas; `null` si lo escrito no se entiende. */
export function cantidadDe(linea: LineaParaDevolver, escritas: CantidadesEscritas): number | null {
  if (!pideLotes(linea)) return diezmilesimas(escritas.cantidades[linea.lineaId]);
  const malEscrito = lotesConSaldo(linea).some((s) => diezmilesimas(escritas.lotes[s.movimientoDeSalidaId]) === null);
  return malEscrito ? null : sumaDeLotes(linea, escritas.lotes);
}

/** Lo que de un componente vuelve con esa cantidad del combo. */
export function parteDelComponente(combo: LineaParaDevolver, componente: LineaParaDevolver, cantidad: number): number {
  return proporcion(diezmilesimas(componente.vendida) ?? 0, cantidad, diezmilesimas(combo.vendida) ?? 1);
}

/** Lo que vale esa parte: se calcula sobre lo acumulado, así la última cierra sin centavos sueltos. */
export function montoDeLaParte(linea: LineaParaDevolver, cantidad: number): number {
  const vendida = diezmilesimas(linea.vendida);
  if (!vendida || cantidad <= 0) return 0;
  const acumulado = (diezmilesimas(linea.devuelta) ?? 0) + cantidad;
  return proporcion(aCentavos(linea.total) ?? 0, acumulado, vendida) - (aCentavos(linea.devuelto) ?? 0);
}

export function totalQueVuelve(datos: DatosParaDevolver, escritas: CantidadesEscritas): number {
  return lineasVisibles(datos).reduce(
    (suma, linea) => suma + montoDeLaParte(linea, cantidadDe(linea, escritas) ?? 0),
    0,
  );
}

/** Lo que se puede llenar con un toque: todo lo que falta por devolver. */
export function todoLoPorDevolver(datos: DatosParaDevolver): CantidadesEscritas {
  const escritas: CantidadesEscritas = { cantidades: {}, lotes: {} };
  for (const linea of datos.lineas.filter((l) => !l.porDescargar)) {
    if (linea.lineaDeComboId === null) escritas.cantidades[linea.lineaId] = linea.porDevolver;
    if (!pideLotes(linea)) continue;
    for (const s of lotesConSaldo(linea)) escritas.lotes[s.movimientoDeSalidaId] = s.porDevolver;
  }
  return escritas;
}

/** Vuelve la venta entera y antes no había vuelto nada: quizá es más simple anularla. */
export function vuelveTodaLaVenta(datos: DatosParaDevolver, escritas: CantidadesEscritas): boolean {
  return lineasVisibles(datos).every(
    (linea) => !diezmilesimas(linea.devuelta) && cantidadDe(linea, escritas) === diezmilesimas(linea.vendida),
  );
}
