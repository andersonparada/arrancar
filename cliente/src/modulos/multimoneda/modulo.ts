import { Coins, LineChart } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_MULTIMONEDA, VENTANAS_MULTIMONEDA } from './textos';
// generador: importaciones

/** Rutas y menú del módulo Multimoneda. Un grupo sin opciones no se muestra. */
export const moduloMultimoneda: DefinicionModuloCliente = {
  clave: 'multimoneda',
  rutas: [
    {
      path: '/multimoneda/tipos-de-cambio',
      name: 'multimoneda.tipos-de-cambio',
      component: () => import('./paginas/ReporteDeTiposDeCambio.vue'),
      meta: { permiso: 'multimoneda.tipos-de-cambio.ver', titulo: VENTANAS_MULTIMONEDA.tiposDeCambio.titulo },
    },
    // generador: rutas
  ],
  menu: [
    {
      clave: 'multimoneda',
      titulo: NOMBRE_MULTIMONEDA,
      icono: Coins,
      entradas: [
        {
          titulo: VENTANAS_MULTIMONEDA.tiposDeCambio.titulo,
          ruta: '/multimoneda/tipos-de-cambio',
          icono: LineChart,
          seccion: 'reportes',
          permiso: 'multimoneda.tipos-de-cambio.ver',
        },
        // generador: menu
      ],
    },
  ],
};
