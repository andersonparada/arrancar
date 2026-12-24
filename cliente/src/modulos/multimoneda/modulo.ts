import { Coins, LineChart, ListChecks, Scale } from 'lucide-vue-next';
import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { NOMBRE_MULTIMONEDA, VENTANAS_MULTIMONEDA } from './textos';
// generador: importaciones

/** El diferencial nace de operaciones de Bancos o de Cuentas por pagar: sin ninguno, su menú no sirve. */
const CON_OPERACIONES = { conAlgunModulo: ['bancos', 'cuentas-por-pagar'] } as const;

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
    {
      path: '/multimoneda/diferencial',
      name: 'multimoneda.diferencial',
      component: () => import('./paginas/ReporteDelDiferencial.vue'),
      meta: { permiso: 'multimoneda.diferencial.ver', titulo: VENTANAS_MULTIMONEDA.diferencial.titulo },
    },
    {
      path: '/multimoneda/por-revisar',
      name: 'multimoneda.por-revisar',
      component: () => import('./paginas/OperacionesPorRevisar.vue'),
      meta: { permiso: 'multimoneda.diferencial.ver', titulo: VENTANAS_MULTIMONEDA.porRevisar.titulo },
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
          destacada: 1,
          icono: LineChart,
          seccion: 'reportes',
          permiso: 'multimoneda.tipos-de-cambio.ver',
        },
        {
          titulo: VENTANAS_MULTIMONEDA.diferencial.titulo,
          ruta: '/multimoneda/diferencial',
          icono: Scale,
          seccion: 'reportes',
          permiso: 'multimoneda.diferencial.ver',
          ...CON_OPERACIONES,
        },
        {
          titulo: VENTANAS_MULTIMONEDA.porRevisar.titulo,
          ruta: '/multimoneda/por-revisar',
          icono: ListChecks,
          seccion: 'reportes',
          permiso: 'multimoneda.diferencial.ver',
          ...CON_OPERACIONES,
        },
        // generador: menu
      ],
    },
  ],
};
