import type { EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';

/** Lo que Identidad pregunta sobre el alta y los propietarios, dentro de la unidad de trabajo en curso. */
export interface PropietariosDeLaCuenta extends EstadoDelAlta {
  /**
   * Tiene hoy acceso total en la cuenta y además es el propietario del alta, o la empresa le dio ese acceso o una
   * contraseña después del alta.
   */
  soportePuedeRecuperar(usuarioId: string, cuentaId: string): Promise<boolean>;
  /** Los de la cuenta que cumplen `soportePuedeRecuperar`, en una sola consulta. */
  recuperablesPorSoporte(cuentaId: string): Promise<string[]>;
  tieneAccesoTotal(usuarioId: string, cuentaId: string): Promise<boolean>;
  debeEstrenarAlguna(usuarioId: string): Promise<boolean>;
  /** Toma las cuentas en exclusiva hasta el final de la transacción, antes de leer al usuario. */
  bloquearParaElCambioPropio(cuentaIds: readonly string[]): Promise<void>;
  /** @returns las cuentas, de las indicadas, cuya alta terminó. */
  terminarLasDelPropietario(usuarioId: string, cuentaIds: readonly string[]): Promise<string[]>;
  /** La empresa, con acceso total y el alta terminada, le puso contraseña: desde ahí soporte lo puede recuperar. */
  anotarContrasenaDeLaEmpresa(usuarioId: string): Promise<void>;
}
