import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { PerdidaDeCicloCerrado } from '../../../dominio/errores-de-perdidas.js';
import type { ConsultasParaCostear } from '../../puertos/cosechas.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { ConsultasDePerdidas, RepositorioDePerdidas } from '../../puertos/perdidas.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de las pérdidas. */
export interface DependenciasDePerdidas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  repositorio: RepositorioDePerdidas;
  consultas: ConsultasDePerdidas;
  auxiliar: AuxiliarDeCostos;
  costos: ConsultasParaCostear;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
}

/**
 * El ciclo, con su fila bloqueada, y abierto: las pérdidas solo se registran y se anulan mientras el ciclo no esté
 * cerrado ni anulado. Todo caso de uso que escribe en el auxiliar bloquea el ciclo (§6.5).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws PerdidaDeCicloCerrado si está cerrado o anulado.
 */
export async function cicloAbiertoParaPerder(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  if (!ciclo.estaAbierto()) throw new PerdidaDeCicloCerrado();
  return ciclo;
}
