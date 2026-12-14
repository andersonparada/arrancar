import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { TrabajadorInvalido } from '../../../dominio/errores-de-trabajador.js';
import { RECURSO_DE_TRABAJADORES } from './dependencias-de-trabajadores.js';

const LARGO_MINIMO = 10;
const LARGO_MAXIMO = 300;

/** La antigüedad que pidió quien da el alta frente a la que propone el sistema (§23.7.4). */
export interface AntiguedadElegida {
  solicitada: string | null;
  propuesta: string;
  motivo: string | null | undefined;
}

/**
 * La antigüedad de la relación nueva: la propuesta, o la pedida si trae motivo (de 10 a 300 letras). Cambiar la
 * propuesta sin motivo sería cortar o alargar en silencio la escala del art. 67, las vacaciones y la indemnización.
 * @throws TrabajadorInvalido si la antigüedad pedida difiere de la propuesta y falta el motivo.
 */
export function revisarAntiguedadElegida(elegida: AntiguedadElegida): {
  antiguedadDesde: string;
  motivo: string | null;
} {
  const { solicitada, propuesta } = elegida;
  if (solicitada === null || solicitada === propuesta) return { antiguedadDesde: propuesta, motivo: null };
  const motivo = (elegida.motivo ?? '').trim();
  if (motivo.length < LARGO_MINIMO || motivo.length > LARGO_MAXIMO) {
    throw new TrabajadorInvalido(
      `La antigüedad difiere de la propuesta (${propuesta}): diga el motivo (de ${LARGO_MINIMO} a ${LARGO_MAXIMO} letras).`,
    );
  }
  return { antiguedadDesde: solicitada, motivo };
}

/** Deja en la auditoría permanente que la antigüedad se apartó de la propuesta, con el motivo. */
export async function auditarAntiguedadElegida(
  auditoria: Auditoria,
  datos: { trabajadorId: string; propuesta: string; elegida: { antiguedadDesde: string; motivo: string | null } },
): Promise<void> {
  const { trabajadorId, propuesta, elegida } = datos;
  if (elegida.motivo === null) return;
  await auditoria.registrar({
    recurso: RECURSO_DE_TRABAJADORES,
    registroId: trabajadorId,
    accion: 'corregir',
    anterior: { antiguedadDesde: propuesta, antiguedadElegida: elegida.antiguedadDesde },
    motivo: elegida.motivo,
  });
}
