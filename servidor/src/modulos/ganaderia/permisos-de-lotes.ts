import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos propios de los lotes por cabezas (GAN-E); los demás pasos de un lote usan los de su acción. */
export const permisosDeLotes: DefinicionPermiso[] = [
  {
    clave: 'ganaderia.muertes.crear',
    descripcion: 'Anotar las muertes y los descartes del día de un lote',
  },
  {
    clave: 'ganaderia.lotes.anular',
    descripcion: 'Anular entradas, muertes y pasos de cabezas de un lote',
  },
];
