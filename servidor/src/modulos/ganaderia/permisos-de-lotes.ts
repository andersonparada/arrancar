import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/**
 * Permisos de los lotes por cabezas (GAN-E). En preparación: no se ofrecen en los roles hasta que estén las pantallas,
 * y al publicarlos se le dan a quien ya podía dar de baja o anular bajas.
 */
export const permisosDeLotes: DefinicionPermiso[] = [
  {
    clave: 'ganaderia.muertes.crear',
    descripcion: 'Anotar las muertes y los descartes del día de un lote',
    enPreparacion: true,
  },
  {
    clave: 'ganaderia.lotes.anular',
    descripcion: 'Anular entradas, muertes y pasos de cabezas de un lote',
    enPreparacion: true,
  },
];
