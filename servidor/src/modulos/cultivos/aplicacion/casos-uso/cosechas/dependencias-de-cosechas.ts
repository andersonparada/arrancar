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
import type { RevisorDeRentaDelCierre } from '../cierres/revisor-de-renta-del-cierre.js';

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
  /** Cuida que anular una cosecha no deje la renta en porcentaje por encima de lo cosechado. */
  renta: Pick<RevisorDeRentaDelCierre, 'revisar'>;
}

/**
 * El ciclo, con su fila bloqueada, y abierto: las cosechas solo se registran y se anulan mientras el ciclo no esté
 * cerrado ni anulado. Todo caso de uso que escribe en el auxiliar bloquea el ciclo (§6.5).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws CosechaDeCicloCerrado si está cerrado o anulado.
 */
export async function cicloAbiertoParaCosechar(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  if (!ciclo.estaAbierto()) throw new CosechaDeCicloCerrado();
  return ciclo;
}

/**
 * El ciclo, con su fila bloqueada, sin mirar su estado: una cosecha de solo subproductos se rechaza de otra forma si el
 * ciclo está cerrado (`exigirCicloAbiertoPara`).
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 */
export async function cicloParaCosechar(ciclos: RepositorioCiclos, cicloId: string): Promise<Ciclo> {
  const ciclo = await ciclos.buscarBloqueando(Identificador.desde(cicloId));
  if (!ciclo) throw new RecursoNoEncontrado('El ciclo');
  return ciclo;
}

/**
 * Con el ciclo cerrado no entra ninguna cosecha: un subproducto se rechaza con el aviso de reabrir o de usar Inventarios,
 * y un principal o coproducto siempre pide reabrir (`cultivos.cosechas.subproducto_tras_cierre` = `rechazar`).
 * @throws SubproductoDeCicloCerrado si el ciclo está cerrado y todo lo cosechado son subproductos.
 * @throws CosechaDeCicloCerrado si el ciclo está cerrado o anulado.
 */
export function exigirCicloAbiertoPara(ciclo: Ciclo, papeles: readonly string[]): void {
  if (ciclo.estaAbierto()) return;
  const soloSubproductos = papeles.every((papel) => papel === 'subproducto');
  if (soloSubproductos && ciclo.instantanea().estado !== 'anulado') throw new SubproductoDeCicloCerrado();
  throw new CosechaDeCicloCerrado();
}
