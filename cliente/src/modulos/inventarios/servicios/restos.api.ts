import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { FleteDeLaNota } from './notas.api';

/** Por qué no llegó una parte de una compra, cuando no hay nota de crédito que la cubra. */
export type CausaDeRestoSuelta = 'gasto' | 'saldos_iniciales' | 'sin_soporte';
export type CausaDeResto = CausaDeRestoSuelta | 'nota_de_credito';

/** Una línea de la factura que la nota de crédito puede cubrir. */
export interface LineaCompensable {
  lineaId: string;
  documento: string;
  numeroDeLinea: number;
  descripcion: string | null;
  pendiente: string;
  /** El menor entre lo pendiente de la factura y de la nota. */
  propuesta: string;
}

/** Qué se puede hacer con una línea de la bandeja; lo decide el servidor. */
export interface OpcionesDeLaLinea {
  lineaId: string;
  conEntradas: boolean;
  facturaEnSaldos: boolean;
  fletes: FleteDeLaNota[];
  compensables: LineaCompensable[];
  resto: { causas: CausaDeRestoSuelta[]; propuesta: CausaDeRestoSuelta | 'ninguna'; monto: string } | null;
}

export interface DatosDeResto {
  causa: CausaDeResto;
  monto: string;
  motivo: string;
  lineaCompensadaId?: string;
}

const RUTA = '/inventarios/por-recibir';

export class ApiRestos {
  constructor(private readonly http: ClienteHttp) {}

  opciones(lineaId: string) {
    return this.http.obtener<OpcionesDeLaLinea>(`${RUTA}/${lineaId}/opciones`);
  }

  /** Saca de lo pendiente solo ese monto; la línea sigue siendo inventario y lo recibido no cambia. */
  descartar(lineaId: string, datos: DatosDeResto) {
    return this.http.crear<{ restoId: string; lineaId: string; avisos: string[] }>(
      `${RUTA}/${lineaId}/descartar-resto`,
      datos,
    );
  }

  devolver(restoId: string) {
    return this.http.crear<{ restoId: string; lineaId: string }>(`${RUTA}/restos/${restoId}/devolver`);
  }
}

export const apiRestos = new ApiRestos(clienteHttp);
