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
  EnlacesDeOtrosIngresos,
  InventarioParaCosechar,
  ReferenciasDeCosechas,
  RepositorioDeCosechas,
} from '../../puertos/cosechas.js';
import type { FechasAbiertas } from '../../puertos/asignaciones.js';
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
  /** Con qué fecha se revierte el costo al anular. */
  fechas: FechasAbiertas;
  /** Si Contabilidad tiene a dónde acreditar un subproducto recibido como otros ingresos. */
  enlaces: EnlacesDeOtrosIngresos;
  /** Cuida que anular una cosecha no deje la renta en porcentaje por encima de lo cosechado. */
  renta: Pick<RevisorDeRentaDelCierre, 'revisar'>;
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
 * El ciclo de la cosecha que se anula: abierto, o cerrado si la cosecha entró como subproducto con el ciclo ya cerrado
 * (marca `recibidaTrasCierre`, no su fecha): así se puede deshacer sin cambiar un cierre hecho. Una cosecha que ya
 * existía al cerrar forma parte del cierre y pide reabrir el ciclo.
 * @throws RecursoNoEncontrado si no existe o el operador no lo ve.
 * @throws CosechaDeCicloCerrado si está cerrado o anulado y la cosecha no es de las recibidas tras el cierre.
 */
export async function cicloParaAnularCosecha(
  ciclos: RepositorioCiclos,
  cosecha: { cicloId: string; recibidaTrasCierre: boolean },
): Promise<Ciclo> {
  const ciclo = await cicloParaCosechar(ciclos, cosecha.cicloId);
  const trasElCierre = ciclo.estaCerrado() && cosecha.recibidaTrasCierre;
  if (!ciclo.estaAbierto() && !trasElCierre) throw new CosechaDeCicloCerrado();
  return ciclo;
}
