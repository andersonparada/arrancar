import type { Baja } from '../../servicios/bajas.api';

/**
 * Qué papel conviene agregar a una baja según el soporte que el servidor calculó. No decide nada: solo traduce el
 * `soporte` y el tipo a una frase para quien está viendo la ficha.
 */
export function ayudaDeSoporte(baja: Pick<Baja, 'tipo' | 'causa' | 'soporte'>): string | undefined {
  if (baja.soporte === 'no_aplica') return undefined;
  if (baja.soporte === 'suficiente') return 'Esta baja ya tiene el papel que se necesita.';
  const aviso =
    baja.soporte === 'debil' ? 'El papel que hay es débil. ' : 'Todavía no tiene el papel que la respalda. ';
  return `${aviso}${PAPEL_QUE_CONVIENE[baja.tipo] ?? ''}`.trim();
}

const PAPEL_QUE_CONVIENE: Partial<Record<Baja['tipo'], string>> = {
  muerte:
    'Agregue el acta notarial o el informe del veterinario (en un sacrificio sanitario, la orden o el acta del MAGA).',
  robo: 'Agregue la certificación de la denuncia ante la policía.',
  extravio: 'Agregue el acta notarial de lo ocurrido.',
};
