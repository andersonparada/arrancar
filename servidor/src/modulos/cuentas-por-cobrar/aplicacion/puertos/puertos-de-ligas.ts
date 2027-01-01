import type {
  VentaLigada,
  VentaPorLigar,
  MotivoParaNoLigar,
} from '../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

/** Una venta bloqueada para ligarla, con lo que hace falta para comprobar que se puede. */
export interface VentaParaLigar extends Omit<VentaLigada, 'pagos'> {
  cajaId: string;
  clienteId: string | null;
  esDirecta: boolean;
  motivo: MotivoParaNoLigar | null;
  /** El cargo vigente del comprobante; nulo si la venta no quedó en la cartera. */
  cargoId: string | null;
  conSaldo: boolean;
  pagos: { id: string; medioId: string; montoCentavos: number; cobroId: string | null }[];
}

export interface FiltroDeVentasPorLigar {
  clienteId: string | null;
  totalCentavos: number | null;
  fecha: string;
  /** Cuántos días atrás se pregunta por las ventas sin cliente; nulo, sin límite. */
  dias: number | null;
}

/** Lo hallado al buscar: además, si la venta es del cliente pedido (las de mostrador no lo son). */
export interface VentaHallada extends VentaPorLigar {
  delCliente: boolean;
}

export interface RepositorioDeLigas {
  /** Las de todas las cajas, con lo mínimo de cada una; primero las del cliente. */
  porLigar(filtro: FiltroDeVentasPorLigar): Promise<VentaHallada[]>;
  /** De esas ventas, las que el usuario ve por sus cajas. */
  visibles(ventaIds: readonly string[]): Promise<Set<string>>;
  delDia(fecha: string): Promise<{ cuantas: number; totalCentavos: number }>;
  /** Bloquea las ventas en orden de id; las que no son de la empresa no vienen. */
  paraLigar(ventaIds: readonly string[]): Promise<VentaParaLigar[]>;
  guardar(documentoId: string, ventaIds: readonly string[], fecha: string): Promise<string>;
  /** Anula la regularización vigente del documento; nulo si no tenía. Devuelve cómo estaba, para la auditoría. */
  soltar(documentoId: string, motivo: string): Promise<{ id: string; anterior: unknown } | null>;
}
