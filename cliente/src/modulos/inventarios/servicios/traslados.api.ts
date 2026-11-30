import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { Documento, RenglonSolicitado } from './documentos.api';

/** Una bodega a la que se puede enviar: solo su id y su nombre. */
export interface DestinoDeTraslado {
  id: string;
  nombre: string;
}

export interface DatosDeTraslado {
  fecha: string;
  bodegaDeOrigenId: string;
  bodegaDeDestinoId: string;
  entregadoA: string | null;
  observaciones: string | null;
  renglones: RenglonSolicitado[];
}

/** Sin fecha, la recepción es de hoy. */
export interface DatosDeRecepcionDeTraslado {
  fecha: string | null;
  observaciones: string | null;
}

/** Lo que viaja en un renglón de la boleta: nunca lleva costos. */
export interface RenglonDeBoleta {
  articuloCodigo: string;
  articuloNombre: string;
  loteCodigo: string | null;
  cantidad: string;
  unidadBaseNombre: string;
  cantidadEscrita: string | null;
  unidadEscritaSimbolo: string | null;
}

export type EstadoDeBoleta = 'en_transito' | 'recibido' | 'anulado';

/** La boleta de un traslado: de dónde a dónde, qué viaja, quién entrega y quién recibe. */
export interface BoletaDeTraslado {
  /** El de la salida: con él se recibe y se anula. */
  documentoId: string;
  numero: number;
  fecha: string;
  estado: EstadoDeBoleta;
  origen: string;
  destino: string;
  entregadoPor: string | null;
  entregadoA: string | null;
  recibidoPor: string | null;
  fechaDeRecepcion: string | null;
  observaciones: string | null;
  renglones: RenglonDeBoleta[];
}

const RUTA = '/inventarios/traslados';

export class ApiTraslados {
  constructor(private readonly http: ClienteHttp) {}

  destinos() {
    return this.http.obtener<DestinoDeTraslado[]>(`${RUTA}/destinos`);
  }

  trasladar(datos: DatosDeTraslado) {
    return this.http.crear<Documento>(RUTA, datos);
  }

  recibir(documentoId: string, datos: DatosDeRecepcionDeTraslado) {
    return this.http.crear<Documento>(`${RUTA}/${documentoId}/recibir`, datos);
  }

  /** Anula el traslado entero (también su recepción, si ya se hizo); el motivo queda en la auditoría. */
  anular(documentoId: string, motivo: string) {
    return this.http.crear<Documento>(`${RUTA}/${documentoId}/anular`, { motivo });
  }

  /** La boleta se pide con la salida o con su recepción. */
  boleta(documentoId: string) {
    return this.http.obtener<BoletaDeTraslado>(`/inventarios/documentos/${documentoId}/boleta`);
  }
}

export const apiTraslados = new ApiTraslados(clienteHttp);
