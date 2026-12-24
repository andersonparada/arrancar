import type { Operador } from '../../../compartido/aplicacion/operador.js';
import type { Usuario } from '../../dominio/usuario.js';

/** Qué le pasó a la contraseña del propietario o dueño: la restableció otro, o él mismo la cambió y terminó el alta. */
export type AvisoDeContrasena =
  | { suceso: 'recuperacion' | 'restablecida_por_la_empresa'; usuario: Usuario; motivo: string }
  | { suceso: 'fin_del_alta'; usuario: Usuario };

export interface AvisoAlPropietario {
  /** Dentro de la unidad de trabajo en curso. @returns `false` si no tiene un correo al que avisarle. */
  avisar(operador: Operador, aviso: AvisoDeContrasena): Promise<boolean>;
}
