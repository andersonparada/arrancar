import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { UnidadDeSuperficie } from '../composables/superficie/edicion-de-superficie';

export type EstadoDePlantacion = 'en_formacion' | 'en_produccion' | 'retirada' | 'perdida';

/** Una parcela de una plantación; la superficie viaja en m² con dos decimales. */
export interface ParcelaDePlantacion {
  parcelaId: string;
  parcelaCodigo: string;
  parcelaNombre: string;
  superficieM2: string;
}

/** Plantación tal como la manda el servidor. */
export interface Plantacion {
  id: string;
  codigo: string;
  localidadId: string;
  localidadNombre: string;
  cultivoId: string;
  cultivoNombre: string;
  variedadId: string | null;
  variedadNombre: string | null;
  fechaDeSiembra: string;
  plantas: number | null;
  distanciamiento: string | null;
  estado: EstadoDePlantacion;
  fechaDeInicioDeProduccion: string | null;
  activoFijoId: string | null;
  fechaDeRetiro: string | null;
  causaDeRetiro: string | null;
  observaciones: string | null;
  parcelas: ParcelaDePlantacion[];
  cicloDeFormacionId: string | null;
}

/** Una parcela al guardar: la cantidad en la unidad que el operador escribió. */
export interface DatosDeSuperficie {
  parcelaId: string;
  cantidad: string;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: number | null;
}

/** Lo único que se cambia de una plantación ya registrada. */
export interface DatosDeEdicionDePlantacion {
  variedadId: string | null;
  plantas: number | null;
  distanciamiento: string | null;
  observaciones: string | null;
}

/** Lo que se manda para registrar una plantación. */
export interface DatosDePlantacion extends DatosDeEdicionDePlantacion {
  codigo: string;
  localidadId: string;
  cultivoId: string;
  fechaDeSiembra: string;
  nombreDelCicloDeFormacion: string | null;
  parcelas: DatosDeSuperficie[];
}

/** Una recomendación del servidor tras pasar la plantación a producción o deshacerlo; no impide el paso. */
export interface AvisoDePlantacion {
  codigo: string;
  mensaje: string;
}

/** Lo que responde pasar a producción o deshacer el inicio: la plantación y los avisos. */
export interface ResultadoDePlantacion {
  plantacion: Plantacion;
  avisos: AvisoDePlantacion[];
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDePlantaciones {
  localidadId?: string | null;
  cultivoId?: string | null;
  estado?: EstadoDePlantacion | null;
}

const RUTA = '/cultivos/plantaciones';

/** Los filtros como consulta de la URL. */
function consultaDe(filtros: FiltrosDePlantaciones): Record<string, string> {
  const consulta: Record<string, string> = {};
  if (filtros.localidadId) consulta.localidadId = filtros.localidadId;
  if (filtros.cultivoId) consulta.cultivoId = filtros.cultivoId;
  if (filtros.estado) consulta.estado = filtros.estado;
  return consulta;
}

export class ApiPlantaciones {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel (una fila por parcela). */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtros: FiltrosDePlantaciones = {}) {
    return this.http.obtener<Plantacion[]>(RUTA, consultaDe(filtros));
  }

  obtener(id: string) {
    return this.http.obtener<Plantacion>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDePlantacion) {
    return this.http.crear<Plantacion>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeEdicionDePlantacion) {
    return this.http.reemplazar<Plantacion>(`${RUTA}/${id}`, datos);
  }

  /** Entrega el saldo de la formación a Activos fijos y pasa la plantación a producción. */
  iniciarProduccion(id: string, fecha: string) {
    return this.http.crear<ResultadoDePlantacion>(`${RUTA}/${id}/iniciar-produccion`, { fecha });
  }

  /** Deshace el paso a producción: la plantación vuelve a formación. */
  anularInicio(id: string, motivo: string) {
    return this.http.crear<ResultadoDePlantacion>(`${RUTA}/${id}/anular-inicio`, { motivo });
  }

  /** Da de baja la plantación en producción (renovación, zoca, plaga…). */
  retirar(id: string, datos: { causa: string; fecha: string }) {
    return this.http.crear<Plantacion>(`${RUTA}/${id}/retirar`, datos);
  }
}

export const apiPlantaciones = new ApiPlantaciones(clienteHttp);
