import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { RepositorioDeCuadrillas } from '../../puertos/puertos-de-cuadrillas.js';
import type { RepositorioDeHorariosCortos } from '../../puertos/puertos-de-horarios-cortos.js';

export interface DependenciasDeHorarios {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  horarios: RepositorioDeHorariosCortos;
  cuadrillas: RepositorioDeCuadrillas;
}

export const RECURSO_DE_HORARIOS = 'planilla.horarios-cortos';
