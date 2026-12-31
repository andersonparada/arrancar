import { PackagePlus } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

const RUTA = '/inventarios/me-llego';
const PERMISO = 'inventarios.entradas-por-facturar';

/** «Me llegó» sirve para lo que después factura el Libro de compras: sin él no existe. */
const meta = (accion: string, titulo: string) => ({
  permiso: `${PERMISO}.${accion}`,
  requiereModulo: 'libro-de-compras',
  titulo,
});

export const RUTAS_DE_POR_FACTURAR: RouteRecordRaw[] = [
  {
    path: RUTA,
    name: 'inventarios.por-facturar',
    component: () => import('./paginas/ListaDeEntradasPorFacturar.vue'),
    meta: meta('ver', VENTANAS_INVENTARIOS.meLlego.lista),
  },
  {
    path: `${RUTA}/anotar`,
    name: 'inventarios.por-facturar.anotar',
    component: () => import('./paginas/MeLlego.vue'),
    meta: meta('crear', VENTANAS_INVENTARIOS.meLlego.titulo),
  },
  {
    path: `${RUTA}/ligar/:documentoDeCompraId`,
    name: 'inventarios.por-facturar.ligar',
    component: () => import('./paginas/LigarFactura.vue'),
    props: true,
    meta: meta('ligar', VENTANAS_INVENTARIOS.ligar.titulo),
  },
  {
    path: `${RUTA}/:documentoId`,
    name: 'inventarios.por-facturar.ficha',
    component: () => import('./paginas/FichaDeEntradaPorFacturar.vue'),
    props: true,
    meta: meta('ver', VENTANAS_INVENTARIOS.meLlego.lista),
  },
];

export const ENTRADA_DE_POR_FACTURAR: EntradaMenu = {
  titulo: VENTANAS_INVENTARIOS.meLlego.titulo,
  ruta: RUTA,
  icono: PackagePlus,
  seccion: 'operacion',
  permiso: `${PERMISO}.ver`,
  requiereModulo: 'libro-de-compras',
};
