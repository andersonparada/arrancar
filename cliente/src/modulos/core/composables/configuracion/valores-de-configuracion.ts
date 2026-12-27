import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import { quedoVacio } from './control-de-variable';

export const NOMBRES_DEL_ORIGEN = {
  predeterminado: 'Predeterminado',
  instalacion: 'Servidor',
  cuenta: 'Cuenta',
  empresa: 'Empresa',
} as const;

/** El servidor se configura en su archivo; desde la pantalla solo se cambian cuenta y empresa. */
export const nivelesEditables = (variable: VariableConfiguracion) =>
  variable.niveles.filter((nivel): nivel is NivelEditable => nivel === 'cuenta' || nivel === 'empresa');

/** Cada nivel de cada variable tiene su borrador: `clave:nivel`. */
export const llaveDelBorrador = (variable: VariableConfiguracion, nivel: NivelEditable) => `${variable.clave}:${nivel}`;

/** Lo que el usuario ve antes de editar: el valor guardado en cada nivel, o nada si lo hereda. */
export const borradoresDe = (variables: VariableConfiguracion[]): Record<string, unknown> =>
  Object.fromEntries(
    variables.flatMap((variable) =>
      nivelesEditables(variable).map((nivel) => [llaveDelBorrador(variable, nivel), variable.valores[nivel] ?? null]),
    ),
  );

/**
 * Los campos de texto devuelven texto: una variable numérica se guarda como número. Se decide por el control y no por
 * el tipo del predeterminado, que puede ser `null` (numérica) o número en una de opciones que admite texto.
 */
export const valorParaGuardar = (variable: VariableConfiguracion, valor: unknown) => {
  if (quedoVacio(variable, valor)) return null;
  return variable.control.tipo === 'numero' ? Number(valor) : valor;
};

/** El motivo del cambio de una variable auditada: uno por variable, en el mismo borrador. */
export const llaveDelMotivo = (variable: VariableConfiguracion) => `${variable.clave}:motivo`;

/** El motivo escrito, o `undefined` si la variable no es auditada o no se escribió. */
export const motivoParaEnviar = (variable: VariableConfiguracion, borradores: Record<string, unknown>) => {
  const motivo = String(borradores[llaveDelMotivo(variable)] ?? '').trim();
  return variable.auditada && motivo ? motivo : undefined;
};
