import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Especie } from '../composables/especies';
import type { Propiedad } from './animales.api';
import type { Baja } from './bajas.api';
import type { AvisoDeSalida } from './compras.api';

export type EstadoDeConteo = 'abierto' | 'cerrado' | 'anulado';
/** Por finca, las líneas no llevan potrero; por potrero, una línea sin potrero es el corte «Sin potrero». */
export type AlcanceDeConteo = 'finca' | 'potrero';
export type ClaseDeDiferencia = 'cuadra' | 'faltante' | 'sobrante';

/** Un conteo tal como lo manda el servidor en la lista. */
export interface Conteo {
  id: string;
  localidadId: string;
  localidadNombre: string;
  fecha: string;
  alcance: AlcanceDeConteo;
  responsable: string;
  jornadaId: string | null;
  estado: EstadoDeConteo;
  cerradoEn: string | null;
  observaciones: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
}

/** Lo contado de un corte; con el conteo cerrado trae la foto del sistema y la diferencia. */
export interface LineaDeConteo {
  /** El lote por cabezas de la línea; nulos en lo que se cuenta por animal. */
  loteId?: string | null;
  loteCodigo?: string | null;
  parcelaId: string | null;
  parcelaNombre: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
  cabezasEnSistema: number | null;
  diferencia: number | null;
  clase: ClaseDeDiferencia | null;
  /** En los lotes de un conteo cerrado, lo de la diferencia que aún no se ha anotado. */
  porAnotar?: number;
}

export interface FichaDeConteo extends Conteo {
  lineas: LineaDeConteo[];
  animalesContados: number;
  totalContadas: number;
  totalEnSistema: number | null;
}

/** Un animal que el sistema tenía en la finca ese día y no se vio en el conteo por arete. */
export interface FaltanteDelConteo {
  animalId: string;
  arete: string | null;
  diio: string | null;
  nombre: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  parcelaId: string | null;
}

/** Un corte del hato de la finca ese día (sin cantidades: mientras se cuenta no se enseña lo del sistema). */
export interface CorteDelSistema {
  parcelaId: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
}

/** Lo ya visto en la Manga (con categoría y potrero del día del conteo) y dónde hay hato en la finca. */
export interface AnimalesVistosDelConteo {
  vistos: FaltanteDelConteo[];
  cortesDelSistema: CorteDelSistema[];
}

export interface DatosDeConteo {
  localidadId: string;
  fecha: string;
  alcance: AlcanceDeConteo;
  responsable: string;
  jornadaId: string | null;
  observaciones: string | null;
}

export interface DatosDeLineaDeConteo {
  loteId?: string;
  parcelaId: string | null;
  especie: Especie;
  categoria: string;
  propiedad: Propiedad;
  cabezasContadas: number;
}

export interface DatosDelFaltante {
  animalId: string;
  tipo: 'extravio' | 'robo';
  detalleDeCausa: string | null;
  observaciones: string | null;
}

/** Las cabezas de un lote que un conteo cerrado dice que faltan o sobran. */
export interface CabezasDelConteo {
  loteId: string;
  categoria: string;
  cabezas: number;
  claveDeCaptura: string;
}

export type DatosDelFaltanteDeLote = CabezasDelConteo & Omit<DatosDelFaltante, 'animalId'>;
export type DatosDelSobrante = CabezasDelConteo & { detalle: string | null };

export interface FiltrosDeConteos {
  localidadId?: string;
  estado?: EstadoDeConteo;
  desde?: string;
  hasta?: string;
}

const RUTA = '/ganaderia/conteos';

export class ApiConteos {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeConteos = {}) {
    return this.http.obtener<Conteo[]>(RUTA, { ...filtros });
  }

  obtener(id: string) {
    return this.http.obtener<FichaDeConteo>(`${RUTA}/${id}`);
  }

  abrir(datos: DatosDeConteo) {
    return this.http.crear<FichaDeConteo>(RUTA, datos);
  }

  /** Reemplaza todo lo contado por las líneas dadas y deja el conteo por finca o por potrero. */
  registrarLineas(id: string, alcance: AlcanceDeConteo, lineas: DatosDeLineaDeConteo[]) {
    return this.http.reemplazar<FichaDeConteo>(`${RUTA}/${id}/lineas`, { alcance, lineas });
  }

  /** Anota un animal visto en la Manga; repetirlo no cambia nada. */
  anotarAnimal(id: string, animalId: string) {
    return this.http.reemplazar<FichaDeConteo>(`${RUTA}/${id}/animales/${animalId}`, {});
  }

  /** Los animales ya anotados, para retomar la Manga tras una recarga o una caída de señal. */
  animalesVistos(id: string) {
    return this.http.obtener<AnimalesVistosDelConteo>(`${RUTA}/${id}/animales`);
  }

  quitarAnimal(id: string, animalId: string) {
    return this.http.eliminar<FichaDeConteo>(`${RUTA}/${id}/animales/${animalId}`);
  }

  cerrar(id: string) {
    return this.http.crear<FichaDeConteo>(`${RUTA}/${id}/cierre`, {});
  }

  faltantes(id: string) {
    return this.http.obtener<FaltanteDelConteo[]>(`${RUTA}/${id}/faltantes`);
  }

  registrarFaltante(id: string, datos: DatosDelFaltante | DatosDelFaltanteDeLote) {
    return this.http.crear<{ baja: Baja; avisos: AvisoDeSalida[] }>(`${RUTA}/${id}/faltantes`, datos);
  }

  registrarSobrante(id: string, datos: DatosDelSobrante) {
    return this.http.crear<unknown>(`${RUTA}/${id}/sobrantes`, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<FichaDeConteo>(`${RUTA}/${id}/anulacion`, { motivo });
  }
}

export const apiConteos = new ApiConteos(clienteHttp);
