import { CookingPot } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PRODUCCION } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Recetas y producción. Un grupo sin opciones no se muestra. */
export const moduloProduccion: DefinicionModuloCliente = {
  clave: 'produccion',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'produccion',
      titulo: NOMBRE_PRODUCCION,
      icono: CookingPot,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
