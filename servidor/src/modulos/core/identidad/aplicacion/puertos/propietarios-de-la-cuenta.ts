import type { EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';

/** Lo que Identidad pregunta sobre el alta y los propietarios, dentro de la unidad de trabajo en curso. */
export interface PropietariosDeLaCuenta extends EstadoDelAlta {
  esPropietario(usuarioId: string, cuentaId: string): Promise<boolean>;
  /** @returns si terminó el alta de alguna cuenta de la que es propietario. */
  terminarLasDelPropietario(usuarioId: string): Promise<boolean>;
}
