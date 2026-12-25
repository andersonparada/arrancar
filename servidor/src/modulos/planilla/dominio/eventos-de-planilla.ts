import '../../core/contratos/planilla.contratos.js';
import type { LineaDeEventoDePlanilla } from '../../core/contratos/planilla.contratos.js';
import type { ReservaDeLecturaEnLinea } from '../../core/contratos/contabilidad.contratos.js';
import { EventoDominio } from '../../core/compartido/dominio/evento-dominio.js';
import type { EventosDominio } from '../../core/eventos/bus-eventos.js';
import type { DestinoDelCosto } from './datos-de-puesto.js';
import type { ClaseDeDescuento } from './datos-de-descuento.js';
import type { CargoDeLinea } from './provisiones/cargo-a-provisiones.js';
import { PERMISO_PARA_VER_EMBARGOS, exigirReferenciaDeEmbargo } from './referencia-de-embargo.js';
import { NATURALEZAS, naturalezaSinDetalleDeEmbargo, type Naturaleza } from './naturalezas.js';

type DatosDeAprobada = EventosDominio['planilla.planilla_aprobada'];
type DatosDeAnulada = EventosDominio['planilla.planilla_anulada'];

/** Se aprobó una planilla. Se publica dentro de la transacción de la aprobación. */
export class PlanillaAprobada extends EventoDominio<DatosDeAprobada> {
  readonly nombre = 'planilla.planilla_aprobada';

  constructor(datos: DatosDeAprobada) {
    super(datos);
  }
}

/** Se anuló una planilla aprobada. Se publica dentro de la transacción de la anulación. */
export class PlanillaAnulada extends EventoDominio<DatosDeAnulada> {
  readonly nombre = 'planilla.planilla_anulada';

  constructor(datos: DatosDeAnulada) {
    super(datos);
  }
}

/** Una línea de un recibo con el destino de su costo, tal como la lee la base para armar el evento. */
export interface LineaParaElEvento {
  trabajadorId: string;
  /** El tercero del trabajador (Terceros). */
  terceroId: string;
  relacionId: string;
  cotizaIgss: boolean;
  conceptoId: string;
  tipo: LineaDeEventoDePlanilla['tipo'];
  naturaleza: Naturaleza;
  destino: DestinoDelCosto;
  localidadId: string;
  /** El módulo de rubro que asigna esa parte del costo; nulo si ninguno. */
  moduloDeRubro?: 'cultivos' | 'ganaderia' | null;
  /** La parte va al destino de la persona y no a una tarjeta del día. */
  deLaPersona?: boolean;
  /** La tarjeta del día a la que va esta parte; sin siembra (`comun`), es trabajo común del campo. */
  tarjeta?: { id: string; fecha: string; comun: boolean } | null;
  /** Centavos. */
  monto: number;
  /** El tercero que recibe lo retenido, si el descuento programado lo tiene (A4). */
  beneficiarioTerceroId: string | null;
  /** El descuento programado de donde sale la línea; nulo en las líneas que no vienen de uno. */
  descuentoId: string | null;
  /** La clase del descuento programado de donde sale la línea; nula en las líneas que no vienen de uno. */
  claseDeDescuento: ClaseDeDescuento | null;
  /** La referencia guardada de la orden; solo en lo que sale de un embargo. */
  referenciaDeEmbargo?: string | null;
}

/** Cómo se arman las líneas: el detalle de las provisiones y lo que cada línea cargó contra la provisión (C2). */
export interface OpcionesDeLasLineas {
  detalleDeProvisiones: 'por_trabajador' | 'por_rol';
  /** Por posición de la línea en `filas`: solo las que cancelan una provisión. */
  cargos: ReadonlyMap<number, CargoDeLinea>;
}

/** El auxiliar de provisiones es por persona (C2): sus líneas, y las de lo que las cancela, llevan a la persona si se pide. */
const esDeProvision = ({ tipo, naturaleza }: LineaParaElEvento): boolean =>
  tipo === 'provision' || 'cancelaProvision' in NATURALEZAS[naturaleza];

