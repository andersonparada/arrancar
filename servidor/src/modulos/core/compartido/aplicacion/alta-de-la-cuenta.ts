import { SoporteSoloRecuperaAlPropietario } from './errores.js';
import type { Operador } from './operador.js';

/**
 * El alta de una cuenta termina cuando su propietario cambia la contraseña que le puso soporte (SOP-1c). Se guarda
 * aparte de las contraseñas: recuperar al propietario no la reabre.
 */
export interface EstadoDelAlta {
  estaTerminada(cuentaId: string): Promise<boolean>;
}

/**
 * Para lo que soporte solo hace durante el alta: crear y editar usuarios y roles, y dar permisos.
 * @throws SoporteSoloRecuperaAlPropietario si el operador es soporte y el alta ya terminó.
 */
export async function exigirAltaAbiertaParaSoporte(alta: EstadoDelAlta, operador: Operador): Promise<void> {
  if (!operador.esSuperacceso) return;
  if (await alta.estaTerminada(operador.cuentaId)) throw new SoporteSoloRecuperaAlPropietario();
}
