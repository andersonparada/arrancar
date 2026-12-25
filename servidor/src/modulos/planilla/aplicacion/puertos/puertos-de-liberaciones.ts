import type { EntregaOrdenada } from '../../dominio/embargos/datos-de-orden.js';

/** A quién se entrega hoy lo retenido por una orden y quién lo puso: lo que revisa quien libera. */
export interface ReceptorDeLaOrden {
  entregaOrdenada: EntregaOrdenada | null;
  receptorOrdenado: string | null;
  cuentaDeEntrega: string | null;
  beneficiarioId: string | null;
  fijadoPor: string | null;
  fijadoPorNombre: string | null;
}

export interface ConsultasDeLiberaciones {
  receptorDe(descuentoId: string): Promise<ReceptorDeLaOrden>;
  /** Quién registró cada orden, por su id. */
  registradores(descuentoIds: readonly string[]): Promise<Map<string, string | null>>;
  /** ¿Hay una solicitud de liberar esa línea esperando respuesta? */
  hayPendiente(lineaDeReciboId: string): Promise<boolean>;
  /** Lo pagado con pagos vigentes usando esa liberación (centavos). */
  pagado(autorizacionId: string): Promise<number>;
  /** ¿La liberación autorizada todavía sirve? (`planilla.liberacion_sirve`). */
  sirve(autorizacionId: string): Promise<boolean>;
}
