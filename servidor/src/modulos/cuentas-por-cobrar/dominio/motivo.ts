import { MotivoObligatorio } from './errores-de-turnos.js';

const LARGO_MAXIMO_DEL_MOTIVO = 300;

/**
 * El motivo de una anulación o reapertura, sin espacios en las puntas.
 * @throws MotivoObligatorio si está vacío o pasa de 300 caracteres.
 */
export function exigirMotivo(texto: string): string {
  const motivo = texto.trim();
  if (motivo === '' || motivo.length > LARGO_MAXIMO_DEL_MOTIVO) throw new MotivoObligatorio();
  return motivo;
}
