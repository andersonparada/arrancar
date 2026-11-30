import {
  centavosATexto,
  conDecimales,
  leerMonto,
  unidadesDeMonto,
} from '../../../core/intercambio/aplicacion/valores-de-la-sat.js';
import type { CampoDelDte } from './mapa-de-encabezados-sat.js';
import { FilaRechazada, type ColumnasDelArchivo, type OpcionesDeConversion } from './tipos-de-conversion.js';

const AJUSTE_MAXIMO_POR_REDONDEO = 3n;

/** Los montos de una fila a dos decimales y si hubo que bajar el IVA unos centavos por el redondeo. */
export interface MontosLeidos {
  total: string;
  iva: string;
  otrosImpuestos: string;
  otrosImpuestosDetalle: Record<string, string>;
  ivaAjustadoPorRedondeo: boolean;
}

export const textoDe = (celdas: readonly string[], posicion: number): string =>
  posicion >= 0 ? (celdas[posicion] ?? '').trim() : '';

const ilegible = (campo: string, valor: string) =>
  new FilaRechazada('dato_ilegible', `${campo}: «${valor.slice(0, 60)}»`);

/** Un monto opcional: vacío es cero. */
function montoOpcional(crudo: string, campo: string, decimales: number): string {
  if (crudo === '') return leerMonto('0', decimales) as string;
  const monto = leerMonto(crudo, decimales);
  if (monto === null) throw ilegible(campo, crudo);
  return monto;
}

function leerOtrosImpuestos(celdas: readonly string[], columnas: ColumnasDelArchivo, decimales: number) {
  const detalle: Record<string, string> = {};
  let suma = 0n;
  for (const { nombre, posicion } of columnas.impuestos) {
    const monto = montoOpcional(textoDe(celdas, posicion), nombre, decimales);
    if (unidadesDeMonto(monto) === 0n) continue;
    detalle[nombre] = conDecimales(monto, 2);
    suma += unidadesDeMonto(monto);
  }
  return { detalle, suma };
}

/** Lo que guarda la base: dos decimales. Si al redondear las partes pasan del total por unos centavos, se baja el IVA. */
function aDosDecimales(montos: { total: string; iva: string; detalle: Record<string, string> }): MontosLeidos {
  const unidades = (monto: string) => unidadesDeMonto(conDecimales(monto, 2));
  const otros = Object.values(montos.detalle).reduce((suma, monto) => suma + unidadesDeMonto(monto), 0n);
  const excedente = unidades(montos.iva) + otros - unidades(montos.total);
  if (excedente > AJUSTE_MAXIMO_POR_REDONDEO) {
    throw new FilaRechazada('impuestos_exceden_total', 'Las partes pasan del total al redondear.');
  }
  return {
    total: conDecimales(montos.total, 2),
    iva: centavosATexto(unidades(montos.iva) - (excedente > 0n ? excedente : 0n)),
    otrosImpuestos: centavosATexto(otros),
    otrosImpuestosDetalle: montos.detalle,
    ivaAjustadoPorRedondeo: excedente > 0n,
  };
}

/**
 * Los montos con los decimales de la configuración (mínimo dos) para comparar, y después a dos decimales.
 * @throws FilaRechazada si el total no se lee, es cero o las partes pasan del total.
 */
export function leerMontos(
  celdas: readonly string[],
  columnas: ColumnasDelArchivo,
  opciones: OpcionesDeConversion,
): MontosLeidos {
  const decimales = Math.max(2, opciones.decimales);
  const celda = (campo: CampoDelDte) => textoDe(celdas, columnas.campos[campo]);
  const total = leerMonto(celda('total'), decimales);
  if (total === null) throw ilegible('Gran total', celda('total'));
  if (unidadesDeMonto(total) === 0n) throw new FilaRechazada('total_en_cero', 'El total es cero.');
  const iva = montoOpcional(celda('iva'), 'IVA', decimales);
  const otros = leerOtrosImpuestos(celdas, columnas, decimales);
  if (unidadesDeMonto(iva) + otros.suma > unidadesDeMonto(total)) {
    throw new FilaRechazada('impuestos_exceden_total', 'El IVA y los otros impuestos pasan del total.');
  }
  return aDosDecimales({ total, iva, detalle: otros.detalle });
}
