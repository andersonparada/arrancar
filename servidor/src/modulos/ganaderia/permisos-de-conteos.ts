import type { DefinicionPermiso } from '../core/modulos-sistema/definicion-modulo.js';

/** Permisos del conteo físico (GAN-12, `diseno-ganaderia.md` §11.1). */
export const permisosDeConteos: DefinicionPermiso[] = [
  { clave: 'ganaderia.conteos.ver', descripcion: 'Ver conteos físicos, sus diferencias y los animales que faltaron' },
  {
    clave: 'ganaderia.conteos.crear',
    descripcion: 'Abrir conteos físicos, contar, cerrarlos y confirmar un faltante (además, el permiso de dar de baja)',
  },
  { clave: 'ganaderia.conteos.anular', descripcion: 'Anular conteos físicos, abiertos o cerrados' },
];
