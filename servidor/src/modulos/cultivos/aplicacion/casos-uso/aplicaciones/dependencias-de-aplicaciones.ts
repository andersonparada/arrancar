import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { AplicacionDeCicloCerrado } from '../../../dominio/errores-de-aplicaciones.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type {
  ConsultasDeAplicaciones,
  InventarioParaAplicar,
  RecalculosDeInsumos,
  ReferenciasDeAplicaciones,
  RepositorioDeAplicaciones,
} from '../../puertos/aplicaciones.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de las aplicaciones. */
export interface DependenciasDeAplicaciones {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  repositorio: RepositorioDeAplicaciones;
  consultas: ConsultasDeAplicaciones;
  auxiliar: AuxiliarDeCostos;
  referencias: ReferenciasDeAplicaciones;
  inventario: InventarioParaAplicar;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
  recalculos: RecalculosDeInsumos;
  fechas: FechasAbiertas;
}

/**
 * El ciclo, con su fila bloqueada, y abierto: las aplicaciones solo se registran y se anulan mientras el ciclo no esté
 * cerrado ni anulado. Todo caso de uso que escribe en el auxiliar bloquea el ciclo (§6.5).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws AplicacionDeCicloCerrado si está cerrado o anulado.
 */
export async function cicloAbiertoParaAplicar(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  if (!ciclo.estaAbierto()) throw new AplicacionDeCicloCerrado();
  return ciclo;
}
