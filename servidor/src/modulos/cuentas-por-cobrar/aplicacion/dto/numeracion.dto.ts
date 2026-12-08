import type { DocumentoNumerado } from '../../dominio/numeracion-de-control.js';

/** Lo que se guarda de una numeración de control, sin el próximo número. */
export interface NumeracionRegistradaDto {
  id: string;
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  formaNombre: string | null;
  cajaId: string | null;
  cajaNombre: string | null;
  prefijo: string;
  activa: boolean;
}

/**
 * Numeración tal como la ve el usuario. El próximo número y su vista previa solo salen si la numeración es general o
 * de una caja a la que quien pregunta tiene acceso (o ve todas): a los demás, `null` (§25.10).
 */
export interface NumeracionDto extends NumeracionRegistradaDto {
  proximoNumero: number | null;
  /** Así se imprimirá el próximo, por ejemplo `CV-000124`. */
  vistaPrevia: string | null;
}

/** Lo que se escribe para crear una numeración; el documento y la forma no cambian después. */
export interface SolicitudDeNumeracionNueva {
  nombre: string;
  documento: DocumentoNumerado;
  formaId: string | null;
  cajaId: string | null;
  prefijo: string;
}

/** Lo que se puede cambiar de una numeración: sin documentos, todo esto; con documentos, solo nombre y activa. */
export interface SolicitudDeCambioDeNumeracion {
  nombre: string;
  prefijo: string;
  cajaId: string | null;
  activa: boolean;
}
