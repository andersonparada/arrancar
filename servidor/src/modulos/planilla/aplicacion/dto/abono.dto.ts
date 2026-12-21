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
  terminoElDescuento: boolean;
  estado: EstadoDeAbono;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  registradoPor: string | null;
}

/** Lo que se pide para registrar un abono en efectivo. */
export interface SolicitudDeAbono {
  /** El monto devuelto, en quetzales. */
  monto: string;
  /** `AAAA-MM-DD`: hoy si falta; nunca futura. */
  fecha?: string | null | undefined;
  recibidoPor: string;
  motivo: string;
}

export function aAbonoDto(abono: AbonoRegistrado): AbonoDto {
  const { montoCentavos, ...resto } = abono;
  return { ...resto, monto: deCentavos(montoCentavos) };
}
