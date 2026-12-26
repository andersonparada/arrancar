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

export interface LadoDelTraslado {
  clase: 'embargo_alimentos' | 'embargo_comun';
  beneficiarioTerceroId: string;
  /** La referencia reservada `EMB-…`. */
  referencia: string | null;
}

export interface TrasladoParaContabilidad {
  montoCentavos: number;
  origen: LadoDelTraslado;
  destino: LadoDelTraslado;
}

export interface PedidoDeDestino {
  destinoId: string;
  reciboId: string;
  /** El fin del período del recibo: dice de qué mes es. */
  reciboHasta: string;
}

/** Lo que topa lo que se le puede pasar a una orden (centavos). */
export interface DestinoDeReasignacion {
  topeCentavos: number | null;
  yaCentavos: number;
}

export interface ConsultasDeLiberaciones {
  /** Lo que Contabilidad necesita de un traslado, sin trabajador ni expediente. */
  datosDelTraslado(autorizacionId: string): Promise<TrasladoParaContabilidad>;
  destinoDeReasignacion(pedido: PedidoDeDestino): Promise<DestinoDeReasignacion>;
  receptorDe(descuentoId: string): Promise<ReceptorDeLaOrden>;
  /** Quién registró cada orden, por su id. */
  registradores(descuentoIds: readonly string[]): Promise<Map<string, string | null>>;
  /** ¿Hay una solicitud de liberar o de pasar a otra orden lo de esa línea esperando respuesta? */
  hayPendiente(lineaDeReciboId: string): Promise<boolean>;
  /** Lo pagado con pagos vigentes usando esa liberación (centavos). */
  pagado(autorizacionId: string): Promise<number>;
  /** ¿La liberación o reasignación autorizada todavía sirve? */
  sirve(autorizacionId: string): Promise<boolean>;
}
