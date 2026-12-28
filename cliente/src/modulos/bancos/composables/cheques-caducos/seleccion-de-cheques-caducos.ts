import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import type { ChequeCaduco } from '../../servicios/cheques-caducos.api';
import { aCentavos, deCentavos } from '../comunes/centavos';
import { nombreDeModuloDeOrigen } from '../movimientos/origen-y-causa';
import { numeroDeChequeConSerie } from './antiguedad-de-cheques';

/** Lo que el servidor dice de un cheque que no se pudo anular. */
export interface ProblemaDeCheque {
  chequeId: string;
  codigo: string;
  mensaje: string;
}

/** Lo que suman los cheques elegidos de una moneda, en esa moneda. */
export interface MontoDeUnaMoneda {
  moneda: string;
  monto: string;
}

/** Los montos por moneda de los cheques elegidos, quetzales primero y luego por código; nunca se mezclan monedas. */
function montosPorMoneda(elegidos: ChequeCaduco[]): MontoDeUnaMoneda[] {
  const sumas = new Map<string, number>();
  elegidos.forEach((cheque) => sumas.set(cheque.moneda, (sumas.get(cheque.moneda) ?? 0) + aCentavos(cheque.monto)));
  return [...sumas]
    .sort(([a], [b]) => (a === MONEDA_BASE ? -1 : b === MONEDA_BASE ? 1 : a.localeCompare(b)))
    .map(([moneda, centavos]) => ({ moneda, monto: deCentavos(centavos) }));
}

/**
 * Cuántos cheques suman los seleccionados, su monto en quetzales (la suma de los equivalentes que guardó cada cheque) y
 * el monto de cada moneda por separado. Todo en centavos enteros: nunca se suman decimales.
 */
export function totalDeLaSeleccion(
  cheques: ChequeCaduco[],
  seleccion: string[],
): { cantidad: number; monto: string; porMoneda: MontoDeUnaMoneda[] } {
  const elegidos = cheques.filter((cheque) => seleccion.includes(cheque.chequeId));
  const centavos = elegidos.reduce((suma, cheque) => suma + aCentavos(cheque.montoEnQuetzales), 0);
  return { cantidad: elegidos.length, monto: deCentavos(centavos), porMoneda: montosPorMoneda(elegidos) };
}

/** Cuántos de los seleccionados son de la carga inicial: su anulación siempre crea la nota inversa, después del corte. */
export const cantidadDeApertura = (cheques: ChequeCaduco[], seleccion: string[]): number =>
  cheques.filter((cheque) => cheque.origen === 'apertura' && seleccion.includes(cheque.chequeId)).length;

/**
 * Lo que la anulación en lote hace además con los cheques que emitieron otros módulos, una frase por módulo, Cuentas
 * por pagar primero: ahí se anula también su pago; los demás revisan si se puede.
 */
export function avisosDeModulosDelLote(cheques: ChequeCaduco[], seleccion: string[]): string[] {
  const cantidades = new Map<string, number>();
  for (const { chequeId, moduloDeOrigen } of cheques) {
    if (moduloDeOrigen && seleccion.includes(chequeId)) {
      cantidades.set(moduloDeOrigen, (cantidades.get(moduloDeOrigen) ?? 0) + 1);
    }
  }
  const primeroPagos = [...cantidades].sort(
    ([a], [b]) => Number(b === 'cuentas-por-pagar') - Number(a === 'cuentas-por-pagar'),
  );
  const frases = primeroPagos.map(([modulo, cantidad], indice) => {
    const cuantos = `${cantidad}${indice === 0 ? ' de estos cheques' : ''} ${cantidad === 1 ? 'es' : 'son'} de ${nombreDeModuloDeOrigen(modulo)}`;
    return modulo === 'cuentas-por-pagar' ? fraseDePagos(cuantos, cantidad) : fraseDeOtro(cuantos, cantidad);
  });
  return frases.length ? [...frases, 'Si alguno no se puede, no se anula ninguno y aquí se dice cuál.'] : frases;
}

