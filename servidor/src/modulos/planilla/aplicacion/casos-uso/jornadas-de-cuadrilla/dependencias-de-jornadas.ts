import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { JornadaDeCuadrilla } from '../../../dominio/cuadrillas/jornada-de-cuadrilla.js';
import type {
  ConsultasDeJornadas,
  PoliticasDeCuadrillas,
  RepositorioDeCuadrillas,
  RepositorioDeJornadas,
} from '../../puertos/puertos-de-cuadrillas.js';
import type { ConsultasDeUbicacion } from '../../puertos/puertos-de-la-ficha.js';
import type { RepositorioDeReparto } from '../../puertos/puertos-de-reparto.js';
import type { RegistroDeOperaciones } from '../../puertos/registro-de-operaciones.js';

export interface DependenciasDeJornadas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  operaciones: RegistroDeOperaciones;
  cuadrillas: RepositorioDeCuadrillas;
  jornadas: RepositorioDeJornadas;
  consultas: ConsultasDeJornadas;
  reparto: RepositorioDeReparto;
  politicas: PoliticasDeCuadrillas;
  ubicacion: ConsultasDeUbicacion;
}

export const RECURSO_DE_JORNADAS = 'planilla.jornadas-de-cuadrilla';

export type { Operador };

/** La jornada bloqueada para cambiarla. @throws RecursoNoEncontrado si no existe o el usuario no la ve. */
export async function jornadaParaCambiar(
  repositorio: RepositorioDeJornadas,
  jornadaId: string,
): Promise<JornadaDeCuadrilla> {
  const jornada = await repositorio.buscarParaCambiar(Identificador.desde(jornadaId));
  if (!jornada) throw new RecursoNoEncontrado('La jornada');
  return jornada;
}

/** La jornada y sus asistentes como van a la auditoría: sin tarifas (§39.13). */
export async function jornadaParaAuditar({ consultas }: DependenciasDeJornadas, jornadaId: string) {
  const {
    tarifaDiaria: _tarifaDiaria,
    tarifaPorUnidad: _tarifaPorUnidad,
    montoEsperado: _montoEsperado,
    ...jornada
  } = await consultas.obtener(jornadaId);
  return { ...jornada, asistentes: await consultas.asistentes(jornadaId) };
}
