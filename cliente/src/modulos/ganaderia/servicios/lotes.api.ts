import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { Especie } from '../composables/especies';

export type FinalidadDeLote = 'levante' | 'engorde' | 'cria' | 'ordeno' | 'reemplazo' | 'descarte' | 'otro';
export type EstadoDeLote = 'abierto' | 'cerrado';

/** Lote tal como lo manda el servidor en la lista. */
export interface Lote {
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
  /** Los animales vigentes en el lote. */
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

export interface FichaDeLote extends Lote {
  animales: AnimalDelLote[];
}

/** Lo que se corrige de un lote: la finca y la especie no cambian. */
export interface DatosDeEdicionDeLote {
  codigo: string;
  nombre: string;
  finalidad: FinalidadDeLote;
  fechaDeInicio: string;
  pesoMetaKg: string | null;
  gdpMetaKg: string | null;
  fechaObjetivo: string | null;
  observaciones: string | null;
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
