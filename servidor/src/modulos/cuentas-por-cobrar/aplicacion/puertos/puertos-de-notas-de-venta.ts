import type { ClaseFiscalDeProducto } from '../../dominio/producto.js';
import type { SumasDeLaFactura } from '../../dominio/tope-de-rebajas.js';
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
  lineaId: string | null;
  claveDeIdempotencia: string;
  hashDelContenido: string;
}

export interface NotaDeVentaGuardada extends Omit<
  NotaDeVentaNueva,
  'empresaId' | 'claveDeIdempotencia' | 'hashDelContenido'
> {
  estado: EstadoDeNotaDeVenta;
  rechazo: string | null;
  creadaEn: Date;
  /** El cargo o el abono que dejó en la cartera; `null` mientras no se certifica. */
  documentoId: string | null;
}

export interface CambiosDeLaNota {
  estado: 'hecha' | 'rechazada';
  rechazo?: string | null;
  certificacionId?: string;
  /** El cargo (débito) o el abono (rebaja) que dejó en la cartera. */
  documentoId?: string;
  /** En una rebaja, lo que dejó a favor con la marca de una devolución fuera de plazo. */
  saldoHeredado?: string;
}

export interface NotasDeVenta {
  crear(nota: NotaDeVentaNueva): Promise<void>;
  porId(id: string): Promise<NotaDeVentaGuardada | null>;
  porClave(claveDeIdempotencia: string): Promise<{ id: string; hashDelContenido: string } | null>;
  /** Las de la venta, la más nueva primero. */
  deLaVenta(ventaId: string): Promise<NotaDeVentaGuardada[]>;
  anotar(id: string, cambios: CambiosDeLaNota): Promise<void>;
  /** Los cargos con un interés pedido en una nota sin certificar, también de cajas que quien pregunta no ve. */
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

export interface NotasSobreLaFactura {
  /**
   * La factura del Libro con sus notas vigentes y las rebajas que la SAT rechazó y siguen descontadas al cliente; con
   * `claseFiscal`, solo lo de las líneas de esa clase.
   */
  sumas(documentoDeLaFacturaId: string, claseFiscal?: ClaseFiscalDeProducto): Promise<SumasDeLaFactura>;
}
