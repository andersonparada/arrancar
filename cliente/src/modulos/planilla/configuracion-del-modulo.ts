import type { DefinicionModuloCliente } from '@/modulos/core/tipos';
import { avisoDeRiesgo, VARIABLE_DEL_SEPTIMO } from './composables/faltas/septimo-con-falta';
import { formatoDeNaturalezas } from './composables/configuracion/naturaleza-de-avisos';

/** Editores y formatos propios de las variables de configuración de Planilla. */
export const CONFIGURACION_DE_PLANILLA: Pick<
  DefinicionModuloCliente,
  'editoresDeConfiguracion' | 'formatosDeConfiguracion' | 'avisosDeConfiguracion'
> = {
  editoresDeConfiguracion: {
    'planilla.contingencia.naturaleza_de_avisos': () =>
      import('./componentes/configuracion/CampoDeNaturalezaDeAvisos.vue'),
  },
  formatosDeConfiguracion: { 'planilla.contingencia.naturaleza_de_avisos': formatoDeNaturalezas },
  avisosDeConfiguracion: { [VARIABLE_DEL_SEPTIMO]: avisoDeRiesgo },
};
