import type { DiasSinAnotar } from '../../dominio/dias-de-cuadrilla/dias-sin-anotar.tipos.js';
import type { PrestacionDeMas } from '../prestaciones-de-mas.js';
import type { LocalidadSinDepartamento, PersonaSinIgss } from '../puertos/puertos-de-recibos.js';

/** Lo que se dice de una planilla calculada antes de aprobarla. */
export interface RevisionDeLaPlanillaDto {
  diasSinAnotar: DiasSinAnotar;
  exigeMotivoDeDias: boolean;
  laboresSinDestino: string[];
  personasSinIgss: PersonaSinIgss[];
  exigeMotivoSinIgss: boolean;
  /** Aguinaldo o Bono 14 pagados por encima de lo que corresponde, sin cifras. */
  prestacionesDeMas: (Pick<PrestacionDeMas, 'trabajadorId' | 'nombre' | 'prestacion' | 'periodo'> & {
    /** No hay con qué calcular lo que corresponde y ya había pagos del período. */
    sinCalculo: boolean;
  })[];
  exigeMotivoPrestacionDeMas: boolean;
  /** Impiden aprobar. */
  localidadesSinDepartamento: LocalidadSinDepartamento[];
}
