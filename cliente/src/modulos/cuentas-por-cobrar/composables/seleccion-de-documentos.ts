import type { DocumentoPorCobrar } from '../servicios/tipos';

type DocumentoMarcable = Pick<DocumentoPorCobrar, 'id' | 'clase' | 'estado' | 'clienteId'>;

/**
 * La contraseña se anota en cargos vigentes. Una contraseña es de un solo cliente: con algo ya marcado, solo se pueden
 * marcar más facturas de ese mismo cliente.
 */
export function sePuedeMarcar(documento: DocumentoMarcable, marcados: readonly DocumentoMarcable[]): boolean {
  if (documento.clase !== 'cargo' || documento.estado !== 'vigente') return false;
  return marcados.length === 0 || marcados[0]!.clienteId === documento.clienteId;
}

/** Marca o desmarca un documento. */
export function alternarSeleccion(seleccion: readonly string[], id: string): string[] {
  return seleccion.includes(id) ? seleccion.filter((marcado) => marcado !== id) : [...seleccion, id];
}

/** Lo marcado que sigue estando en la página. */
export function conservarSeleccion(seleccion: readonly string[], disponibles: readonly string[]): string[] {
  return seleccion.filter((id) => disponibles.includes(id));
}

/** Por qué una factura no tiene casilla cuando hay otra de otro cliente marcada. */
export function motivoSinCasilla(documento: DocumentoMarcable, marcados: readonly DocumentoMarcable[]): string | null {
  if (documento.clase !== 'cargo' || documento.estado !== 'vigente') return null;
  return sePuedeMarcar(documento, marcados) ? null : 'Es de otro cliente: la contraseña se anota por cliente.';
}
