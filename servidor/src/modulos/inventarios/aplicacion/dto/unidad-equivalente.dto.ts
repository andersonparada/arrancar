import type { Magnitud } from '../../dominio/magnitudes.js';

export interface UnidadEquivalenteDto {
  id: string;
  nombre: string;
  magnitud: Magnitud;
}
