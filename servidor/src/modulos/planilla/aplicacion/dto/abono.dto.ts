import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { AbonoRegistrado } from '../../dominio/abonos/abono.js';
import type { EstadoDeAbono, FormaDeAbono, TipoDeAbono } from '../../dominio/abonos/datos-de-abono.js';

/** Un abono o reintegro como lo ve la pantalla; el dinero va como texto con dos decimales. */
export interface AbonoDto {
  id: string;
  descuentoId: string;
  tipo: TipoDeAbono;
  forma: FormaDeAbono;
  fecha: string;
  monto: string;
  motivo: string;
  recibidoPor: string | null;
  movimientoId: string | null;
  novedadId: string | null;
  terminoElDescuento: boolean;
  estado: EstadoDeAbono;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  registradoPor: string | null;
  /** Un reintegro que va con la planilla y ninguna aprobada ha pagado todavía. */
  pendienteDePago?: boolean;
}

/** Lo que se pide para registrar un abono: en efectivo sin Bancos, o por depósito con Bancos activo. */
export interface SolicitudDeAbono {
  /** El monto devuelto, en quetzales. */
  monto: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null | undefined;
  /** Quién recibió el efectivo; obligatorio sin Bancos. */
  recibidoPor?: string | null | undefined;
  /** Con Bancos activo: la cuenta de la empresa donde se depositó. */
  cuentaBancariaId?: string | null | undefined;
  referencia?: string | null | undefined;
  motivo: string;
}

export function aAbonoDto(abono: AbonoRegistrado): AbonoDto {
  const { montoCentavos, ...resto } = abono;
  return { ...resto, monto: deCentavos(montoCentavos) };
}
