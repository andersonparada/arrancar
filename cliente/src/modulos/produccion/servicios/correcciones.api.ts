import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

const RUTA = '/produccion/correcciones';

export type EstadoDeCorreccion = 'pedida' | 'aprobada' | 'rechazada' | 'anulada';

/** Lo que hay que marcar para aprobar; lo pide el aviso que lo necesita. */
export type Confirmacion = 'errorDePeso' | 'noEsLaMismaDiferencia' | 'vioElConteoAnulado';

export interface AvisoDeCorreccion {
  codigo: string;
  texto: string;
  confirma?: Confirmacion;
}

export interface RenglonDeCorreccion {
  articuloId: string;
  nombre: string;
  unidadNombre: string;
  cantidadOriginal: string;
  cantidadAnterior: string;
  cantidadCorrecta: string;
  /** Solo con permiso de ver costos. */
  costoAnterior?: string | null;
  costoNuevo?: string | null;
}

export interface Correccion {
  id: string;
  ordenId: string;
  ordenNumero: number;
  recetaNombre: string;
  numero: number;
  estado: EstadoDeCorreccion;
  motivo: string;
  comprobacion: string | null;
  tieneBoleta: boolean;
  pedidaPor: string;
  pedidaPorNombre: string | null;
  pedidaEn: string;
  loteAnotadoPor: string;
  loteAnotadoPorNombre: string | null;
  resueltaPorNombre: string | null;
  resueltaEn: string | null;
  fechaDelLote: string;
  correccionesAnteriores: number;
  diasDesdeElLote?: number;
  fechaDeAplicacion: string | null;
  motivoDeResolucion: string | null;
  aprobadaPorElDueno: boolean;
  autoaprobada: boolean;
  avisos: AvisoDeCorreccion[];
  renglones: RenglonDeCorreccion[];
  huella?: string;
  boletaObligatoria?: boolean;
  aprobacion?: { propia: boolean; puede: boolean };
  impedimento?: string;
}

/** Lo que conviene saber antes de llenar el formulario. */
export interface PosibilidadDeCorregir {
  /** Por qué hoy no se puede corregir el lote. */
  impedimento: string | null;
  nota: string | null;
}

export interface DatosDeCorreccion {
  claveDeCaptura: string;
  motivo: string;
  comprobacion: string;
  productos: { articuloId: string; cantidadCorrecta: string }[];
}

export interface DatosDeAprobacion {
  huella: string;
  motivo: string | null;
  confirmaciones: Partial<Record<Confirmacion, boolean>>;
}

/** Dónde se abre la foto de la boleta; el servidor la sirve con la sesión de la cookie. */
export const direccionDeLaBoleta = (id: string): string => `/api${RUTA}/${id}/boleta`;

export class ApiCorrecciones {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: { estado?: EstadoDeCorreccion; ordenId?: string } = {}) {
    return this.http.obtener<Correccion[]>(RUTA, filtros);
  }

  obtener(id: string) {
    return this.http.obtener<Correccion>(`${RUTA}/${id}`);
  }

  posibilidad(ordenId: string) {
    return this.http.obtener<PosibilidadDeCorregir>(`/produccion/ordenes/${ordenId}/correcciones/posibilidad`);
  }

  pedir(ordenId: string, datos: DatosDeCorreccion) {
    return this.http.crear<Correccion>(`/produccion/ordenes/${ordenId}/correcciones`, datos);
  }

  aprobar(id: string, datos: DatosDeAprobacion) {
    return this.http.crear<Correccion>(`${RUTA}/${id}/aprobar`, datos);
  }

  rechazar(id: string, motivo: string) {
    return this.http.crear<Correccion>(`${RUTA}/${id}/rechazar`, { motivo });
  }

  retirar(id: string, motivo: string) {
    return this.http.crear<Correccion>(`${RUTA}/${id}/retirar`, { motivo });
  }

  subirBoleta(id: string, archivo: File) {
    return this.http.subir<Correccion>(`${RUTA}/${id}/boleta`, archivo);
  }
}

export const apiCorrecciones = new ApiCorrecciones(clienteHttp);
