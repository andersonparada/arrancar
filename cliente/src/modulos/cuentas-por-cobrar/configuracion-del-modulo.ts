import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { formatoDeTramos } from './composables/configuracion/tramos';

/** Editores y formatos propios de las variables de configuración de Ventas y cobros. */
export const CONFIGURACION_DE_VENTAS: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion'
> = {
  editoresDeConfiguracion: {
    'cuentas-por-cobrar.antiguedad.tramos': () => import('./componentes/configuracion/CampoDeTramos.vue'),
  },
  formatosDeConfiguracion: { 'cuentas-por-cobrar.antiguedad.tramos': formatoDeTramos },
};
