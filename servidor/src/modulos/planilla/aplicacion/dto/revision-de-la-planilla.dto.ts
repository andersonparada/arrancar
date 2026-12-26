import type { DiasSinAnotar } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import type { LocalidadSinDepartamento, PersonaSinIgss } from '../puertos/puertos-de-recibos.js';

/** Lo que se dice de una planilla calculada antes de aprobarla. */
export interface RevisionDeLaPlanillaDto {
  diasSinAnotar: DiasSinAnotar;
  exigeMotivoDeDias: boolean;
  laboresSinDestino: string[];
  personasSinIgss: PersonaSinIgss[];
  exigeMotivoSinIgss: boolean;
  /** Impiden aprobar. */
  localidadesSinDepartamento: LocalidadSinDepartamento[];
}
