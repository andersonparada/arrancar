import type { Actualizacion, LoteConCostosPendientes } from '../puertos/repositorio-de-costos.js';

type ConMonto<T> = Omit<T, 'montoCentavos'> & { monto: string };

export interface CostosDto {
  pendientes: ConMonto<LoteConCostosPendientes>[];
  actualizaciones: ConMonto<Actualizacion>[];
}
