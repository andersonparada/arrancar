import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { Propiedad } from './animales.api';
import type { Especie } from '../composables/especies';

export type FinalidadDeLote = 'levante' | 'engorde' | 'cria' | 'ordeno' | 'postura' | 'reemplazo' | 'descarte' | 'otro';
export type EstadoDeLote = 'abierto' | 'cerrado';
/** Cómo se llevan las cabezas: una fila por animal, o solo cuántas hay. */
export type ManejoDeLote = 'por_animal' | 'por_cabezas';

/** El manejo del lote; la propiedad y el dueño solo van en los lotes por cabezas. */
export interface DatosDeManejo {
  manejo: ManejoDeLote;
  propiedad: Propiedad | null;
  propietarioId: string | null;
  propietario: string | null;
  porcentajePropio: string | null;
  lineaGenetica: string | null;
}

export interface SaldoDeCategoria {
  categoria: string;
  cabezas: number;
}

/** Lote tal como lo manda el servidor en la lista. */
export interface Lote extends Partial<DatosDeManejo> {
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
  /** La instalación donde está, en las fincas que las llevan. */
  instalacionId?: string | null;
  instalacionNombre?: string | null;
  /** Los animales vigentes en el lote o, por cabezas, su saldo. */
  cabezas: number;
}

/** El avance de un lote contra su plan de levante; todo nulo sin pesajes o sin metas. */
export interface AvanceDelLote {
  pesoPromedioKg: number | null;
  fechaDelUltimoPeso: string | null;
  gananciaDiariaKg: number | null;
  /** Peso promedio sobre la meta de peso, en %: puede pasar de 100. */
  porcentajeDeLaMetaDePeso: number | null;
  porcentajeDeLaMetaDeGanancia: number | null;
  /** Cuándo llegaría a la meta de peso a ese ritmo; `dias` 0 si ya la alcanzó. */
  proyeccion: { dias: number; fecha: string } | null;
}

/** Un lote de la lista: sus datos y su avance, nulo sin `ganaderia.pesajes.ver`. */
export interface LoteEnLista extends Lote {
  avance: AvanceDelLote | null;
}

/** Un lote con su avance calculado (el del reporte «Ganancia de peso»). */
export interface LoteConAvance extends Lote {
  avance: AvanceDelLote;
}

/** Un animal que está en el lote. */
export interface AnimalDelLote {
  id: string;
  arete: string | null;
  nombre: string | null;
  categoria: string;
  desde: string;
}

export interface MuertesSinCausa {
  quedanHoy: number;
  /** La empresa no deja anotar ninguna sin causa, sea cual sea el día. */
  nunca: boolean;
}

export interface FichaDeLote extends Lote {
  /** Cuánto cabe en su instalación y cuántas cabezas hay hoy en ella. */
  instalacion?: { capacidad: number | null; cabezas: number } | null;
  animales: AnimalDelLote[];
  /** El saldo de hoy por categoría, solo en los lotes por cabezas. */
  saldos?: SaldoDeCategoria[];
  /** Lo que hoy aún se anota como muerto o descartado sin causa; solo en los lotes por cabezas abiertos. */
  muertesSinCausa?: MuertesSinCausa;
}

/** Lo que se corrige de un lote: la finca y la especie no cambian. */
export interface DatosDeEdicionDeLote extends Partial<DatosDeManejo> {
  codigo: string;
  nombre: string;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  observaciones: string | null;
  instalacionId?: string | null;
}

/** Lo que se manda para registrar un lote: lo mismo y, además, su finca y su especie. */
export interface DatosDeLote extends DatosDeEdicionDeLote {
  localidadId: string;
  especie: Especie;
}

export interface FiltrosDeLotes {
  localidadId?: string;
  estado?: EstadoDeLote;
}

const RUTA = '/ganaderia/lotes';

export class ApiLotes {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel. */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtros: FiltrosDeLotes = {}) {
    return this.http.obtener<LoteEnLista[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeLote>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeLote) {
    return this.http.crear<Lote>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeEdicionDeLote) {
    return this.http.reemplazar<Lote>(`${RUTA}/${id}`, datos);
  }

  eliminar(id: string) {
    return this.http.eliminar(`${RUTA}/${id}`);
  }

  cerrar(id: string, fecha: string) {
    return this.http.crear<Lote>(`${RUTA}/${id}/cierre`, { fecha });
  }

  reabrir(id: string) {
    return this.http.crear<Lote>(`${RUTA}/${id}/reapertura`, {});
  }

  agregarAnimales(id: string, animalIds: string[], fecha: string) {
    return this.http.crear<Lote>(`${RUTA}/${id}/animales`, { animalIds, fecha });
  }

  sacarAnimales(id: string, animalIds: string[], fecha: string) {
    return this.http.crear<Lote>(`${RUTA}/${id}/animales/salidas`, { animalIds, fecha });
  }
}

export const apiLotes = new ApiLotes(clienteHttp);
