import type {
  VentaLigada,
  VentaPorLigar,
  MotivoParaNoLigar,
} from '../../../core/contratos/cuentas-por-cobrar-ligas.contratos.js';

/** Una venta bloqueada para ligarla, con lo que hace falta para comprobar que se puede. */
export interface VentaParaLigar extends Omit<VentaLigada, 'pagos'> {
  /** Con lo devuelto; `totalCentavos` es el neto. */
  totalOriginalCentavos: number;
  /** El establecimiento de su caja. */
  localidadId: string | null;
  /** Se anotó como ya facturada en otro sistema. */
  felExterna: boolean;
  /** La fecha de anulación de la última factura que la cubrió. */
  soltadaEl: string | null;
  cajaId: string;
  clienteId: string | null;
  esDirecta: boolean;
  motivo: MotivoParaNoLigar | null;
  /** El cargo vigente del comprobante; nulo si la venta no quedó en la cartera. */
  cargoId: string | null;
  conSaldo: boolean;
  /** La factura del libro que ya la cubre, para reconocer el reintento; nula si no tiene. */
  ligadaA?: FacturaQueYaCubre | null;
  pagos: { id: string; medioId: string; montoCentavos: number; cobroId: string | null }[];
}

export interface FacturaQueYaCubre {
  documentoId: string;
  serie: string | null;
  numero: string;
  autorizacion: string | null;
  fecha: string;
  totalCentavos: number;
  clienteId: string | null;
  /** Cuántas ventas cubre. */
  ventas: number;
}

export interface FiltroDeVentasPorLigar {
  clienteId: string | null;
  totalCentavos: number | null;
  fecha: string;
  /** Cuántos días atrás se pregunta por las ventas sin cliente; nulo, sin límite. */
  dias: number | null;
  /** Cuántas ventas sin cliente, como mucho, se traen. */
  maximo: number;
}

/** Lo hallado al buscar: además, si la venta es del cliente pedido (las de mostrador no lo son). */
export interface VentaHallada extends VentaPorLigar {
  delCliente: boolean;
}

/** Una venta sin factura de un día; de una caja que el usuario no ve no vienen la venta ni la caja. */
export interface FilaDelDia {
  ventaId: string | null;
  numero: string | null;
  cajaId: string | null;
  caja: string | null;
  localidadId: string | null;
  /** El neto de lo devuelto. */
  totalCentavos: number;
  /** Bajo el límite de ley. */
  entra: boolean;
  /** No es de un cliente con NIT o CUI. */
  marcada: boolean;
  visible: boolean;
}

export interface DiaConSuLimite {
  dia: string;
  limiteCentavos: number;
}

export interface RepositorioDeLigas {
  /** Las de todas las cajas, con lo mínimo de cada una; primero las del cliente. */
  porLigar(filtro: FiltroDeVentasPorLigar): Promise<VentaHallada[]>;
  /** De esas ventas, las que el usuario ve por sus cajas. */
  visibles(ventaIds: readonly string[]): Promise<Set<string>>;
  /** La caja de cada venta que el usuario ve; las demás no vienen. */
  cajasDe(ventaIds: readonly string[]): Promise<Map<string, string>>;
  /** Las ventas sin factura de ese día que pueden ir en la factura del día, con el límite de ley en centavos. */
  delDia(dia: string, limiteCentavos: number): Promise<FilaDelDia[]>;
  /** Las de varios días en una sola consulta, cada día con su límite. */
  deVariosDias(dias: readonly DiaConSuLimite[]): Promise<(FilaDelDia & { dia: string })[]>;
  /** Bloquea las ventas en orden de id; las que no son de la empresa no vienen. */
  paraLigar(ventaIds: readonly string[]): Promise<VentaParaLigar[]>;
  guardar(documentoId: string, ventaIds: readonly string[], fecha: string): Promise<string>;
  /** La de la factura del día: cada venta por su neto, y la diferencia con la factura si la hay. */
  guardarDelDia(
    documentoId: string,
    ventaIds: readonly string[],
    datos: { fecha: string; motivo: string | null },
  ): Promise<string>;
  /** Anula la regularización vigente del documento; nulo si no tenía. Devuelve cómo estaba, para la auditoría. */
  soltar(documentoId: string, motivo: string): Promise<{ id: string; anterior: unknown } | null>;
}
