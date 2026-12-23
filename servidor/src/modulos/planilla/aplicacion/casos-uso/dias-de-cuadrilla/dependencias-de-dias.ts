import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { LectorDeCifras } from '../../lector-de-cifras.js';
import type { ConsultasDeDias, ConsultasDeLaPropuesta, RepositorioDeDias } from '../../puertos/puertos-de-dias.js';
import type { RepositorioDePrecios } from '../../puertos/puertos-de-labores.js';
import type { RepositorioDeNovedades } from '../../puertos/puertos-de-novedades.js';
import type {
  ConsultasDeJornadas,
  PoliticasDeCuadrillas,
  RepositorioDeCuadrillas,
} from '../../puertos/puertos-de-cuadrillas.js';
import type { ConsultasDeUbicacion } from '../../puertos/puertos-de-la-ficha.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';
import type { SembrarConceptosDeLey } from '../conceptos/sembrar-conceptos-de-ley.js';

export interface DependenciasDeDias {
  unidadDeTrabajo: UnidadDeTrabajo;
  reloj: Reloj;
  operaciones: RegistroDeOperaciones;
  cuadrillas: RepositorioDeCuadrillas;
  politicas: PoliticasDeCuadrillas;
  ubicacion: ConsultasDeUbicacion;
  jornadas: Pick<ConsultasDeJornadas, 'planillasDeLaFecha'>;
  dias: RepositorioDeDias;
  consultas: ConsultasDeDias;
  propuesta: ConsultasDeLaPropuesta;
  precios: Pick<RepositorioDePrecios, 'vigentes'>;
  novedades: Pick<RepositorioDeNovedades, 'agregarVarias' | 'bloquearPersonas'>;
  cifras: Pick<LectorDeCifras, 'parametro'>;
  sembrar: Pick<SembrarConceptosDeLey, 'ejecutar'>;
}
