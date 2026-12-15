import type { CausaDeBaja, ClaseDeDocumento, TipoDeBaja } from './tipos-de-salida.js';

/**
 * Cuánto respaldo tiene una baja (`diseno-ganaderia.md` §3.9): `suficiente` es el papel que pide la ley, `debil` el que
 * ayuda pero no basta, `sin_soporte` que no hay ninguno y `no_aplica` que ese tipo de baja no lo necesita.
 */
export type SoporteDeBaja = 'suficiente' | 'debil' | 'sin_soporte' | 'no_aplica';

interface ReglaDeSoporte {
  suficiente: readonly ClaseDeDocumento[];
  debil: readonly ClaseDeDocumento[];
}

const REGLAS: Partial<Record<TipoDeBaja, ReglaDeSoporte>> = {
  muerte: { suficiente: ['acta_notarial', 'informe_veterinario'], debil: ['acta_administrativa'] },
  robo: { suficiente: ['certificacion_de_denuncia'], debil: ['acta_notarial', 'acta_administrativa'] },
  extravio: { suficiente: ['acta_notarial'], debil: ['acta_administrativa'] },
};

const SACRIFICIO_SANITARIO: ReglaDeSoporte = {
  suficiente: ['orden_o_acta_del_maga', 'acta_notarial', 'informe_veterinario'],
  debil: ['acta_administrativa'],
};

/** La regla de una baja: el sacrificio sanitario se respalda con la orden o el acta del MAGA. */
function reglaDe(baja: { tipo: TipoDeBaja; causa: CausaDeBaja | null }): ReglaDeSoporte | undefined {
  if (baja.tipo === 'muerte' && baja.causa === 'sacrificio_sanitario') return SACRIFICIO_SANITARIO;
  return REGLAS[baja.tipo];
}

const alguna = (clases: readonly ClaseDeDocumento[], buscadas: readonly ClaseDeDocumento[]): boolean =>
  clases.some((clase) => buscadas.includes(clase));

/** El soporte de una baja según las clases de documento que tiene. */
export function soporteDeBaja(
  baja: { tipo: TipoDeBaja; causa: CausaDeBaja | null },
  clases: readonly ClaseDeDocumento[],
): SoporteDeBaja {
  const regla = reglaDe(baja);
  if (!regla) return 'no_aplica';
  if (alguna(clases, regla.suficiente)) return 'suficiente';
  return alguna(clases, regla.debil) ? 'debil' : 'sin_soporte';
}
