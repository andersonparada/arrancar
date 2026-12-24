import { montoEnLetras } from '../../../core/compartido/dominio/monto-en-letras.js';
import type { DevolucionLeida } from '../puertos/puertos-de-devoluciones.js';
import { devolucionDto, type DevolucionDto } from './devolucion.dto.js';

export interface ConstanciaDeDevolucionDto extends DevolucionDto {
  montoEnLetras: string;
  /** La devolución es anterior a la copia del nombre: la hoja lleva el de hoy y lo dice. */
  nombreDelClienteEsElActual: boolean;
  autorizadoPor: string | null;
  anulada: boolean;
  reimpresion: boolean;
}

interface DeLaEmision {
  autorizadoPor: string | null;
  reimpresion: boolean;
}

/** La hoja con el nombre que tenía el cliente al devolverle. */
export function constanciaDto(devolucion: DevolucionLeida, emision: DeLaEmision): ConstanciaDeDevolucionDto {
  const copia = devolucion.nombreDelCliente;
  return {
    ...devolucionDto(devolucion),
    clienteNombre: copia ?? devolucion.clienteNombre,
    nombreDelClienteEsElActual: !copia,
    montoEnLetras: montoEnLetras(devolucion.montoCentavos),
    anulada: devolucion.estado === 'anulado',
    ...emision,
  };
}
