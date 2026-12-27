import type { CausaDeResto } from '../../../core/contratos/inventarios-restos.contratos.js';
import type { CausaDeDescarteDeCompra } from '../../../core/contratos/libro-de-compras-inventario.contratos.js';

/** Una línea apartada de la bandeja «Por recibir» (INV-5d). */
export interface LineaDescartadaDto {
  lineaId: string;
  documentoId: string;
  numeroDeLinea: number;
  tipoDeDocumento: string;
  documento: string;
  fechaEmision: string;
  proveedorNombre: string;
  conceptoNombre: string;
  descripcion: string | null;
  /** Dinero como texto, positivo también en una nota. */
  costo: string;
  motivo: string;
  causa: CausaDeDescarteDeCompra | CausaDeResto | null;
  /** Nulo si se descartó la línea entera; si no, el resto que se descartó de ella (INV-5f). */
  restoId: string | null;
  /** El monto del resto, como texto; nulo en la línea entera. */
  monto: string | null;
  /** La nota de crédito que cubre el resto, si la hay. */
  notaCompensada: string | null;
  /** Quitó la marca de una compra que hoy es anterior al inicio y no dice la causa. */
  sinCausa: boolean;
  descartadaEn: string;
  descartadaPorNombre: string | null;
}

export interface DescartadasDto {
  lineas: LineaDescartadaDto[];
  total: number;
  pagina: number;
  limite: number;
  /** Los que tienen algo descartado, para el filtro (sin los filtros de la lista). */
  proveedores: { id: string; nombre: string }[];
}

export interface FiltrosDeDescartadas {
  /** Fecha de emisión del documento, desde y hasta (`AAAA-MM-DD`). */
  desde?: string;
  hasta?: string;
  proveedorId?: string;
  pagina: number;
  limite: number;
}
