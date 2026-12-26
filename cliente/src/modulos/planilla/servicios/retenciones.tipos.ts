/** Lo retenido para terceros y sus pagos, como lo manda el servidor. El dinero va como texto; sin ver montos, nulo. */
import type { AvisoDePago } from './pagos.tipos';

export type FormaDePagoDeRetencion = 'transferencia' | 'sin_banco';
export type MedioRealDeRetencion = 'efectivo' | 'cheque' | 'transferencia';
export type EntregaDeRetencion = 'al_beneficiario' | 'a_una_cuenta' | 'al_juzgado';

export interface SenalDeAutorizacion {
  por: 'liberacion' | 'cambio_de_entrega';
  nombre: string | null;
  usuarioDesde: string | null;
  autorizadaEl: string;
  ultimoCambioDeContrasena: string | null;
  contrasenaPuestaPorOtro: boolean;
}

export interface SenalesDelPago {
  registroLaOrden: string | null;
  pagadoPor: string | null;
  autorizaciones: SenalDeAutorizacion[];
}

export interface PagoDeRetencion {
  id: string;
  numero: number;
  anio: number;
  deEmbargo: boolean;
  estado: 'vigente' | 'anulado';
  fecha: string;
  forma: FormaDePagoDeRetencion;
  movimientoId: string | null;
  medioReal: MedioRealDeRetencion | null;
  pagador: string | null;
  referenciaDelMedio: string | null;
  monto: string | null;
  /** Tiene líneas que quien mira no ve: no se anula ni se le anota comprobante. */
  incompleto: boolean;
  beneficiario: { id: string; nombre: string | null };
  entrega: EntregaDeRetencion;
  receptor: string;
  cuentaDeEntrega: string | null;
  separacion: 'cumplida' | 'excepcion';
  motivoDeSeparacion: string | null;
  comprobanteNumero: string | null;
  comprobanteFecha: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  lineas: { lineaId: string; monto: string | null; liberada: boolean }[];
  avisos: AvisoDePago[];
  senales: SenalesDelPago | null;
}
