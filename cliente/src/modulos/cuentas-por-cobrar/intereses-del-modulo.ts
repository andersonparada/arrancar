import { Percent } from 'lucide-vue-next';
import type { RouteRecordRaw } from 'vue-router';
import type { EntradaMenu } from '@/modulos/core/tipos';

const PERMISO = 'cuentas-por-cobrar.intereses.ver';
const FUNCION = 'cuentas-por-cobrar.funciones.intereses';

/** El interés por mora solo se ofrece cuando la empresa lo encendió: apagado, no aparece en ningún menú. */
export const entradasDeIntereses: EntradaMenu[] = [
  {
    titulo: 'Intereses por mora',
    ruta: '/cuentas-por-cobrar/intereses',
    icono: Percent,
    seccion: 'operacion',
    permiso: PERMISO,
    requiereFuncion: FUNCION,
  },
];

export const rutasDeIntereses: RouteRecordRaw[] = [
  {
    path: '/cuentas-por-cobrar/intereses',
    name: 'cuentas-por-cobrar.intereses',
    component: () => import('./paginas/InteresesCorridos.vue'),
    meta: { permiso: PERMISO, requiereFuncion: FUNCION, titulo: 'Intereses por mora' },
  },
  {
    path: '/cuentas-por-cobrar/intereses/clientes/:clienteId',
    name: 'cuentas-por-cobrar.intereses.cliente',
    component: () => import('./paginas/InteresesDelCliente.vue'),
    props: ({ params }) => ({ clienteId: String(params.clienteId) }),
    meta: { permiso: PERMISO, requiereFuncion: FUNCION, titulo: 'Intereses por mora del cliente' },
  },
];
