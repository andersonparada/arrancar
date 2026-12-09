import { Users } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PLANILLA } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Planilla. Un grupo sin opciones no se muestra. */
export const moduloPlanilla: DefinicionModuloCliente = {
  clave: 'planilla',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'planilla',
      titulo: NOMBRE_PLANILLA,
      icono: Users,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
