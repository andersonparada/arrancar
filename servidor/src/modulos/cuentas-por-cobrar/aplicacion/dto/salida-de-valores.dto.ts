import { deCentavos } from '../../../core/compartido/dominio/centavos.js';
import { numeroDeSalida, type SalidaDeValores } from '../../dominio/salidas/salida-de-valores.js';
import type { FilaDeSalida } from '../puertos/puertos-de-salidas.js';

export interface SalidaDeValoresDto extends Omit<SalidaDeValores, 'efectivoCentavos' | 'anioDeNumero' | 'numero'> {
  /** Con el año delante si la empresa reinicia sus correlativos cada año. */
  numero: string;
  efectivo: string;
  conceptoNombre: string | null;
  registradaPor: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  entregadoEl: string | null;
}

/** La salida sin lo que se lee de otras tablas; es lo que guarda la auditoría. */
export function datosDeSalidaDto({ efectivoCentavos, anioDeNumero, numero, ...salida }: SalidaDeValores) {
  return { ...salida, numero: numeroDeSalida({ anioDeNumero, numero }), efectivo: deCentavos(efectivoCentavos) };
}

export function salidaDto({
  salida,
  conceptoNombre,
  registradaPor,
  anulacion,
  entregadoEl,
}: FilaDeSalida): SalidaDeValoresDto {
  return {
    ...datosDeSalidaDto(salida),
    conceptoNombre,
    registradaPor,
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    entregadoEl: entregadoEl ?? null,
  };
}
