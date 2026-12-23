import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import { intercambioDe } from '@/modulos/core/servicios/intercambio';
import type { UnidadDeSuperficie } from '../composables/superficie/edicion-de-superficie';

export type ClaseDeCiclo = 'anual' | 'formacion' | 'campana' | 'productivo';
export type EstadoDeCiclo = 'planificado' | 'en_curso' | 'cerrado' | 'anulado';

/** Una parcela de un ciclo tal como la manda el servidor; el área viaja en m² con dos decimales. */
export interface ParcelaDeCiclo {
  parcelaId: string;
  parcelaCodigo: string;
  parcelaNombre: string;
  areaSembradaM2: string;
  cantidadOriginal: string | null;
  unidadOriginal: UnidadDeSuperficie | null;
  varasPorLadoDeCuerda: number | null;
  factorDeOcupacion: string;
}

/** Ciclo tal como lo manda el servidor. */
export interface Ciclo {
  id: string;
  codigo: string;
  nombre: string;
  localidadId: string;
  localidadNombre: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  cultivoNombre: string;
  variedadId: string | null;
  variedadNombre: string | null;
  destinoId: string | null;
  destinoNombre: string | null;
  plantacionId: string | null;
  plantacionCodigo: string | null;
  asociadoACicloId: string | null;
  divididoDeCicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeSiembra: string | null;
  fechaDeCosechaEsperada: string | null;
  produccionEsperada: string | null;
  estado: EstadoDeCiclo;
  fechaDeCierre: string | null;
  saldoInicialEn: string | null;
  observaciones: string | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  parcelas: ParcelaDeCiclo[];
  /** Solo en la ficha: lo que conviene revisar de la siembra. */
  avisos?: Array<{ codigo: string; mensaje: string }>;
}

/** Una parcela de un ciclo al guardar: la cantidad en la unidad que el operador escribió. */
export interface DatosDeParcelaDeCiclo {
  parcelaId: string;
  cantidad: string;
  unidad: UnidadDeSuperficie;
  varasPorLadoDeCuerda: number | null;
  factorDeOcupacion: string | null;
}

/** Lo que se puede cambiar de un ciclo ya registrado. */
export interface DatosDeEdicionDeCiclo {
  nombre: string;
  variedadId: string | null;
  destinoId: string | null;
  asociadoACicloId: string | null;
  fechaDeSiembraPlaneada: string;
  fechaDeCosechaEsperada: string | null;
  produccionEsperada: string | null;
  observaciones: string | null;
  parcelas: DatosDeParcelaDeCiclo[];
}

/** Lo que se manda para registrar un ciclo. */
export interface DatosDeCiclo extends DatosDeEdicionDeCiclo {
  codigo: string;
  localidadId: string;
  clase: ClaseDeCiclo;
  cultivoId: string;
  plantacionId: string | null;
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDeCiclos {
  localidadId?: string | null;
  cultivoId?: string | null;
  estado?: EstadoDeCiclo | null;
}

const RUTA = '/cultivos/ciclos';

/** Los filtros como consulta de la URL. */
function consultaDe(filtros: FiltrosDeCiclos): Record<string, string> {
  const consulta: Record<string, string> = {};
  if (filtros.localidadId) consulta.localidadId = filtros.localidadId;
  if (filtros.cultivoId) consulta.cultivoId = filtros.cultivoId;
  if (filtros.estado) consulta.estado = filtros.estado;
  return consulta;
}

export class ApiCiclos {
  constructor(private readonly http: ClienteHttp) {}

  /** Exportar e importar en Excel (una fila por parcela). */
  get intercambio() {
    return intercambioDe(this.http, RUTA);
  }

  listar(filtros: FiltrosDeCiclos = {}) {
    return this.http.obtener<Ciclo[]>(RUTA, consultaDe(filtros));
  }

  obtener(id: string) {
    return this.http.obtener<Ciclo>(`${RUTA}/${id}`);
  }

  crear(datos: DatosDeCiclo) {
    return this.http.crear<Ciclo>(RUTA, datos);
  }

  actualizar(id: string, datos: DatosDeEdicionDeCiclo) {
    return this.http.reemplazar<Ciclo>(`${RUTA}/${id}`, datos);
  }

  /** Registra la fecha real de siembra y pasa el ciclo a «en curso». */
  sembrar(id: string, fecha: string) {
    return this.http.crear<Ciclo>(`${RUTA}/${id}/siembra`, { fecha });
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Ciclo>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiCiclos = new ApiCiclos(clienteHttp);
