import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { AsignacionesDelUsuario } from '../../../../core/identidad/aplicacion/permisos-efectivos.js';
import type { CalculoDeVenta } from '../../../dominio/calculo-de-lineas.js';
import type { Caja } from '../../../dominio/caja.js';
import type { PropiedadesDeForma } from '../../../dominio/forma-de-venta.js';
import type { FechaDeVenta, MotivoDeControlPedido } from '../../../dominio/motivo-y-fecha-de-venta.js';
import type { PagoCalculado } from '../../../dominio/pagos-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';
import type { DatosDeAnticipo } from '../../../dominio/cobros/anticipos.js';
import type { CondicionDeVenta, EntregaDeVenta } from '../../../dominio/condicion-de-venta.js';
import type { FotoFiscalDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';

/** Lo que ya se sabe de quién vende y dónde antes de revisar la venta. */
export interface EntradaDeVenta {
  operador: Operador;
  solicitud: SolicitudDeVenta;
  /** La caja, bloqueada para compartir. */
  caja: Caja;
  asignaciones: AsignacionesDelUsuario;
}

/** La retrofecha de una venta, con su motivo. */
export interface RetrofechaDeVenta {
  motivo: string;
  deAnioAnterior: boolean;
}

/** Quién dio el descuento que pasa del tope sin permiso. */
export interface DescuentoAutorizado {
  usuarioId: string;
  autoaprobado: boolean;
  montoEnCentavos: number;
}

/** Una venta de la caja directa: cobrada sin caja ni turno, con su rastro (§24.8-E). */
export interface CobroDirecto {
  /** Los de los conteos ya ajustados; no bloquean la venta. */
  avisos: string[];
  montoEnCentavos: number;
  medios: { id: string; nombre: string }[];
  /** Quien autorizó el cobro sobre el tope; nulo si no pasó del tope. */
  autorizadoPor: string | null;
  autoaprobado: boolean;
}

/** Quién dejó pasar la deuda; nulo si la empresa solo avisa. */
export interface QuienPermite {
  autorizadoPor: string | null;
  autoaprobado: boolean;
}

/** Lo que queda de rastro de una venta fiada sobre el límite del cliente (§14.2); el dinero como texto. */
export interface LimiteExcedido extends QuienPermite {
  clienteId: string;
  limite: string;
  saldoAntes: string;
  montoFiado: string;
  exceso: string;
  modo: string;
}

/** Lo que la venta necesita de su forma. */
export type FormaDeLaVenta = Pick<
  Readonly<PropiedadesDeForma>,
  'id' | 'nombre' | 'tituloDelComprobante' | 'plantilla' | 'admiteCredito'
>;

/** Todo lo revisado y calculado de una venta, a falta de su número: lista para guardarse. */
export interface VentaPreparada {
  caja: Caja;
  turnoId: string | null;
  forma: FormaDeLaVenta;
  calculo: CalculoDeVenta;
  /** Qué hacer con lo que no tenga existencia. */
  sinExistencia: 'bloquear' | 'descarga_pendiente';
  loteVencido: 'bloquear' | 'autorizar';
  pagos: PagoCalculado[];
  fecha: FechaDeVenta;
  retrofecha: RetrofechaDeVenta | null;
  motivo: MotivoDeControlPedido;
  inscrita: boolean;
  /** NIT, nombre y régimen del mes de la empresa, copiados al vender (§3.6). */
  fiscal: FotoFiscalDeLaEmpresa;
  cliente: { id: string | null; nombre: string };
  /** Quien da los descuentos de las líneas que pasan del tope sin permiso. */
  descuentoAutorizado: DescuentoAutorizado | null;
  /** Solo en la caja directa. */
  cobroDirecto: CobroDirecto | null;
  condicion: CondicionDeVenta;
  entrega: EntregaDeVenta;
  /** Lo pagado al vender, en centavos. */
  pagadoEnCentavos: number;
  /** Solo un pedido con pago. */
  anticipo: DatosDeAnticipo | null;
  /** Cuándo se pasó el límite de crédito y quién lo autorizó; nulo si no se pasó. */
  limiteExcedido: LimiteExcedido | null;
  avisos: string[];
}
