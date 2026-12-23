import type { CausaDeDescarte } from '../../dominio/descarte.js';
import type { DescartadasDto, FiltrosDeDescartadas } from '../dto/descartadas.dto.js';

/** Una línea descartada tal como sale de la base: el costo en centavos, con signo. */
export interface FilaDescartada {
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
  costoCentavos: number;
  motivo: string;
  causa: CausaDeDescarte | null;
  conceptoDeGastoNombre: string | null;
  descartadaPorNombre: string | null;
  descartadaEn: Date;
}

export interface PaginaDeDescartadas {
  filas: FilaDescartada[];
  total: number;
}

/** Los descartes vigentes de documentos vigentes, los más recientes primero. */
export interface ConsultasDescartadas {
  pagina(filtros: FiltrosDeDescartadas, limite: { cantidad: number; salto: number }): Promise<PaginaDeDescartadas>;
  /** Los proveedores con algún descarte vigente, por nombre. */
  proveedores(): Promise<DescartadasDto['proveedores']>;
}
