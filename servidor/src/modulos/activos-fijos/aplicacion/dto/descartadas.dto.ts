import type { CausaDeDescarte } from '../../dominio/descarte.js';

/** Filtros de «Descartadas»; las fechas son las de emisión del documento. */
export interface FiltrosDeDescartadas {
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  /** Desde 1. */
  pagina?: number;
}

/** Una línea descartada de la bandeja. El costo va en texto con dos decimales; la nota de crédito, negativa. */
export interface LineaDescartadaDto {
  descarteId: string;
  lineaId: string;
  documentoId: string;
  documento: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoId: string;
  conceptoNombre: string;
  descripcion: string | null;
  costo: string;
  motivo: string;
  /** Solo en una compra anterior al inicio de la empresa. */
  causa: CausaDeDescarte | null;
  conceptoDeGastoNombre: string | null;
  descartadaPorNombre: string | null;
  /** Instante ISO. */
  descartadaEn: string;
}

export interface DescartadasDto {
  lineas: LineaDescartadaDto[];
  total: number;
  pagina: number;
  porPagina: number;
  /** Los proveedores con algo descartado, por nombre, para el filtro (sin contar los filtros puestos). */
  proveedores: { id: string; nombre: string }[];
}
