import type { DescansosDeLaPersona } from '../../puertos/puertos-de-novedades.js';
import type { RecalcularEstimados } from './recalcular-estimados.js';
import type { AtencionDeDias } from '../../puertos/puertos-de-atencion.js';
import type { ConsultasDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { CorreccionDeDias } from '../../puertos/puertos-de-correccion-de-dias.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type * as puertos from '../../puertos/puertos-de-dias.js';
import type { CalendarioLaboralDePlanilla } from '../../calendario-laboral-de-planilla.js';
import type { LectorDeFiestas } from '../../puertos/puertos-de-calculo.js';
import type { DependenciasDeLasAltas } from '../jornadas-de-cuadrilla/altas-del-reparto.js';
import type { LectorDeReglasDelEstimado } from '../../puertos/puertos-del-estimado.js';
import type { MinimosDeLabores, RepositorioDePrecios } from '../../puertos/puertos-de-labores.js';
import type { RepositorioDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type { ConsultasDeJornadas, RepositorioDeCuadrillas } from '../../puertos/puertos-de-cuadrillas.js';
import type { ConsultasDeUbicacion } from '../../puertos/puertos-de-la-ficha.js';
import type { RepositorioDeHorariosCortos } from '../../puertos/puertos-de-horarios-cortos.js';
import type { PoliticasDelDiaCorto } from '../../puertos/politicas-del-dia-corto.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { LaboresEnCultivos } from '../../puertos/labores-en-cultivos.js';
import type { SembrarConceptosDeLey } from '../conceptos/sembrar-conceptos-de-ley.js';

export interface DependenciasDeCorreccion extends DependenciasDeDias {
  correccion: CorreccionDeDias;
}

export interface DependenciasDeAtencion extends DependenciasDeCorreccion {
  atencion: AtencionDeDias;
  /** Vuelve a estimar el costo de quien se le cambió lo que se le paga. */
  estimados: Pick<RecalcularEstimados, 'ejecutar'>;
  minimos: Pick<MinimosDeLabores, 'diario'>;
  conceptos: Pick<ConsultasDeNovedades, 'concepto'>;
  novedades: Pick<RepositorioDeNovedades, 'agregarVarias' | 'bloquearPersonas' | 'buscar'>;
  descansos: Pick<DescansosDeLaPersona, 'yaAnotado'>;
}

export interface DependenciasDeDias extends DependenciasDeLasAltas {
  cultivos: LaboresEnCultivos;
  horarios: Pick<RepositorioDeHorariosCortos, 'listar'>;
  delDiaCorto: PoliticasDelDiaCorto;
  minimos: Pick<MinimosDeLabores, 'diario'>;
  estimado: LectorDeReglasDelEstimado;
  calendario: Pick<CalendarioLaboralDePlanilla, 'asuetosDelAnio'>;
  fiestas: LectorDeFiestas;
  borradores: puertos.RepositorioDeBorradores;
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  operaciones: RegistroDeOperaciones;
  cuadrillas: RepositorioDeCuadrillas;
  ubicacion: ConsultasDeUbicacion;
  jornadas: Pick<ConsultasDeJornadas, 'planillasDeLaFecha'>;
  dias: puertos.RepositorioDeDias;
  consultas: puertos.ConsultasDeDias;
  propuesta: puertos.ConsultasDeLaPropuesta;
  precios: Pick<RepositorioDePrecios, 'vigentes'>;
  novedades: Pick<RepositorioDeNovedades, 'agregarVarias' | 'bloquearPersonas'>;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  sembrar: Pick<SembrarConceptosDeLey, 'ejecutar'>;
}
