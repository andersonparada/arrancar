import { ArrowRightLeft, BookMarked, Landmark, Scale, TrendingUp, type LucideIcon } from 'lucide-vue-next';
import type { Component } from 'vue';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';
import { DEFINICIONES_DE_ESTADOS, type ClaveDeEstado } from './composables/estados-de-pantalla';

const PERMISO = 'contabilidad.reportes.ver';
const RUTA = '/contabilidad/estados';

const ICONOS: Record<ClaveDeEstado, LucideIcon> = {
  balance: Scale,
  resultados: TrendingUp,
  flujo: ArrowRightLeft,
  patrimonio: Landmark,
  inventarios: BookMarked,
};

const PAGINAS: Record<ClaveDeEstado, () => Promise<{ default: Component }>> = {
  balance: () => import('./paginas/BalanceGeneral.vue'),
  resultados: () => import('./paginas/EstadoDeResultados.vue'),
  flujo: () => import('./paginas/FlujoDeEfectivo.vue'),
  patrimonio: () => import('./paginas/CambiosEnElPatrimonio.vue'),
  inventarios: () => import('./paginas/LibroDeInventarios.vue'),
};

const DEFINICIONES = Object.values(DEFINICIONES_DE_ESTADOS);

/** Los estados financieros en la sección Reportes del menú (aparte para que `modulo.ts` no crezca de más). */
export const ENTRADAS_DE_ESTADOS: EntradaMenu[] = DEFINICIONES.map((definicion) => ({
  titulo: definicion.titulo,
  ruta: `${RUTA}/${definicion.ruta}`,
  icono: ICONOS[definicion.clave],
  seccion: 'reportes',
  permiso: PERMISO,
  ...(definicion.clave === 'balance' && { destacada: 2 }),
}));

export const RUTAS_DE_ESTADOS: RouteRecordRaw[] = DEFINICIONES.map((definicion): RouteRecordRaw => ({
  path: `${RUTA}/${definicion.ruta}`,
  name: `contabilidad.estados.${definicion.ruta}`,
  component: PAGINAS[definicion.clave],
  meta: { permiso: PERMISO, titulo: definicion.titulo },
}));