/** Los anticipos descontados se cobran a la persona: su auxiliar es por trabajador (A4). */
const esAnticipo = ({ naturaleza }: LineaParaElEvento): boolean => naturaleza === 'anticipo';

const DEL_DESCUENTO_DE_ORIGEN: ReadonlySet<Naturaleza> = new Set(['reintegro_de_descuento', 'condonacion_aplicada']);

/** El reintegro y la condonación aplicada llevan la clase del descuento de donde salen: el mismo rol que lo cargó (E1 y E2). */
const esDelDescuentoDeOrigen = ({ naturaleza }: Pick<LineaParaElEvento, 'naturaleza'>): boolean =>
  DEL_DESCUENTO_DE_ORIGEN.has(naturaleza);

/** El anticipo o la deuda que se reintegra o se condona se cobra a la persona: su auxiliar es por trabajador. */
const esDeLaPersona = (fila: LineaParaElEvento): boolean =>
  esDelDescuentoDeOrigen(fila) &&
  (fila.claseDeDescuento === 'anticipo' || fila.claseDeDescuento === 'deuda_con_el_patrono');

const RETENCIONES_A_TERCEROS: ReadonlySet<Naturaleza> = new Set([
  'embargo_alimentos',
  'embargo_judicial',
  'prestamo_de_tercero',
  'cuota_sindical',
  'otro_descuento_voluntario',
]);

/** Lo retenido para entregar a un tercero (acreedor, juzgado, sindicato): su auxiliar es por beneficiario (A4). */
export const esRetencionATercero = ({ tipo, naturaleza }: Pick<LineaParaElEvento, 'tipo' | 'naturaleza'>): boolean =>
  tipo === 'descuento' && RETENCIONES_A_TERCEROS.has(naturaleza);

/** La deuda con el patrono se cobra contra el rol que la cargó, no contra el del anticipo de salario (NIIF para las PYMES 11). */
const esDeudaConElPatrono = ({ naturaleza, claseDeDescuento }: LineaParaElEvento): boolean =>
  naturaleza === 'anticipo' && claseDeDescuento === 'deuda_con_el_patrono';

/** La naturaleza que se informa afuera: el embargo de alimentos sale como judicial y la deuda con el patrono, aparte del anticipo. */
const naturalezaDeLaLinea = (fila: LineaParaElEvento): string =>
  esDeudaConElPatrono(fila) ? 'deuda_con_el_patrono' : naturalezaSinDetalleDeEmbargo(fila.naturaleza);

const esEmbargo = ({ naturaleza, claseDeDescuento }: LineaParaElEvento): boolean =>
  naturaleza === 'embargo_alimentos' ||
  naturaleza === 'embargo_judicial' ||
  (esDelDescuentoDeOrigen({ naturaleza }) &&
    (claseDeDescuento === 'embargo_alimentos' || claseDeDescuento === 'embargo_comun'));

/** Lo retenido para un tercero o lo que se le reintegra de ello: su auxiliar es por beneficiario (A4). */
const llevaBeneficiario = (fila: LineaParaElEvento): boolean =>
  esRetencionATercero(fila) || (esDelDescuentoDeOrigen(fila) && !esDeLaPersona(fila) && fila.claseDeDescuento !== null);

const conPersona = (fila: LineaParaElEvento, { detalleDeProvisiones }: OpcionesDeLasLineas): boolean =>
  esAnticipo(fila) || esDeLaPersona(fila) || (esDeProvision(fila) && detalleDeProvisiones === 'por_trabajador');

/**
 * Las líneas del evento: agregadas por concepto, destino, localidad del costo, módulo de rubro y si la persona cotiza al IGSS; las de
 * provisión, las que la cancelan y los anticipos van por persona si la configuración lo pide. Las líneas en cero no se
 * informan.
 */
export function lineasDelEvento(
  filas: readonly LineaParaElEvento[],
  opciones: OpcionesDeLasLineas,
): LineaDeEventoDePlanilla[] {
  const agregadas = new Map<string, LineaDeEventoDePlanilla>();
  filas.forEach((fila, posicion) => {
    if (fila.monto <= 0) return;
    const conPersonaLaLinea = conPersona(fila, opciones);
    const llave = llaveDeAgregacion(fila, conPersonaLaLinea);
    agregadas.set(
      llave,
      sumarLinea(agregadas.get(llave), { fila, conPersona: conPersonaLaLinea, cargo: opciones.cargos.get(posicion) }),
    );
  });
  return [...agregadas.values()];
}

