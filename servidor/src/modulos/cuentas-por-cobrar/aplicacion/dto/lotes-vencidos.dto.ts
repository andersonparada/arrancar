import type { LineaPedida } from '../../dominio/calculo-de-lineas.js';
import type { MotivoDeVencido, TomaDeLote } from '../../dominio/lotes-vencidos.js';

/** Lo que se quiere sacar, tal como lo manda la pantalla: la huella y el monto los calcula siempre el servidor. */
export type SalidaConVencidos =
  | {
      tipo: 'venta';
      cajaId: string;
      claveDeIdempotencia: string;
      clienteId: string | null;
      fecha: string | null;
      lineas: LineaPedida[];
    }
  | { tipo: 'entrega'; ventaId: string; lotes: { lineaId: string; loteId: string }[] }
  | { tipo: 'descarga'; lineaId: string; lotes: TomaDeLote[] };

export type OperacionConVencidos = SalidaConVencidos & {
  motivoDeLoteVencido: MotivoDeVencido | null;
  motivoDeLoteVencidoTexto: string | null;
};

/** Lo que ve quien autoriza antes de escribir su contraseña. */
export interface VistaDeLotesVencidosDto {
  lotes: { producto: string; codigo: string; fechaDeVencimiento: string; cantidad: string; unidad: string }[];
  monto: string;
  cliente: string;
  /** Quien tiene la sesión abierta y pide la autorización, con su usuario; no es necesariamente quien vendió. */
  solicitante: string;
  /** El motivo como quedará escrito; nulo si todavía no se eligió. */
  motivo: string | null;
  /** Falso: nadie más en la empresa tiene el permiso para autorizarlo. */
  hayQuienAutorice: boolean;
}
