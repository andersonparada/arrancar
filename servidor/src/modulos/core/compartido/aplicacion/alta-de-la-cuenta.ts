import { AccesoDelPropietarioProtegido, DebeCambiarLaContrasena, SoporteSoloRecuperaAlPropietario } from './errores.js';
import type { Operador } from './operador.js';

/**
 * El alta de una cuenta termina cuando su propietario cambia la contraseña que le puso soporte (SOP-1c). Se guarda
 * aparte de las contraseñas: recuperar al propietario no la reabre.
 */
export interface EstadoDelAlta {
  /** Además bloquea la cuenta (compartido) hasta el final de la transacción: el fin del alta espera. */
  estaTerminada(cuentaId: string): Promise<boolean>;
  /** Se lee dentro de la transacción: la sesión con la que llegó la petición puede ser anterior al fin del alta. */
  tieneContrasenaPendiente(usuarioId: string): Promise<boolean>;
}

export interface AccesoDelPropietarioDelAlta {
  propietarioDelAltaConAccesoTotal(cuentaId: string): Promise<boolean>;
}

/**
 * Abre toda escritura de usuarios, roles y permisos, sea quien sea el operador: espera a un fin del alta en curso y,
 * ya con la cuenta tomada, vuelve a comprobar a quien la pide (SOP-1c).
 * @returns si el alta de la cuenta ya terminó.
 * @throws DebeCambiarLaContrasena si mientras tanto su contraseña dejó de servir.
 */
export async function exigirOperadorVigente(alta: EstadoDelAlta, operador: Operador): Promise<boolean> {
  const terminada = await alta.estaTerminada(operador.cuentaId);
  if (await alta.tieneContrasenaPendiente(operador.usuarioId)) throw new DebeCambiarLaContrasena();
  return terminada;
}

/**
 * `exigirOperadorVigente` para lo que soporte solo hace durante el alta: crear y editar usuarios y roles, y dar
 * permisos.
 * @throws SoporteSoloRecuperaAlPropietario si el operador es soporte y el alta ya terminó.
 */
export async function exigirQuePuedaAdministrar(alta: EstadoDelAlta, operador: Operador): Promise<void> {
  const terminada = await exigirOperadorVigente(alta, operador);
  if (terminada && operador.esSuperacceso) throw new SoporteSoloRecuperaAlPropietario();
}

/**
 * Durante el alta, soporte reparte roles pero no le quita el acceso total al propietario: comprueba después del cambio
 * y lo deshace con la transacción.
 * @throws AccesoDelPropietarioProtegido
 */
export async function conservandoElAccesoDelPropietario(
  alta: AccesoDelPropietarioDelAlta,
  operador: Operador,
  cambio: () => Promise<void>,
): Promise<void> {
  const loTenia = operador.esSuperacceso && (await alta.propietarioDelAltaConAccesoTotal(operador.cuentaId));
  await cambio();
  if (loTenia && !(await alta.propietarioDelAltaConAccesoTotal(operador.cuentaId))) {
    throw new AccesoDelPropietarioProtegido();
  }
}
