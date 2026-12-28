import type { DatosDeManejo, ManejoDeLote } from '../../dominio/manejo-de-lote.js';
import type { Propiedad } from '../../dominio/propiedad.js';
import type { Especie } from '../../dominio/especies.js';
import type { ProyeccionALaMeta } from '../../dominio/ganancia-diaria.js';
import type { EstadoDeLote, FinalidadDeLote } from '../../dominio/finalidades-de-lote.js';

/** Lote tal como lo ve la lista: sus datos, su finca y cuántas cabezas tiene hoy. */
export interface LoteDto {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  especie: Especie;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  estado: EstadoDeLote;
  fechaDeCierre: string | null;
  observaciones: string | null;
  /** Cómo se llevan las cabezas; la propiedad y el dueño solo van en los lotes por cabezas. */
  manejo: ManejoDeLote;
  propiedad: Propiedad | null;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
  lineaGenetica: string | null;
  /** La instalación de su finca donde está, si la finca las lleva. */
  instalacionId: string | null;
  instalacionNombre: string | null;
  /** Los animales vigentes en el lote o, por cabezas, su saldo. */
  cabezas: number;
}

/** El avance de un lote contra su plan de levante, calculado con sus pesajes de lote (§12.1). */
export interface AvanceDelLoteDto {
  /** Peso promedio del último pesaje y su fecha; nulos si el lote no se ha pesado. */
  pesoPromedioKg: number | null;
  fechaDelUltimoPeso: string | null;
  gananciaDiariaKg: number | null;
  /** El peso promedio sobre la meta de peso (en %, puede pasar de 100); nulo sin meta o sin pesajes. */
  porcentajeDeLaMetaDePeso: number | null;
  /** La ganancia reciente sobre la meta de ganancia (en %); nulo sin meta o sin ganancia. */
  porcentajeDeLaMetaDeGanancia: number | null;
  /** Días y fecha en que llegaría a la meta de peso a ese ritmo; nulo sin meta o sin ganancia positiva. */
  proyeccion: ProyeccionALaMeta | null;
}

/** Un lote con su avance calculado (el del reporte «Ganancia de peso»). */
export interface LoteConAvanceDto extends LoteDto {
  avance: AvanceDelLoteDto;
}

/** Un lote de la lista: sus datos y su avance, nulo si el operador no tiene `ganaderia.pesajes.ver`. */
export interface LoteEnListaDto extends LoteDto {
  avance: AvanceDelLoteDto | null;
}

/** Un animal que está en el lote, para su ficha. */
export interface AnimalDelLoteDto {
  id: string;
  arete: string | null;
  nombre: string | null;
  categoria: string;
  /** Desde cuándo está en el lote. */
  desde: string;
}

export interface FichaDeLoteDto extends LoteDto {
  /** Cuánto cabe en su instalación y cuántas cabezas hay hoy en ella (de todos sus lotes abiertos). */
  instalacion: { capacidad: number | null; cabezas: number } | null;
  animales: AnimalDelLoteDto[];
  /** El saldo de hoy por categoría, solo en los lotes por cabezas. */
  saldos: { categoria: string; cabezas: number }[];
  /** Lo que hoy aún se puede anotar como muerto o descartado sin causa; solo en los lotes por cabezas abiertos. */
  muertesSinCausa?: { quedanHoy: number; nunca: boolean };
}

type CampoDeManejo = keyof DatosDeManejo;

/** Lo que se recibe para registrar un lote, ya validado en su forma; sin manejo es por animal. */
export type SolicitudDeLote = Omit<
  LoteDto,
  | 'id'
  | 'localidadNombre'
  | 'estado'
  | 'fechaDeCierre'
  | 'cabezas'
  | 'instalacionId'
  | 'instalacionNombre'
  | CampoDeManejo
> &
  Partial<DatosDeManejo> & { instalacionId?: string | null };

/** Lo que se corrige de un lote: ni la finca ni la especie cambian. */
export type SolicitudDeEdicionDeLote = Omit<SolicitudDeLote, 'localidadId' | 'especie'>;

/** Qué animales entran a un lote (o salen de él) y desde qué día. */
export interface SolicitudDeAnimalesEnLote {
  animalIds: string[];
  fecha: string;
}

/** Con qué fecha se cierra el lote. */
export interface SolicitudDeCierreDeLote {
  fecha: string;
}
