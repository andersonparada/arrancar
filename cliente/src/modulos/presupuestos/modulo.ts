import { Calculator } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_PRESUPUESTOS } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Presupuestos. Un grupo sin opciones no se muestra. */
export const moduloPresupuestos: DefinicionModuloCliente = {
  clave: 'presupuestos',
  rutas: [
    // generador: rutas
  ],
  menu: [
    {
      clave: 'presupuestos',
      titulo: NOMBRE_PRESUPUESTOS,
      icono: Calculator,
      entradas: [
        // generador: menu
      ],
    },
  ],
};