/**
 * La llave de agregación: concepto, destino, localidad, módulo de rubro, si cotiza al IGSS y, si va por persona, la relación (A6, A10). Las
 * retenciones a terceros suman además el beneficiario y, en los embargos, la orden (A4): dos procesos del mismo juzgado no
 * se mezclan.
 */
const llaveDeAgregacion = (fila: LineaParaElEvento, conPersonaLaLinea: boolean): string =>
  [
    fila.conceptoId,
    fila.destino,
    fila.localidadId,
    fila.moduloDeRubro ?? '',
    fila.cotizaIgss,
    conPersonaLaLinea ? fila.relacionId : '',
    esDeudaConElPatrono(fila) ? 'deuda' : '',
    esDelDescuentoDeOrigen(fila) ? (fila.claseDeDescuento ?? '') : '',
    ...llaveDeRetencion(fila),
  ].join('|');

const llaveDeRetencion = (fila: LineaParaElEvento): string[] =>
  llevaBeneficiario(fila) ? [fila.beneficiarioTerceroId ?? '', esEmbargo(fila) ? (fila.descuentoId ?? '') : ''] : [];

/** Lo que Contabilidad lee de un embargo: ni el expediente ni la naturaleza de alimentos salen de Planilla (P-14). */
const descripcionDeLaRetencion = (fila: LineaParaElEvento): string | null =>
  llevaBeneficiario(fila) && esEmbargo(fila) ? 'Retención judicial' : null;

/** La reserva de la línea: el beneficiario de un embargo solo lo ve quien tiene `planilla.embargos.ver`. */
const reservaDeLaRetencion = (fila: LineaParaElEvento): ReservaDeLecturaEnLinea | null =>
  llevaBeneficiario(fila) && esEmbargo(fila)
    ? { permiso: PERMISO_PARA_VER_EMBARGOS, referencia: exigirReferenciaDeEmbargo(fila.referenciaDeEmbargo) }
    : null;

function sumarLinea(
  actual: LineaDeEventoDePlanilla | undefined,
  nueva: { fila: LineaParaElEvento; conPersona: boolean; cargo: CargoDeLinea | undefined },
): LineaDeEventoDePlanilla {
  const { fila, conPersona: porPersona, cargo } = nueva;
  const persona = porPersona
    ? { trabajadorId: fila.trabajadorId, relacionId: fila.relacionId, terceroId: fila.terceroId }
    : { trabajadorId: null, relacionId: null, terceroId: null };
  return {
    conceptoId: fila.conceptoId,
    tipo: fila.tipo,
    naturaleza: naturalezaDeLaLinea(fila),
    destino: fila.destino,
    localidadId: fila.localidadId,
    moduloDeRubro: fila.moduloDeRubro ?? null,
    montoCentavos: (actual?.montoCentavos ?? 0) + fila.monto,
    ...persona,
    cotizaIgss: fila.cotizaIgss,
    ...sumarCargos(actual, cargo),
    claseDeDescuento: esDelDescuentoDeOrigen(fila) ? fila.claseDeDescuento : null,
    beneficiarioTerceroId: llevaBeneficiario(fila) ? fila.beneficiarioTerceroId : null,
    descripcion: descripcionDeLaRetencion(fila),
    reserva: reservaDeLaRetencion(fila),
  };
}

function sumarCargos(actual: LineaDeEventoDePlanilla | undefined, cargo: CargoDeLinea | undefined) {
  const anterior = actual ?? { contraProvisionCentavos: 0, excesoCentavos: 0 };
  const nuevo = cargo ?? { contraProvisionCentavos: 0, excesoCentavos: 0 };
  return {
    contraProvisionCentavos: anterior.contraProvisionCentavos + nuevo.contraProvisionCentavos,
    excesoCentavos: anterior.excesoCentavos + nuevo.excesoCentavos,
  };
}
