import type { EstadoDelAlta } from '../../../compartido/aplicacion/alta-de-la-cuenta.js';

/** Lo que Identidad pregunta sobre el alta y los propietarios, dentro de la unidad de trabajo en curso. */
export interface PropietariosDeLaCuenta extends EstadoDelAlta {
  esPropietario(usuarioId: string, cuentaId: string): Promise<boolean>;
  tieneAccesoTotal(usuarioId: string, cuentaId: string): Promise<boolean>;
  debeEstrenarAlguna(usuarioId: string): Promise<boolean>;
  /** @returns las cuentas cuya alta terminó. */
  terminarLasDelPropietario(usuarioId: string): Promise<string[]>;
}
