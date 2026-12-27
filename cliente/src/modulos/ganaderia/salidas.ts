import { HeartCrack, ShoppingCart, Tag } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_GANADERIA } from './textos';

const texto = (valor: unknown): string => (typeof valor === 'string' ? valor : '');

/** Compras, ventas y bajas de ganado (GAN-9c): lista, formulario en página y ficha de cada una. */
export const RUTAS_DE_SALIDAS: RouteRecordRaw[] = [
  {
    path: '/ganaderia/compras',
    name: 'ganaderia.compras',
    component: () => import('./paginas/ListaDeCompras.vue'),
    meta: { permiso: 'ganaderia.compras.ver', titulo: VENTANAS_GANADERIA.compras.titulo },
  },
  {
    path: '/ganaderia/compras/nueva',
    name: 'ganaderia.compras.nueva',
    component: () => import('./paginas/FormularioDeCompra.vue'),
    meta: { permiso: 'ganaderia.compras.crear', titulo: VENTANAS_GANADERIA.compras.nueva },
  },
  {
    path: '/ganaderia/compras/:compraId',
    name: 'ganaderia.compras.ficha',
    component: () => import('./paginas/FichaDeCompra.vue'),
    props: (ruta) => ({ compraId: texto(ruta.params.compraId) }),
    meta: { permiso: 'ganaderia.compras.ver', titulo: VENTANAS_GANADERIA.compras.ficha },
  },
  {
    path: '/ganaderia/ventas',
    name: 'ganaderia.ventas',
    component: () => import('./paginas/ListaDeVentas.vue'),
    props: (ruta) => ({ soloSinDocumento: ruta.query.sinDocumento === '1' }),
    meta: { permiso: 'ganaderia.ventas.ver', titulo: VENTANAS_GANADERIA.ventas.titulo },
  },
  {
    path: '/ganaderia/ventas/nueva',
    name: 'ganaderia.ventas.nueva',
    component: () => import('./paginas/FormularioDeVenta.vue'),
    props: (ruta) => ({
      animalId: texto(ruta.query.animalId) || null,
      loteId: texto(ruta.query.loteId) || null,
    }),
    meta: { permiso: 'ganaderia.ventas.crear', titulo: VENTANAS_GANADERIA.ventas.nueva },
  },
  {
    path: '/ganaderia/ventas/:ventaId',
    name: 'ganaderia.ventas.ficha',
    component: () => import('./paginas/FichaDeVenta.vue'),
    props: (ruta) => ({ ventaId: texto(ruta.params.ventaId) }),
    meta: { permiso: 'ganaderia.ventas.ver', titulo: VENTANAS_GANADERIA.ventas.ficha },
  },
  {
    path: '/ganaderia/bajas',
    name: 'ganaderia.bajas',
    component: () => import('./paginas/ListaDeBajas.vue'),
    props: (ruta) => ({ soloSinSoporte: ruta.query.sinSoporte === '1' }),
    meta: { permiso: 'ganaderia.bajas.ver', titulo: VENTANAS_GANADERIA.bajas.titulo },
  },
  {
    path: '/ganaderia/bajas/nueva',
    name: 'ganaderia.bajas.nueva',
    component: () => import('./paginas/FormularioDeBaja.vue'),
    props: (ruta) => ({
      animalId: texto(ruta.query.animalId) || null,
      loteId: texto(ruta.query.loteId) || null,
    }),
    meta: { permiso: 'ganaderia.bajas.crear', titulo: VENTANAS_GANADERIA.bajas.nueva },
  },
  {
    path: '/ganaderia/bajas/:bajaId',
    name: 'ganaderia.bajas.ficha',
    component: () => import('./paginas/FichaDeBaja.vue'),
    props: (ruta) => ({ bajaId: texto(ruta.params.bajaId) }),
    meta: { permiso: 'ganaderia.bajas.ver', titulo: VENTANAS_GANADERIA.bajas.ficha },
  },
];

/** Van en Operación: se registran a diario y no llevan Excel. */
export const ENTRADAS_DE_SALIDAS: EntradaMenu[] = [
  {
    titulo: VENTANAS_GANADERIA.compras.titulo,
    ruta: '/ganaderia/compras',
    icono: ShoppingCart,
    seccion: 'operacion',
    permiso: 'ganaderia.compras.ver',
  },
  {
    titulo: VENTANAS_GANADERIA.ventas.titulo,
    ruta: '/ganaderia/ventas',
    icono: Tag,
    seccion: 'operacion',
    permiso: 'ganaderia.ventas.ver',
  },
  {
    titulo: VENTANAS_GANADERIA.bajas.titulo,
    ruta: '/ganaderia/bajas',
    icono: HeartCrack,
    seccion: 'operacion',
    permiso: 'ganaderia.bajas.ver',
  },
];
