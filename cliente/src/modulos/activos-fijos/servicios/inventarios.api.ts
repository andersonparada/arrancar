import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type EstadoDeInventario = 'en_curso' | 'cerrado' | 'anulado';
export type ResultadoDeConteo = 'pendiente' | 'encontrado' | 'no_encontrado' | 'en_otra_ubicacion';
export type EstadoFisico = 'bueno' | 'regular' | 'malo';

/** Cuántos activos hay en cada resultado del conteo. */
export interface ConteoDeInventario {
  esperados: number;
  pendientes: number;
  encontrados: number;
  noEncontrados: number;
  enOtraUbicacion: number;
  sobrantes: number;
}

/** El inventario sin sus renglones, para las listas. */
export interface InventarioResumen {
  id: string;
  numero: number;
  anioDeNumero: number;
  localidadId: string | null;
  /** `null` = toda la empresa. */
  localidadNombre: string | null;
  fechaDeInicio: string;
  estado: EstadoDeInventario;
  participantes: string;
  observaciones: string | null;
  cerradoEn: string | null;
  anuladoEn: string | null;
  motivoDeAnulacion: string | null;
  conteo: ConteoDeInventario;
}

/** Un activo de la lista del inventario con su conteo. */
export interface LineaDeInventario {
  activoId: string;
  codigo: string;
  descripcion: string;
  resultado: ResultadoDeConteo;
  localidadEncontradaId: string | null;
  localidadEncontradaNombre: string | null;
  estadoFisico: EstadoFisico | null;
  observacion: string | null;
  contadoEn: string | null;
  leidoPorQr: boolean;
  cantidadEsperada: number;
  cantidadEncontrada: number | null;
}

/** Lo que apareció sin estar en la lista. */
export interface SobranteDeInventario {
  id: string;
  descripcion: string;
  codigoLeido: string | null;
  regularizadoConActivoId: string | null;
}

/** Dar de baja el faltante; con `divide`, solo una parte del grupo (el servidor lo divide primero). */
export interface PropuestaDeBaja {
  tipo: 'baja';
  activoId: string;
  codigo: string;
  descripcion: string;
  cantidad: number;
  divide: boolean;
}

/** Trasladar lo hallado en otra localidad a esa localidad. */
export interface PropuestaDeTraslado {
  tipo: 'traslado';
  activoId: string;
  codigo: string;
  descripcion: string;
  localidadDestinoId: string;
}

export type PropuestaDeInventario = PropuestaDeBaja | PropuestaDeTraslado;

/** El inventario completo; las propuestas solo vienen si está cerrado. */
export interface Inventario extends InventarioResumen {
  lineas: LineaDeInventario[];
  sobrantes: SobranteDeInventario[];
  propuestas: PropuestaDeInventario[];
}

/** Lo que se manda al abrir un inventario. */
export interface DatosDeInventario {
  localidadId: string | null;
  fechaDeInicio?: string | null;
  participantes: string;
  observaciones: string | null;
}

/** Lo que se manda al contar un activo: su id (del QR) o su código, y lo hallado. */
export interface DatosDeConteoDeActivo {
  activoId?: string;
  codigo?: string;
  resultado?: Exclude<ResultadoDeConteo, 'pendiente'>;
  cantidadEncontrada?: number | null;
  localidadEncontradaId?: string | null;
  estadoFisico?: EstadoFisico | null;
  observacion?: string | null;
  leidoPorQr?: boolean;
}

/** Lo que pasó al contar: la línea contada, o un sobrante nuevo con el aviso de por qué. */
export type ResultadoDelConteo =
  | { tipo: 'linea'; linea: LineaDeInventario; conteo: ConteoDeInventario }
  | { tipo: 'sobrante'; sobrante: SobranteDeInventario; aviso: string; conteo: ConteoDeInventario };

export class ApiInventarios {
  constructor(private readonly http: ClienteHttp) {}

  listar(estado: EstadoDeInventario | null) {
    return this.http.obtener<InventarioResumen[]>('/activos-fijos/inventarios', estado ? { estado } : undefined);
  }

  obtener(id: string) {
    return this.http.obtener<Inventario>(`/activos-fijos/inventarios/${id}`);
  }

  abrir(datos: DatosDeInventario) {
    return this.http.crear<Inventario>('/activos-fijos/inventarios', datos);
  }

  contar(id: string, datos: DatosDeConteoDeActivo) {
    return this.http.crear<ResultadoDelConteo>(`/activos-fijos/inventarios/${id}/contar`, datos);
  }

  cerrar(id: string, confirmarPendientes: boolean) {
    return this.http.crear<Inventario>(`/activos-fijos/inventarios/${id}/cerrar`, { confirmarPendientes });
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Inventario>(`/activos-fijos/inventarios/${id}/anular`, { motivo });
  }
}

export const apiInventarios = new ApiInventarios(clienteHttp);
