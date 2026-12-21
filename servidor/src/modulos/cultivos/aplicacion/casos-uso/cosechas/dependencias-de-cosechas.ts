import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Correlativos } from '../../../../core/compartido/aplicacion/correlativos.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { Ciclo } from '../../../dominio/ciclo.js';
import { CosechaDeCicloCerrado, SubproductoDeCicloCerrado } from '../../../dominio/errores-de-cosechas.js';
import type {
  ConfiguracionDeCosechas,
  ConsultasDeCosechas,
  ConsultasParaCostear,
  InventarioParaCosechar,
  ReferenciasDeCosechas,
  RepositorioDeCosechas,
} from '../../puertos/cosechas.js';
import type { AuxiliarDeCostos, FechaDeInicioDeLaEmpresa } from '../../puertos/labores.js';
import type { RepositorioCiclos } from '../../puertos/repositorio-ciclos.js';

/** Lo que usan los casos de uso de las cosechas. */
export interface DependenciasDeCosechas {
  unidadDeTrabajo: UnidadDeTrabajo;
  auditoria: Auditoria;
  reloj: Reloj;
  correlativos: Correlativos;
  publicadorDeEventos: PublicadorEventos;
  ciclos: RepositorioCiclos;
  repositorio: RepositorioDeCosechas;
  consultas: ConsultasDeCosechas;
  auxiliar: AuxiliarDeCostos;
  referencias: ReferenciasDeCosechas;
  costos: ConsultasParaCostear;
  configuracion: ConfiguracionDeCosechas;
  inventario: InventarioParaCosechar;
  fechaDeInicio: FechaDeInicioDeLaEmpresa;
}

/**
 * El ciclo, con su fila bloqueada, sin mirar su estado: una cosecha de solo subproductos se decide de otra forma si el
 * ciclo está cerrado (`decidirTrasElCierre`).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 */
export async function cicloParaCosechar(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  return ciclo;
}

/**
 * Rechaza la cosecha de un ciclo que no está abierto: un subproducto con el aviso de vender directo (o reabrir), y un
 * principal o coproducto siempre pide reabrir.
 * @throws SubproductoDeCicloCerrado si el ciclo está cerrado y todo lo cosechado son subproductos.
 * @throws CosechaDeCicloCerrado en los demás casos.
 */
export function rechazarPorCicloCerrado(ciclo: Ciclo, papeles: readonly string[]): never {
  const soloSubproductos = papeles.every((papel) => papel === 'subproducto');
  if (soloSubproductos && ciclo.instantanea().estado !== 'anulado') throw new SubproductoDeCicloCerrado();
  throw new CosechaDeCicloCerrado();
}

/**
 * El ciclo de la cosecha que se anula: abierto, o cerrado si la cosecha fue un subproducto recibido tras el cierre (así
 * se puede deshacer sin reabrir el ciclo).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws CosechaDeCicloCerrado si está cerrado o anulado y la cosecha no es de las posteriores al cierre.
 */
export async function cicloParaAnularCosecha(
  ciclos: RepositorioCiclos,
  cosecha: { cicloId: string; fecha: string; renglones: ReadonlyArray<{ papel: string }> },
): Promise<Ciclo> {
  const ciclo = await cicloParaCosechar(ciclos, cosecha.cicloId);
  const { fechaDeCierre } = ciclo.instantanea();
  const trasElCierre =
    ciclo.estaCerrado() &&
    fechaDeCierre !== null &&
    cosecha.fecha >= fechaDeCierre &&
    cosecha.renglones.every(({ papel }) => papel === 'subproducto');
  if (!ciclo.estaAbierto() && !trasElCierre) throw new CosechaDeCicloCerrado();
  return ciclo;
}
