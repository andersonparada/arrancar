import type { ClaseFiscal, TipoDeLinea } from '../../servicios/documentos.api';
import type {
  BorradorDeDte,
  CampoConPropuesta,
  DestinoDelBorrador,
  DteEmitido,
  PeticionDeCompletar,
} from '../../servicios/dte-emitidos.api';
import { esNotaDelDte } from './criterio-de-registro';

/** Lo que el usuario escoge en «Completar»: lo que deja vacío no se toca en ninguna de las filas. */
export interface EdicionDeCompletar {
  abierta: boolean;
  /** Solo con una fila marcada: el cliente es de cada documento y no se pone a varios a la vez. */
  clienteId: string | null;
  conceptoDeIngresoId: string | null;
  tipoDeLinea: TipoDeLinea | null;
  claseFiscal: ClaseFiscal | null;
  destino: DestinoDelBorrador | null;
  /** Solo con una nota marcada: la factura que corrige. */
  documentoAfectadoId: string | null;
  /** Pone en cada fila el concepto que el sistema propone (el de la última venta al cliente). */
  usarElConceptoPropuesto: boolean;
  /** Pone en cada fila la clase fiscal que el sistema propone (gravada si trae IVA). */
  usarLaClasePropuesta: boolean;
}

export const edicionDeCompletarVacia = (): EdicionDeCompletar => ({
  abierta: false,
  clienteId: null,
  conceptoDeIngresoId: null,
  tipoDeLinea: null,
  claseFiscal: null,
  destino: null,
  documentoAfectadoId: null,
  usarElConceptoPropuesto: false,
  usarLaClasePropuesta: false,
});

const CAMPOS_DEL_BORRADOR = [
  'clienteId',
  'conceptoDeIngresoId',
  'tipoDeLinea',
  'claseFiscal',
  'destino',
  'documentoAfectadoId',
] as const satisfies readonly (keyof BorradorDeDte)[];

/** Los cambios que se mandan: solo lo escogido. */
export function cambiosDeCompletar(edicion: EdicionDeCompletar): Partial<BorradorDeDte> {
  const cambios: Record<string, unknown> = {};
  for (const campo of CAMPOS_DEL_BORRADOR) {
    if (edicion[campo]) cambios[campo] = edicion[campo];
  }
  return cambios as Partial<BorradorDeDte>;
}

/** Lo que se llena con la propuesta; lo escogido a mano gana (el servidor aplica primero lo escrito). */
export function propuestasPorAplicar(edicion: EdicionDeCompletar): CampoConPropuesta[] {
  const campos: CampoConPropuesta[] = [];
  if (edicion.usarElConceptoPropuesto && !edicion.conceptoDeIngresoId) campos.push('conceptoDeIngresoId');
  if (edicion.usarLaClasePropuesta && !edicion.claseFiscal) campos.push('claseFiscal');
  return campos;
}

export const peticionDeCompletar = (ids: string[], edicion: EdicionDeCompletar): PeticionDeCompletar => ({
  ids,
  cambios: cambiosDeCompletar(edicion),
  aplicarPropuestas: propuestasPorAplicar(edicion),
});

/** Hay algo escogido; sin eso, «Completar» no tiene nada que guardar. */
export const hayAlgoQueCompletar = (edicion: EdicionDeCompletar): boolean =>
  propuestasPorAplicar(edicion).length > 0 || Object.keys(cambiosDeCompletar(edicion)).length > 0;

/** La fila que se completa, si se marcó una sola: cliente y factura son de cada documento. */
export const filaUnica = (filas: readonly DteEmitido[]): DteEmitido | null =>
  filas.length === 1 ? (filas[0] ?? null) : null;

/** La nota que se completa, si se marcó una sola. */
export function notaPorCompletar(filas: readonly DteEmitido[]): DteEmitido | null {
  const unica = filaUnica(filas);
  return unica && esNotaDelDte(unica.tipoDte) ? unica : null;
}
