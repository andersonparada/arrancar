import type { ClaseDeNotaDeVenta, EstadoDeNotaDeVenta, TipoDeNotaDeVenta } from '../../dominio/nota-de-venta.js';
import type { LiquidacionPorGuardar } from './puertos-de-intereses.js';

/** La parte del interés que la nota de débito cobra, tal como se calculó al pedirla. */
export type InteresDeLaNota = Pick<
  LiquidacionPorGuardar,
  'cargoId' | 'desde' | 'capitalCentavos' | 'dias' | 'tasaAnual'
>;

export interface NotaDeVentaNueva {
  id: string;
  empresaId: string;
  ventaId: string;
  cajaId: string;
  claseDeCaja: string;
  clase: ClaseDeNotaDeVenta;
  tipoDte: TipoDeNotaDeVenta;
  conceptoDeIngresoId: string;
  montoCentavos: number;
  motivo: string;
  interes: InteresDeLaNota | null;
  solicitudId: string;
}

export interface NotaDeVentaGuardada extends Omit<NotaDeVentaNueva, 'empresaId'> {
  estado: EstadoDeNotaDeVenta;
  rechazo: string | null;
  creadaEn: Date;
}

export interface CambiosDeLaNota {
  estado: 'hecha' | 'rechazada';
  rechazo?: string | null;
  certificacionId?: string;
  /** El cargo (débito) o el abono (rebaja) que dejó en la cartera. */
  documentoId?: string;
}

export interface NotasDeVenta {
  crear(nota: NotaDeVentaNueva): Promise<void>;
  porId(id: string): Promise<NotaDeVentaGuardada | null>;
  /** Las de la venta, la más nueva primero. */
  deLaVenta(ventaId: string): Promise<NotaDeVentaGuardada[]>;
  anotar(id: string, cambios: CambiosDeLaNota): Promise<void>;
  /** Los cargos que tienen un interés pedido en una nota que todavía no se certifica. */
  cargosConInteresEnTramite(cargoIds: readonly string[]): Promise<string[]>;
}

export interface ConceptoParaLaNota {
  id: string;
  nombre: string;
}

export interface ConceptosDeIngresoActivos {
  /** Por nombre. */
  listar(): Promise<ConceptoParaLaNota[]>;
}
