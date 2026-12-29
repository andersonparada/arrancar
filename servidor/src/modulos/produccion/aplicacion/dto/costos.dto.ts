import type { Actualizacion, LoteConCostosPendientes } from '../puertos/repositorio-de-costos.js';

type ConMonto<T> = Omit<T, 'montoCentavos'> & { monto: string };

export interface CostosDto {
  pendientes: ConMonto<LoteConCostosPendientes>[];
  actualizaciones: ConMonto<Actualizacion>[];
  /** Poner al día y deshacer lo exigen (H-12): la pantalla no ofrece lo que el servidor rechazaría. */
  veTodasLasBodegas: boolean;
}
