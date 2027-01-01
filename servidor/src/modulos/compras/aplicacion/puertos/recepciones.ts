import type { PorRecibirDto, RecepcionDto } from '../dto/recepcion.dto.js';
import type { OrdenDto } from '../dto/orden.dto.js';

export interface NuevaRecepcion {
  id: string;
  ordenId: string;
  fecha: string;
  recibio: string | null;
  numeroDeVale: string | null;
  observaciones: string | null;
  documentoDeInventarioId: string | null;
  claveDeIdempotencia: string;
  hashDelContenido: string;
  lineas: { lineaDeOrdenId: string; cantidad: string; cantidadRechazada: string }[];
}

export interface Anulacion {
  usuarioId: string;
  en: Date;
  motivo: string;
}

export interface RepositorioDeRecepciones {
  /** La que ya se guardó con esa clave, o `null`. */
  porClave(clave: string): Promise<{ id: string; hashDelContenido: string } | null>;
  agregar(recepcion: NuevaRecepcion): Promise<void>;
  anular(id: string, anulacion: Anulacion): Promise<void>;
}

export interface ConsultasDeRecepciones {
  obtener(id: string): Promise<RecepcionDto | null>;
  deLaOrden(ordenId: string): Promise<RecepcionDto[]>;
  /** Las bodegas que el usuario ve y los lotes de cada producto de la orden. */
  paraRecibir(orden: OrdenDto): Promise<PorRecibirDto>;
}
