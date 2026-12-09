import { Beef } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_GANADERIA } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Ganadería. Un grupo sin opciones no se muestra. */
export const moduloGanaderia: DefinicionModuloCliente = {
  clave: 'ganaderia',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'ganaderia',
      titulo: NOMBRE_GANADERIA,
      icono: Beef,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
