import type { AccionAutorizable } from '../../dominio/acciones-autorizables.js';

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

/** Alguien que perdió, hace poco, la posibilidad de autorizar una acción (VU-P8). */
export interface PerdidaDeAcceso {
  /** `null` cuando se quitó el permiso a un rol entero y no se sabe a quién. */
  usuarioId: string | null;
  /**
   * `true` si solo cuenta cuando esa persona sigue activa y con el permiso (se le quitó una caja y todavía pudo
   * autorizar); `false` si ya perdió el permiso o la empresa y cuenta siempre.
   */
  soloSiSigueConPermiso: boolean;
  /** Cuándo se lo quitaron: de ahí corre el bloqueo. */
  quitadaEn: Date;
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
   * Quiénes perdieron el acceso en los últimos días, según la auditoría: una caja, la empresa, un rol, el permiso
   * o su usuario inactivado. Ante la duda (un rol sin saber a quién) cuenta: es la opción segura.
   */
  perdidasDeAccesoEnLosUltimosDias(consulta: { dias: number; permiso: string }): Promise<PerdidaDeAcceso[]>;
}
