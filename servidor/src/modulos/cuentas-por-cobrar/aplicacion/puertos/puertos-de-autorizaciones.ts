import type { AccionAutorizable } from '../../dominio/acciones-autorizables.js';
import type { PerdidaDeAcceso } from '../../dominio/perdidas-de-autorizacion.js';

export type { PerdidaDeAcceso };

/** Lo que se guarda al conceder una autorización. */
export interface NuevaAutorizacionDeCaja {
  empresaId: string;
  cajaId: string;
  accion: AccionAutorizable;
  /** sha-256 que liga la autorización a la operación. */
  hashDeOperacion: string;
  monto: string | null;
  solicitadaPor: string;
  autorizadaPor: string;
  autoaprobada: boolean;
}

export interface AutorizacionEmitida {
  id: string;
  expiraEn: Date;
}

/** A qué operación se gasta una autorización: todo debe coincidir con lo que se autorizó. */
export interface ConsumoDeAutorizacion {
  autorizacionId: string;
  accion: AccionAutorizable;
  cajaId: string;
  solicitadaPor: string;
  hashDeOperacion: string;
  monto: string | null;
}

/** Quién autorizó lo que se gastó. */
export interface AutorizacionConsumida {
  autorizadaPor: string;
  autoaprobada: boolean;
}

/** Guarda y gasta las autorizaciones de una segunda persona (`autorizaciones_de_caja`, §4.8). */
export interface AutorizacionesDeCaja {
  /** Vence a los 2 minutos, medidos por la base de datos. */
  emitir(nueva: NuevaAutorizacionDeCaja): Promise<AutorizacionEmitida>;
  /**
   * Gasta la autorización (un solo uso) con un `update` condicionado a la operación, y que no haya vencido.
   * @returns `null` si no existe, no coincide, ya se usó o venció.
   */
  consumir(consumo: ConsumoDeAutorizacion): Promise<AutorizacionConsumida | null>;
}

export interface ConsultaDeAccesosPerdidos {
  dias: number;
  permiso: string;
  /** El permiso de ver todas las cajas, en las cajas con turno; `null` en la directa, donde las cajas no cuentan. */
  verTodas: string | null;
}

/** Lecturas de quién puede autorizar (con la seguridad de la empresa del operador). */
export interface ConsultasDeAutorizantes {
  /** Los usuarios activos (no de soporte) que trabajan en la empresa. */
  usuariosActivosDeLaEmpresa(): Promise<string[]>;
  /** Nombres y apellidos de esas personas, nunca su usuario de inicio de sesión. */
  nombresDe(usuarioIds: readonly string[]): Promise<{ id: string; nombre: string }[]>;
  /** Si el último cambio de su contraseña lo hizo otra persona (§24.10-Z.2). */
  usaContrasenaPuestaPorOtro(usuarioId: string): Promise<boolean>;
  /**
   * Quiénes dejaron de poder autorizar en la empresa en los últimos días, reconstruido desde la auditoría. Si no permite
   * saberlo, la pérdida llega sin comprobar.
   */
  perdidasDeAccesoEnLosUltimosDias(consulta: ConsultaDeAccesosPerdidos): Promise<PerdidaDeAcceso[]>;
}
