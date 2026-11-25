import type { DestinoDeDocumento } from './destinos-de-documento.js';
import {
  DisputaNoAbierta,
  DisputaSeAclaraEnElDestino,
  DisputaYaAbierta,
  DocumentoNoDisputable,
  DocumentoNuevoNoAclara,
  TextoDeDisputaInvalido,
} from './errores-de-disputa.js';
import { ultimoPeriodoConCredito } from './periodo-del-libro.js';

export type SituacionDeLaDisputa = 'abierta' | 'retirada' | 'aclarada';
export type OrigenDeLaDisputa = 'libro-de-compras' | DestinoDeDocumento;

const MAXIMO_DEL_TEXTO = 300;

/** Lo que se sabe de una disputa guardada. */
export interface DisputaDeAnulacion {
  id: string;
  documentoId: string;
  motivo: string;
  pruebaDePago: string;
  /** Primer día del último período con crédito (`AAAA-MM-01`). */
  periodoLimite: string;
  situacion: SituacionDeLaDisputa;
  documentoNuevoId: string | null;
  motivoDelCierre: string | null;
  origen: OrigenDeLaDisputa;
}

/** Lo que importa del documento para abrir la disputa. */
export interface HechosParaDisputar {
  anulado: boolean;
  causaDeAnulacion: string | null;
}

/** Lo que importa de un documento para ver si el nuevo aclara la disputa del anulado. */
export interface HechosParaAclarar {
  vigente: boolean;
  proveedorId: string;
  destino: DestinoDeDocumento;
  esNota: boolean;
}

/** Quita espacios y exige 1 a 300 caracteres. @throws TextoDeDisputaInvalido */
export function textoDeDisputaValido(texto: string | null | undefined, campo: string): string {
  const limpio = (texto ?? '').trim();
  if (limpio.length === 0 || limpio.length > MAXIMO_DEL_TEXTO) throw new TextoDeDisputaInvalido(campo);
  return limpio;
}

/** El último período con crédito si la FEL se aclara: el mismo cálculo del libro (Ley del IVA art. 20). */
export const periodoLimiteDeLaDisputa = (fechaDeEmision: string): string => ultimoPeriodoConCredito(fechaDeEmision);

/** @throws DocumentoNoDisputable si el documento no está anulado por su emisor. */
export function exigirDisputable(hechos: HechosParaDisputar): void {
  if (!hechos.anulado || hechos.causaDeAnulacion !== 'fel_anulada_por_el_emisor') throw new DocumentoNoDisputable();
}

/** @throws DisputaYaAbierta */
export function exigirSinDisputaAbierta(abierta: DisputaDeAnulacion | null): void {
  if (abierta) throw new DisputaYaAbierta();
}

/** @throws DisputaNoAbierta */
export function exigirAbierta(abierta: DisputaDeAnulacion | null): DisputaDeAnulacion {
  if (!abierta) throw new DisputaNoAbierta();
  return abierta;
}

/**
 * La FEL que aclara debe estar vigente, ser factura (no nota), del mismo proveedor y del mismo destino que el anulado.
 * @throws DocumentoNuevoNoAclara
 */
export function exigirQueAclare(anulado: HechosParaAclarar, nuevo: HechosParaAclarar): void {
  if (!nuevo.vigente) throw new DocumentoNuevoNoAclara('no está vigente.');
  if (nuevo.esNota) throw new DocumentoNuevoNoAclara('es una nota, no una factura.');
  if (nuevo.proveedorId !== anulado.proveedorId) throw new DocumentoNuevoNoAclara('es de otro proveedor.');
  if (nuevo.destino !== anulado.destino) throw new DocumentoNuevoNoAclara('va a otro destino.');
}

/**
 * Desde el libro no se aclara lo que tiene destino Caja chica: allá el reemplazo mueve el comprobante. Si la orden viene
 * del propio destino, sí.
 * @throws DisputaSeAclaraEnElDestino
 */
export function exigirQueSeAclareEnSuSitio(por: { destino: DestinoDeDocumento; origen: OrigenDeLaDisputa }): void {
  if (por.destino === 'caja-chica' && por.origen !== 'caja-chica') throw new DisputaSeAclaraEnElDestino('Caja chica');
}

/** El aviso de que, vencido el período, ya no habrá crédito por esa FEL. */
export const AVISO_DE_DISPUTA_FUERA_DE_PLAZO =
  'Ya pasó el último período con crédito de esta FEL: no podrá tomarlo. Un reemplazo tendrá su propio plazo.';
