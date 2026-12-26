import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';
import type { MotivoDeVencido } from '../composables/lotes-vencidos';
import type { EntregaPedida, LineaPedida } from './ventas.api';

/** Lo que se quiere sacar con un lote vencido; de aquí el servidor calcula la huella y el monto. */
export type SalidaConVencidos =
  | { tipo: 'venta'; cajaId: string; claveDeIdempotencia: string; clienteId: string | null; lineas: LineaPedida[] }
  | ({ tipo: 'entrega'; ventaId: string } & Pick<EntregaPedida, 'lotes' | 'lotesPorRegistrar'>)
  | { tipo: 'descarga'; lineaId: string; lotes: { loteId: string; cantidad: string }[] };

export interface MotivoElegido {
  motivoDeLoteVencido: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto: string | null;
}

export type OperacionConVencidos = SalidaConVencidos & MotivoElegido;

/** Lo que ve quien autoriza antes de escribir su contraseña. */
export interface VistaDeLotesVencidos {
  lotes: { producto: string; codigo: string; fechaDeVencimiento: string; cantidad: string; unidad: string }[];
  monto: string;
  cliente: string;
  solicitante: string;
  motivo: string | null;
  hayQuienAutorice: boolean;
}

const RUTA = '/cuentas-por-cobrar/lotes-vencidos';

export class ApiLotesVencidos {
  constructor(private readonly http: ClienteHttp) {}

  ver(operacion: OperacionConVencidos) {
    return this.http.crear<VistaDeLotesVencidos>(`${RUTA}/${operacion.tipo}`, operacion);
  }
}

export const apiLotesVencidos = new ApiLotesVencidos(clienteHttp);
