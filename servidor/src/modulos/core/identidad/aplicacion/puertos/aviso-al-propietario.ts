import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { Usuario } from '../../dominio/usuario.js';

/** Qué le pasó a la contraseña del propietario o dueño: la restableció otro, o él mismo la cambió y terminó el alta. */
export type AvisoDeContrasena =
  | { suceso: 'recuperacion' | 'restablecida_por_la_empresa'; usuario: Usuario; motivo: string }
  | { suceso: 'fin_del_alta'; usuario: Usuario };

export interface AvisoAlPropietario {
  /**
   * Dentro de la unidad de trabajo en curso, en la cuenta del operador.
   * @returns `false` si el propio `usuario` no tiene un correo al que avisarle.
   */
  avisar(operador: Operador, aviso: AvisoDeContrasena): Promise<boolean>;
}

export interface CorreoDeContrasena {
  /** Un solo correo a quienes de `destinatarios` tengan dirección. @returns los ids a los que salió. */
  enviar(operador: Operador, aviso: AvisoDeContrasena, destinatarios: readonly Usuario[]): Promise<Set<string>>;
}
