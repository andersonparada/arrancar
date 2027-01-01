import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { PrecioDeLoRecibido } from '../../dominio/recepcion.js';

export interface LoteNuevo {
  codigo: string;
  fechaDeVencimiento: string | null;
  fechaDeFabricacion: string | null;
}

export interface RenglonParaBodega {
  lineaDeOrigenId: string;
  articuloId: string;
  unidadId: string | null;
  cantidad: string;
  loteId: string | null;
  loteNuevo: LoteNuevo | null;
  precio: PrecioDeLoRecibido | null;
}

export interface EntradaParaBodega {
  recepcionId: string;
  bodegaId: string;
  fecha: string;
  proveedorId: string;
  numeroDeVale: string | null;
  recibidoPor: string | null;
  observaciones: string | null;
  claveDeIdempotencia: string;
  renglones: RenglonParaBodega[];
}

export interface EntradaEnBodega {
  documentoId: string;
  avisos: string[];
}

/** La mercadería que entra sin factura la lleva quien sabe de existencias. */
export interface BodegaDeRecepciones {
  registrarEntrada(operador: Operador, entrada: EntradaParaBodega): Promise<EntradaEnBodega>;
  anularEntrada(operador: Operador, pedido: { recepcionId: string; motivo: string }): Promise<void>;
}
