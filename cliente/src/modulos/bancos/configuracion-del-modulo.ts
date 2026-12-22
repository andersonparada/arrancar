import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { formatoDeNiveles } from './composables/configuracion/niveles-de-aprobacion';

/** Editores y formatos propios de las variables de configuración de Bancos. */
export const CONFIGURACION_DE_BANCOS: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion'
> = {
  editoresDeConfiguracion: {
    'bancos.aprobaciones.niveles': () => import('./componentes/configuracion/CampoDeNivelesDeAprobacion.vue'),
  },
  formatosDeConfiguracion: { 'bancos.aprobaciones.niveles': formatoDeNiveles },
};
