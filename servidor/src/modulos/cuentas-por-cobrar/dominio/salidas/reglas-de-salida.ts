import {
  DineroYaContado,
  SalidaDeCompra,
  SalidaDePlanilla,
  SalidaDeProveedor,
  SalidaInvalida,
  SalidaYaAnulada,
  type PagoEnOtroModulo,
} from './errores-de-salidas.js';
import type { SalidaDeValores } from './salida-de-valores.js';

export interface FechaDeSalida {
  fecha: string;
  hoy: string;
  /** La fecha del último conteo; nula si nunca se ha contado. */
  ultimoConteo: string | null;
  motivo: string | null;
  /** Si la salida paga algo de Planilla: el rechazo habla de eso. */
  pagoQueSeHace?: PagoEnOtroModulo | undefined;
}

/**
 * No es futura, no es anterior al último conteo (cambiaría un saldo ya contado) y, si es anterior a hoy, lleva motivo.
 * @throws SalidaInvalida, DineroYaContado
 */
export function exigirFechaDeSalida({ fecha, hoy, ultimoConteo, motivo, pagoQueSeHace }: FechaDeSalida): void {
  if (fecha > hoy) throw new SalidaInvalida('fecha', 'La fecha de la salida no puede ser futura.');
  if (ultimoConteo !== null && fecha < ultimoConteo) throw new DineroYaContado(ultimoConteo, pagoQueSeHace);
  if (fecha < hoy && motivo === null) throw new SalidaInvalida('motivo', 'Con una fecha anterior, escriba el motivo.');
}

/** @throws SalidaYaAnulada, SalidaDePlanilla, SalidaDeProveedor, SalidaDeCompra */
export function exigirSalidaAnulable({ estado, destino }: Pick<SalidaDeValores, 'estado' | 'destino'>): void {
  if (estado === 'anulado') throw new SalidaYaAnulada();
  if (destino === 'planilla') throw new SalidaDePlanilla();
  if (destino === 'proveedor') throw new SalidaDeProveedor();
  if (destino === 'compra') throw new SalidaDeCompra();
}
