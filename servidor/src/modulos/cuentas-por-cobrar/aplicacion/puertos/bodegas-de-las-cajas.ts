import type { CajaSinSuBodega } from '../dto/avisos-de-accesos.dto.js';

export interface BodegasDeLasCajas {
  /** Las cajas asignadas al usuario cuya bodega no tiene asignada. */
  sinAsignar(usuarioId: string): Promise<CajaSinSuBodega[]>;
}
