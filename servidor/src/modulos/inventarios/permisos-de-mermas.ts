import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Los porcentajes de merma normal (INV-MERMA): registrar y anular piden además ver todas las bodegas. */
export const permisosDeMermas: DefinicionPermiso[] = [
  { clave: 'inventarios.mermas.ver', descripcion: 'Ver los porcentajes de merma normal y sus dictámenes' },
  {
    clave: 'inventarios.mermas.crear',
    descripcion: 'Registrar el dictamen de un experto o un porcentaje de control de merma',
  },
  { clave: 'inventarios.mermas.anular', descripcion: 'Anular porcentajes de merma normal' },
];
