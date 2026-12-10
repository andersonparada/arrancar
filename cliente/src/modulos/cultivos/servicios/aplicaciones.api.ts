import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

/** Una recomendación del servidor que no impide guardar la aplicación. */
export interface AvisoDeAplicacion {
  codigo: 'carencia' | 'dosis_mayor_que_la_recomendada';
  mensaje: string;
}

/** Un insumo aplicado; el costo es nulo para quien no tiene `costos.ver`. */
export interface RenglonDeAplicacion {
  id: string;
  articuloId: string;
  articuloCodigo: string;
  articuloNombre: string;
  loteId: string | null;
  cantidad: string;
  costo: string | null;
  dosisPorHectarea: string | null;
  diasDeCarencia: number | null;
}

/** Una aplicación tal como la manda el servidor; el dinero es nulo para quien no tiene `costos.ver`. */
export interface Aplicacion {
  id: string;
  anio: number;
  numero: number;
  cicloId: string;
  cicloCodigo: string;
  localidadId: string;
  laborId: string | null;
  parcelaId: string | null;
  parcelaCodigo: string | null;
  fecha: string;
  bodegaId: string;
  bodegaNombre: string;
  rubroNombre: string;
  costoTotal: string | null;
  aplicador: string | null;
  responsableTecnico: string | null;
  areaTratadaM2: string | null;
  carenciaHasta: string | null;
  observaciones: string | null;
  estado: 'vigente' | 'anulada';
  motivoDeAnulacion: string | null;
  renglones: RenglonDeAplicacion[];
  avisos: AvisoDeAplicacion[];
}

/** Un insumo al registrar: la cantidad va en la unidad base del artículo. */
export interface DatosDeInsumo {
  articuloId: string;
  loteId: string | null;
  cantidad: string;
  unidadId: null;
}

/** Lo que se manda para registrar una aplicación. */
export interface DatosDeAplicacion {
  cicloId: string;
  laborId: string | null;
  parcelaId: string | null;
  fecha: string;
  bodegaId: string;
  rubroId: string | null;
  aplicador: string | null;
  responsableTecnico: string | null;
  areaTratadaM2: string | null;
  observaciones: string | null;
  renglones: DatosDeInsumo[];
}

/** Los filtros de la lista; solo viaja lo que tiene valor. */
export interface FiltrosDeAplicaciones {
  cicloId?: string | null;
  localidadId?: string | null;
  desde?: string | null;
  hasta?: string | null;
}

const RUTA = '/cultivos/aplicaciones';

/** Los filtros como consulta de la URL; las anuladas se piden para que el historial quede completo. */
function consultaDe(filtros: FiltrosDeAplicaciones): Record<string, string> {
  const consulta: Record<string, string> = { incluirAnuladas: 'true' };
  for (const [clave, valor] of Object.entries(filtros)) if (valor) consulta[clave] = valor;
  return consulta;
}

export class ApiAplicaciones {
  constructor(private readonly http: ClienteHttp) {}

  listar(filtros: FiltrosDeAplicaciones = {}) {
    return this.http.obtener<Aplicacion[]>(RUTA, consultaDe(filtros));
  }

  registrar(datos: DatosDeAplicacion) {
    return this.http.crear<Aplicacion>(RUTA, datos);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<Aplicacion>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiAplicaciones = new ApiAplicaciones(clienteHttp);
