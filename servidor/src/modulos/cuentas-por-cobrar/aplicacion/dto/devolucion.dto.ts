import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import type { DevolucionLeida } from '../puertos/puertos-de-devoluciones.js';

export interface DevolucionDto {
  id: string;
  clienteId: string;
  clienteNombre: string;
  numero: number;
  anioDeNumero: number;
  fecha: string;
  monto: string;
  medio: string;
  /** La que se escribió o, si salió por Bancos, la del cheque o la nota. */
  referencia: string | null;
  recibidoPor: string | null;
  movimientoId: string | null;
  motivo: string;
  estado: string;
  motivoDeAnulacion: string | null;
  origenes: Array<{ cobroId: string | null; abonoId: string | null; referencia: string; monto: string }>;
}

export function devolucionDto({ montoCentavos, detalle, ...devolucion }: DevolucionLeida): DevolucionDto {
  const { origenes: _sinDetalle, autorizacionId: _autorizacion, ...resto } = devolucion;
  return {
    ...resto,
    monto: deCentavos(montoCentavos),
    origenes: detalle.map(({ montoCentavos: centavos, ...origen }) => ({ ...origen, monto: deCentavos(centavos) })),
  };
}
