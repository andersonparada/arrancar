import type { Conciliatoria, ConciliatoriaDeCuenta } from './conciliatorias.js';
import { montoEnTexto } from './saldo-legible.js';

const MESES = 'enero febrero marzo abril mayo junio julio agosto septiembre octubre noviembre diciembre'.split(' ');
const DOCUMENTOS_EN_EL_MENSAJE = 3;

const enTexto = (fecha: string): string => fecha.split('-').reverse().join('/');
const mesDe = (fecha: string): string => MESES[Number(fecha.slice(5, 7)) - 1]!;

const porCerrado = ({ fechaDelHecho, fecha }: Conciliatoria): string =>
  `se asentó el ${enTexto(fecha)} porque ${mesDe(fechaDelHecho)} estaba cerrado.`;

const FRASES: Record<Conciliatoria['tipo'], (c: Conciliatoria, monto: string) => string> = {
  asentada_despues: (c, monto) => `${c.descripcion} del ${enTexto(c.fechaDelHecho)}, por ${monto}, ${porCerrado(c)}`,
  baja_asentada_despues: (c, monto) =>
    `La baja del ${enTexto(c.fechaDelHecho)} (${c.descripcion}), por ${monto}, ${porCerrado(c)}`,
  anulada_despues: (c, monto) =>
    `${c.descripcion} del ${enTexto(c.fechaDelHecho)}, por ${monto}, se anuló el ${enTexto(c.fechaDeAnulacion!)}: ` +
    'los libros ya no la tienen y el auxiliar la cuenta hasta ese día.',
};

/** La provisión al corte solo tiene sentido para lo que todavía no estaba en los libros. */
const sugerencia = (documentos: readonly ConciliatoriaDeCuenta[], corte: string): string =>
  documentos.some(({ conciliatoria }) => conciliatoria.tipo === 'asentada_despues')
    ? ` Si es importante, registre una provisión al ${enTexto(corte)}.`
    : '';

/** Qué documentos explican lo que el Mayor asienta en otra fecha, sin nombres de terceros. */
export function textoDeConciliatorias(documentos: readonly ConciliatoriaDeCuenta[], corte: string): string {
  if (documentos.length === 0) return '';
  const frases = documentos
    .slice(0, DOCUMENTOS_EN_EL_MENSAJE)
    .map(({ conciliatoria, centavos }) => FRASES[conciliatoria.tipo](conciliatoria, montoEnTexto(Math.abs(centavos))));
  const resto = documentos.length - frases.length;
  const mas = resto > 0 ? ` Y ${resto} más (vea Cuadraturas).` : '';
  return ` ${frases.join(' ')}${mas}${sugerencia(documentos, corte)}`;
}