const fraseDePagos = (cuantos: string, cantidad: number): string =>
  cantidad === 1
    ? `${cuantos}: al anularlo también se anula su pago o su retiro, y las facturas que cubría vuelven a quedar con saldo pendiente.`
    : `${cuantos}: al anularlos también se anula su pago o su retiro, y las facturas que cubrían vuelven a quedar con saldo pendiente.`;

const fraseDeOtro = (cuantos: string, cantidad: number): string =>
  `${cuantos}: ese módulo revisa si se ${cantidad === 1 ? 'puede' : 'pueden'} anular.`;

/** Los que se pueden anular: los demás van sin casilla. */
export const anulables = (cheques: ChequeCaduco[]): ChequeCaduco[] => cheques.filter((cheque) => cheque.puedeAnular);

/** Deja solo lo seleccionado que sigue en la lista y se puede anular: al filtrar o recargar, no se anula lo demás. */
export const seleccionVigente = (cheques: ChequeCaduco[], seleccion: string[]): string[] =>
  seleccion.filter((id) => anulables(cheques).some((cheque) => cheque.chequeId === id));

/** Cuántos cheques admite una anulación en lote (el servidor rechaza más). */
export const MAXIMO_POR_ANULACION = 200;

/** Marca o desmarca todos los cheques anulables de lo filtrado, hasta lo que cabe en una anulación. */
export const seleccionDeTodos = (cheques: ChequeCaduco[], marcar: boolean): string[] =>
  marcar
    ? anulables(cheques)
        .slice(0, MAXIMO_POR_ANULACION)
        .map((cheque) => cheque.chequeId)
    : [];

/** Si está marcado todo lo que se puede anular (o todo lo que cabe en una vez). */
export const estanTodosMarcados = (cheques: ChequeCaduco[], seleccion: string[]): boolean => {
  const posibles = anulables(cheques).length;
  return posibles > 0 && seleccion.length === Math.min(posibles, MAXIMO_POR_ANULACION);
};

/** Agrega o quita un cheque de la selección sin repetirlo ni pasar de lo que cabe en una anulación. */
export const conCheque = (seleccion: string[], chequeId: string, marcado: boolean): string[] =>
  marcado
    ? [...new Set([...seleccion, chequeId])].slice(0, MAXIMO_POR_ANULACION)
    : seleccion.filter((id) => id !== chequeId);

/** El plazo de la empresa en el motivo sugerido: «Cheque caduco: más de 7 meses sin cobrar». */
export const motivoSugerido = (meses: number): string =>
  `Cheque caduco: más de ${meses} ${meses === 1 ? 'mes' : 'meses'} sin cobrar`;

/** Los problemas por cheque de un error de la anulación en lote; vacío si el error es de otro tipo. */
export function problemasDelError(error: unknown): ProblemaDeCheque[] {
  const esDeLote = error instanceof ErrorApi && error.codigo === 'anulacion_en_lote_con_problemas';
  return esDeLote && Array.isArray(error.detalles) ? (error.detalles as ProblemaDeCheque[]) : [];
}

/** «Cheque 1042 (Cuenta): mensaje» para cada problema, buscando el cheque por su id. */
export function textoDeProblemas(cheques: ChequeCaduco[], problemas: ProblemaDeCheque[]): string[] {
  return problemas.map(({ chequeId, mensaje }) => {
    const cheque = cheques.find((c) => c.chequeId === chequeId);
    const nombre = cheque ? `Cheque ${numeroDeChequeConSerie(cheque)} (${cheque.cuentaBancariaNombre})` : 'Un cheque';
    return `${nombre}: ${mensaje}`;
  });
}

/** El aviso al terminar: «3 cheques anulados con su nota de crédito inversa.» */
export const avisoDeAnulacion = (cantidad: number): string =>
  `${cantidad} ${cantidad === 1 ? 'cheque anulado' : 'cheques anulados'} con su nota de crédito inversa.`;
