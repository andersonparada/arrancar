import { Banknote } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VARIABLE_DE_COMPRAS_PAGADAS, VENTANA_DE_COMPRAS_PAGADAS } from './textos-de-compras-pagadas';

const RUTA = '/libro-de-compras/compras-pagadas';

export const RUTA_DE_COMPRAS_PAGADAS: RouteRecordRaw = {
  path: RUTA,
  name: 'libro-de-compras.compras-pagadas',
  component: () => import('./paginas/ComprasPagadas.vue'),
  meta: {
    permiso: 'libro-de-compras.compras-pagadas.ver',
    requiereFuncion: VARIABLE_DE_COMPRAS_PAGADAS,
    titulo: VENTANA_DE_COMPRAS_PAGADAS.titulo,
  },
};

/** Solo en las empresas que anotan aquí cómo pagaron cada compra. */
export const OPCION_DE_MENU_DE_COMPRAS_PAGADAS: EntradaMenu = {
  titulo: VENTANA_DE_COMPRAS_PAGADAS.titulo,
  ruta: RUTA,
  icono: Banknote,
  seccion: 'reportes',
  permiso: 'libro-de-compras.compras-pagadas.ver',
  requiereFuncion: VARIABLE_DE_COMPRAS_PAGADAS,
};
