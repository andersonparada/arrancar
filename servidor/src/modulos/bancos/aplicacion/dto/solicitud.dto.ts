import type { TipoDeAprobacion } from '../../dominio/aprobaciones/evaluador-de-aprobacion.js';
import type { EstadoDeSolicitud } from '../../dominio/solicitud.js';

/** Solicitud tal como la ve el usuario en pantalla. */
export interface SolicitudDto {
  id: string;
  /** Correlativo `bancos.solicitudes`, con `anioDeNumero` si la empresa reinicia cada año (0 si no). */
  numero: number;
  anioDeNumero: number;
  tipo: TipoDeAprobacion;
  estado: EstadoDeSolicitud;
  cuentaBancariaId: string;
  /** Solo la transferencia. */
  cuentaDestinoId: string | null;
  /** Solo el cheque. */
  chequeraId: string | null;
  fecha: string;
  monto: string;
  beneficiario: string | null;
  conceptoId: string | null;
  /** De quién es el pago (CT-TER-B) y su nombre; nulos si no se dijo. */
  terceroId: string | null;
  terceroNombre: string | null;
  referencia: string | null;
  observaciones: string | null;
  noNegociable: boolean;
  paraAbonoEnCuenta: boolean;
  /** Cuántas personas distintas deben aprobarla; se congela al solicitar. */
  aprobacionesRequeridas: number;
  /** Lo que vale el monto en quetzales al tipo de la fecha; el umbral de aprobación se compara en quetzales. */
  montoEnQuetzales: string;
  /** La suma que decidió el nivel, en quetzales: el monto más lo ya pagado o pedido al mismo beneficiario en el período. */
  acumuladoAlSolicitar: string;
  resueltaPor: string | null;
  resueltaEn: string | null;
  motivo: string | null;
  movimientoId: string | null;
  transferenciaId: string | null;
  ejecutadaEn: string | null;
  ejecutadaPor: string | null;
}

/** Lo que todo pedido trae: cuándo y cuánto, y las notas libres. */
interface PedidoBase {
  fecha: string;
  monto: string;
  referencia: string | null;
  observaciones: string | null;
}

/** Lo que se recibe para solicitar un cheque, una nota de débito o una transferencia, ya validado en su forma. */
export type PedidoDeSolicitud =
  | (PedidoBase & {
      tipo: 'cheque';
      chequeraId: string;
      beneficiario: string;
      terceroId?: string | null;
      conceptoId: string;
      noNegociable: boolean;
      paraAbonoEnCuenta: boolean;
    })
  | (PedidoBase & {
      tipo: 'nota_de_debito';
      cuentaBancariaId: string;
      beneficiario: string;
      terceroId?: string | null;
      conceptoId: string;
    })
  | (PedidoBase & {
      tipo: 'transferencia';
      /** Solo con una tarjeta de crédito en la transferencia (§4.5). */
      conceptoId?: string | null;
      cuentaOrigenId: string;
      cuentaDestinoId: string;
    });
