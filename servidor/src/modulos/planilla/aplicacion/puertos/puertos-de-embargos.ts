import type { EstadoDeAutorizacion, TipoDeAutorizacion } from '../../dominio/embargos/datos-de-autorizacion.js';
import type { DevolucionAutorizada } from '../../dominio/embargos/devolucion.js';
import type { DatosDeResolucion } from '../../dominio/embargos/resolucion.js';

/** Lo que se mide para devolver lo retenido de un embargo. La base repite estas medidas al escribir. */
export interface ConsultasDeDevoluciones {
  /** El candado de las retenciones (§43.4): la persona, la orden y sus recibos, en ese orden. */
  bloquear(descuentoId: string): Promise<void>;
  /** Las devoluciones autorizadas de la orden, con lo que les queda por reintegrar. */
  autorizadas(descuentoId: string): Promise<DevolucionAutorizada[]>;
  autorizada(autorizacionId: string): Promise<DevolucionAutorizada | null>;
  /** Lo que hoy se puede devolver, en centavos, sin contar el reintegro `sinReintegroId`. */
  devolvible(descuentoId: string, sinReintegroId?: string | null): Promise<number>;
}

/** La ubicación de la orden, que sus resoluciones y autorizaciones copian. */
export interface UbicacionDeOrden {
  empresaId: string;
  descuentoId: string;
  localidadId: string;
  grupoDePagoId: string;
}

export interface ResolucionRegistrada extends DatosDeResolucion {
  id: string;
  descuentoId: string;
  anulada: boolean;
  /** Las órdenes que nombra, además de la de su ficha. */
  otrasOrdenes: { descuentoId: string; favorecida: boolean }[];
}

export interface RepositorioDeResoluciones {
  agregar(resolucion: ResolucionRegistrada, ubicaciones: readonly UbicacionDeOrden[]): Promise<void>;
  /** Con la fila bloqueada hasta el final de la transacción. */
  bloquear(resolucionId: string): Promise<ResolucionRegistrada | null>;
  anular(resolucionId: string, motivo: string): Promise<void>;
}

export interface AutorizacionDeEmbargo {
  id: string;
  descuentoId: string;
  tipo: TipoDeAutorizacion;
  resolucionId: string | null;
  monto: string | null;
  motivo: string;
  estado: EstadoDeAutorizacion;
  solicitadaPor: string;
  solicitadaEn: string;
  resueltaPor: string | null;
  resueltaEn: string | null;
  motivoDeResolucion: string | null;
}

export interface NuevaDevolucion extends UbicacionDeOrden {
  id: string;
  resolucionId: string;
  monto: string;
  motivo: string;
}

export interface RepositorioDeAutorizaciones {
  solicitarDevolucion(solicitud: NuevaDevolucion): Promise<void>;
  obtener(autorizacionId: string): Promise<AutorizacionDeEmbargo | null>;
  listar(estado: EstadoDeAutorizacion | null): Promise<AutorizacionDeEmbargo[]>;
  /** Autorizada, rechazada o retirada: quién y cuándo los pone la base. */
  resolver(autorizacionId: string, datos: { estado: EstadoDeAutorizacion; motivo: string | null }): Promise<void>;
  /** ¿Hay una devolución de esta orden esperando respuesta? */
  hayDevolucionPendiente(descuentoId: string): Promise<boolean>;
}
