import { PackageOpen } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { VENTANAS_INVENTARIOS } from './textos';

/** La ruta y la entrada del menú de «Saldos iniciales de inventario» (Administración). */
export const RUTA_DE_SALDOS_INICIALES: RouteRecordRaw = {
  path: '/inventarios/saldos-iniciales',
  name: 'inventarios.saldos-iniciales',
  component: () => import('./paginas/SaldosIniciales.vue'),
  meta: { permiso: 'inventarios.saldos-iniciales.ver', titulo: VENTANAS_INVENTARIOS.saldosIniciales.titulo },
};

export const ENTRADA_DE_SALDOS_INICIALES: EntradaMenu = {
  titulo: VENTANAS_INVENTARIOS.saldosIniciales.titulo,
  ruta: '/inventarios/saldos-iniciales',
  icono: PackageOpen,
  seccion: 'administracion',
  permiso: 'inventarios.saldos-iniciales.ver',
};
