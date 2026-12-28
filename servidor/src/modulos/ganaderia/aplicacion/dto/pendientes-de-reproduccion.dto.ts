import type { Sexo } from '../../dominio/datos-del-animal.js';
import type { Especie } from '../../dominio/especies.js';
import type { ResultadoDeDiagnostico } from '../../dominio/estado-reproductivo.js';
import type { TipoDeParto } from '../../dominio/reglas-del-parto.js';

/** Lo reproductivo de una hembra en el hato, en bruto: de aquí se derivan sus pendientes. */
export interface HembraConEventos {
  id: string;
  arete: string | null;
  especie: Especie;
  servicios: string[];
  diagnosticos: { fecha: string; resultado: ResultadoDeDiagnostico; fechaProbableDeParto: string | null }[];
  /** Solo los vigentes. */
  partos: { id: string; fecha: string; tipo: TipoDeParto; criasVivas?: number }[];
  lactancias: { desde: string; hasta: string | null; motivoDeCierre: string | null }[];
  /** Los destetes de camada vigentes (cerdas). */
  destetes: { partoId: string; fecha: string }[];
}

/** El último parto de una cerda, con lo necesario para saber si falta destetar su camada. */
export interface CamadaSinCerrar {
  animalId: string;
  arete: string | null;
  especie: Especie;
  partoId: string;
  fecha: string;
  nacidosVivos: number;
  loteId: string | null;
  destetada: boolean;
}

/** Una camada a la que ya toca destetar; la cerda puede haber muerto o salido del hato. */
export interface CamadaPorDestetarDto extends HembraPendienteDto {
  partoId: string;
  nacidosVivos: number;
  loteId: string;
}

/** Una hembra con algo pendiente. */
export interface HembraPendienteDto {
  animalId: string;
  arete: string | null;
  especie: Especie;
  /** El día en que toca la acción (palpar, secar) o se espera el parto. */
  fechaIndicada: string;
  /** Días que pasaron desde `fechaIndicada` (negativo: faltan; solo en los próximos partos). */
  diasDeAtraso: number;
  /** Solo en las crías por destetar: para reconocerlas cuando no tienen arete. */
  nombre?: string | null;
  /** Solo en las crías por destetar: el arete de su madre. */
  madreArete?: string | null;
}

/** Lo necesario para saber si a una cría ya le toca el destete. */
export interface CriaEnElHato {
  id: string;
  arete: string | null;
  nombre: string | null;
  madreArete: string | null;
  especie: Especie;
  sexo: Sexo;
  categoria: string;
  fechaDeNacimiento: string;
}

/** Las listas de pendientes de la reproducción del hato. */
export interface PendientesDeReproduccionDto {
  hoy: string;
  /** Servidas cuyo diagnóstico ya toca (días después del servicio, por especie). */
  porPalpar: HembraPendienteDto[];
  /** Preñadas en lactancia a las que ya toca secar (días antes del parto, por especie). */
  porSecar: HembraPendienteDto[];
  /** Preñadas o secas con fecha probable de parto, de la más cercana a la más lejana. */
  proximosPartos: HembraPendienteDto[];
  /** Cerdas servidas que están en los días de repetir celo («¿Repitió celo?»). */
  porRepetirCelo: HembraPendienteDto[];
  /** Camadas de cerda que aún no se han destetado. */
  camadasPorDestetar: CamadaPorDestetarDto[];
  /** Cerdas destetadas que siguen sin servicio. */
  destetadasSinServir: HembraPendienteDto[];
  /**
   * Crías (ternero o ternera, en el hato, con fecha de nacimiento) a las que ya toca el destete según los días de su
   * especie; `fechaIndicada` es el día en que cumplieron esos días. De la más antigua a la más reciente.
   */
  porDestetar: HembraPendienteDto[];
}
