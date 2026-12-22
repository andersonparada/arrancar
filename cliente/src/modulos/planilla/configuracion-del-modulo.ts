import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { formatoDeNaturalezas } from './composables/configuracion/naturaleza-de-avisos';

/** Editores y formatos propios de las variables de configuración de Planilla. */
export const CONFIGURACION_DE_PLANILLA: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion'
> = {
  editoresDeConfiguracion: {
    'planilla.contingencia.naturaleza_de_avisos': () =>
      import('./componentes/configuracion/CampoDeNaturalezaDeAvisos.vue'),
  },
  formatosDeConfiguracion: { 'planilla.contingencia.naturaleza_de_avisos': formatoDeNaturalezas },
};
