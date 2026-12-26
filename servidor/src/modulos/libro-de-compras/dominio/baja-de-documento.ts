import { AVISO_DE_PERIODO_PASADO, primerDiaDelMes } from './periodo-del-libro.js';
import { avisoDeBajaDeLoDeclarado, type DeclaracionCitada } from './periodos/avisos-de-periodos.js';
import {
  CausaDeAnulacionInvalida,
  DocumentoConNotas,
  DocumentoConNotasVigentes,
  DocumentoProcesadoEnElDestino,
  DocumentoYaAnulado,
  MotivoDeAnulacionInvalido,
} from './errores-de-baja.js';

const MAXIMO_DEL_MOTIVO = 300;

/** Por qué se anula el registro (no la FEL: solo su emisor la anula en la SAT). */
export const CAUSAS_DE_ANULACION = [
  'error_de_captura',
  'fel_anulada_por_el_emisor',
  'no_corresponde_a_la_empresa',
] as const;
export type CausaDeAnulacion = (typeof CAUSAS_DE_ANULACION)[number];

/** La causa como se lee en pantalla y en los informes. */
export const TEXTO_DE_CAUSA_DE_ANULACION: Record<CausaDeAnulacion, string> = {
  error_de_captura: 'Error de captura',
  fel_anulada_por_el_emisor: 'El emisor anuló la FEL en la SAT',
  no_corresponde_a_la_empresa: 'No es una compra de esta empresa',
};

/** Lo que se sabe de un documento para decidir si se anula o se elimina. */
export interface HechosDeUnDocumento {
  anulado: boolean;
  /** El destino ya lo procesó (`procesado_en_destino_en` lleno). */
  procesadoEnElDestino: boolean;
  /** Notas de crédito o de débito que lo corrigen y siguen vigentes. */
  notasVigentes: number;
  /** Todas las notas que lo corrigen, también las anuladas (la llave foránea las cuenta). */
  notasEnTotal: number;
}

/** Lo que la pantalla puede ofrecer de un documento. */
export interface AccionesDeDocumento {
  puedeAnular: boolean;
  puedeEliminar: boolean;
}

/** Se anula lo vigente que no tenga notas (de crédito o de débito) vigentes. */
export function sePuedeAnular(hechos: HechosDeUnDocumento): boolean {
  return !hechos.anulado && hechos.notasVigentes === 0;
}

/**
 * «Limpio» es lo que se puede eliminar de verdad: vigente, sin procesar en el destino y sin notas de crédito
 * ni de débito (ni siquiera anuladas). Lo anulado se queda como rastro fiscal.
 */
export function sePuedeEliminar(hechos: HechosDeUnDocumento): boolean {
  return !hechos.anulado && !hechos.procesadoEnElDestino && hechos.notasEnTotal === 0;
}

export function accionesDeDocumento(hechos: HechosDeUnDocumento): AccionesDeDocumento {
  return { puedeAnular: sePuedeAnular(hechos), puedeEliminar: sePuedeEliminar(hechos) };
}

/** @throws DocumentoYaAnulado o DocumentoConNotasVigentes si no se puede anular. */
export function exigirAnulable(hechos: HechosDeUnDocumento): void {
  if (hechos.anulado) throw new DocumentoYaAnulado();
  if (hechos.notasVigentes > 0) throw new DocumentoConNotasVigentes();
}

/** @throws DocumentoYaAnulado, DocumentoProcesadoEnElDestino o DocumentoConNotas si no se puede eliminar. */
export function exigirEliminable(hechos: HechosDeUnDocumento): void {
  if (hechos.anulado) throw new DocumentoYaAnulado();
  if (hechos.procesadoEnElDestino) throw new DocumentoProcesadoEnElDestino();
  if (hechos.notasEnTotal > 0) throw new DocumentoConNotas();
}

/** El motivo sin espacios sobrantes: de 1 a 300 caracteres. */
export function motivoDeAnulacionValido(motivo: string): string {
  const limpio = motivo.trim();
  if (limpio.length === 0 || limpio.length > MAXIMO_DEL_MOTIVO) throw new MotivoDeAnulacionInvalido();
  return limpio;
}

/** @throws CausaDeAnulacionInvalida si no es una de `CAUSAS_DE_ANULACION`. */
export function causaDeAnulacionValida(causa: string): CausaDeAnulacion {
  const conocida = CAUSAS_DE_ANULACION.find((posible) => posible === causa);
  if (!conocida) throw new CausaDeAnulacionInvalida();
  return conocida;
}

export interface BajaPorPeriodo {
  periodo: string;
  empresaConCreditoFiscal: boolean;
  /** La declaración en la que iba el documento, si se sabe. */
  declaracion?: DeclaracionCitada | null;
  esNotaDeCredito?: boolean;
}

export const AVISO_DE_NOTA_DE_CREDITO_DECLARADA =
  'Al anularla sube su crédito fiscal y la SAT puede no aceptarlo. Consúltelo con su contador antes de rectificar.';

/**
 * Avisos de anular o eliminar un documento por su período. Si iba en una declaración, hay que rectificar (y la nota de
 * crédito además lo consulta); si no se sabe y el período es anterior al mes actual, puede estar declarado. Sin crédito
 * fiscal no hay nada que rectificar. `hoy` lo da quien llama (el dominio no lee el reloj).
 */
export function avisosDeBajaPorPeriodo(baja: BajaPorPeriodo, hoy: string): string[] {
  const { periodo, empresaConCreditoFiscal, declaracion, esNotaDeCredito } = baja;
  if (!empresaConCreditoFiscal) return [];
  if (!declaracion) return periodo < primerDiaDelMes(hoy) ? [AVISO_DE_PERIODO_PASADO] : [];
  const aviso = avisoDeBajaDeLoDeclarado(periodo, declaracion);
  return esNotaDeCredito ? [aviso, AVISO_DE_NOTA_DE_CREDITO_DECLARADA] : [aviso];
}
