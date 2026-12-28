import {
  descontandoLoAnterior,
  sinSaldosQueSiguen,
  type ReciboAnterior,
} from '../dominio/calculo/finiquito/descuentos-ya-tomados.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import type { PersonaSinRecibo, ReciboDeLaPersona } from './calculados.js';
import {
  liquidarLaRelacion,
  type ContextoDeLiquidacion,
  type DatosDeLaRelacion,
} from './liquidacion-de-la-relacion.js';
import type {
  HistorialDeLaPersona,
  LectorDeRelacionesPorLiquidar,
  NovedadDeFiniquito,
  PendientesDeLaPersona,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';

const SIN_HISTORIAL = {
  recibos: [],
  pagos: [],
  goces: [],
  provisiones: [],
};

/** Por qué una persona todavía no se puede liquidar; vacío si se puede. */
export function motivosDe(pendientes: PendientesDeLaPersona | undefined): string[] {
  if (pendientes === undefined) return ['ordinaria_sin_aprobar'];
  return [
    ...(pendientes.novedades > 0 ? ['novedades_sin_aprobar'] : []),
    ...(pendientes.recibosSinAprobar > 0 ? ['recibos_sin_aprobar'] : []),
    ...(pendientes.ordinariaSinAprobar ? ['ordinaria_sin_aprobar'] : []),
    ...(pendientes.diasSinCompletar > 0 ? ['dias_sin_completar'] : []),
  ];
}

/** Lo propio de una relación, de lo leído para todas. */
export function propioDe(
  { trabajadorId, relacionId }: RelacionPorLiquidar,
  leido: {
    leidos: ReadonlyMap<string, HistorialDeLaPersona>;
    novedades: ReadonlyMap<string, NovedadDeFiniquito[]>;
    descuentos: ReadonlyMap<string, DatosDeDescuentosDelFiniquito>;
    deOtras: ReadonlyMap<string, NovedadDeFiniquito[]>;
  },
): DatosDeLaRelacion {
  return {
    historial: leido.leidos.get(trabajadorId) ?? SIN_HISTORIAL,
    novedades: leido.novedades.get(relacionId) ?? [],
    descuentos: leido.descuentos.get(relacionId),
    aCuentaDeOtras: leido.deOtras.get(relacionId) ?? [],
  };
}

/**
 * Las relaciones de una persona que conservan la antigüedad de otra que se liquida en la misma planilla esperan: sus
 * prestaciones se pagarían dos veces. Se liquidan cuando la primera esté aprobada. `todas` viene en orden de fecha de fin.
 */
export function esperanALaAnterior(
  todas: readonly RelacionPorLiquidar[],
): (PersonaSinRecibo & { relacionId: string })[] {
  return todas.flatMap((relacion, i) => {
    const anterior = todas
      .slice(0, i)
      .find((otra) => otra.trabajadorId === relacion.trabajadorId && otra.fechaDeFin >= relacion.antiguedadDesde);
    if (anterior === undefined) return [];
    const { trabajadorId, relacionId } = relacion;
    return [{ trabajadorId, relacionId, codigo: 'finiquito_relacion_anterior_primero', fecha: anterior.fechaDeFin }];
  });
}

/** Cada novedad de monto va a un solo recibo: el de la primera relación de la persona que terminó en su fecha o después. */
export function novedadesPorRelacion(
  todas: readonly RelacionPorLiquidar[],
  porTrabajador: ReadonlyMap<string, NovedadDeFiniquito[]>,
): Map<string, NovedadDeFiniquito[]> {
  const resultado = new Map<string, NovedadDeFiniquito[]>(todas.map(({ relacionId }) => [relacionId, []]));
  for (const [trabajadorId, novedades] of porTrabajador) {
    const suyas = todas.filter((relacion) => relacion.trabajadorId === trabajadorId);
    for (const novedad of novedades) {
      const destino = suyas.find(({ fechaDeFin }) => fechaDeFin >= novedad.fecha);
      if (destino !== undefined) resultado.get(destino.relacionId)?.push(novedad);
    }
  }
  return resultado;
}

/**
 * Las novedades de la propia planilla que pagan un período cerrado antes de que empezara la relación de su recibo, por la
 * relación que las resta. La línea se queda en su recibo; solo cambia a qué cómputo cuenta (PL-20b). Solo las de las
 * relaciones que se liquidan: las demás no tienen recibo.
 */
export async function aCuentaDeOtras(
  lector: Pick<LectorDeRelacionesPorLiquidar, 'recibenLoPosterior'>,
  porRelacion: ReadonlyMap<string, NovedadDeFiniquito[]>,
  liquidables: readonly RelacionPorLiquidar[],
): Promise<Map<string, NovedadDeFiniquito[]>> {
  const pagos = liquidables.flatMap(({ relacionId }) =>
    (porRelacion.get(relacionId) ?? []).flatMap((novedad) =>
      novedad.periodoDePrestacion ? [{ relacionId, periodo: novedad.periodoDePrestacion, novedad }] : [],
    ),
  );
  const reciben = await lector.recibenLoPosterior(pagos);
  const resultado = new Map<string, NovedadDeFiniquito[]>();
  pagos.forEach(({ novedad }, i) => {
    const recibe = reciben[i];
    if (recibe) resultado.set(recibe, [...(resultado.get(recibe) ?? []), novedad]);
  });
  return resultado;
}

/** Lo propio de cada relación, por su id. */
export type DatosPorRelacion = ReadonlyMap<string, DatosDeLaRelacion>;

/** Los descuentos de los recibos que la persona tiene después de esta relación, en la misma planilla. */
const posterioresDe = (
  relacion: RelacionPorLiquidar,
  lista: readonly RelacionPorLiquidar[],
  propios: DatosPorRelacion,
): (DatosDeDescuentosDelFiniquito | undefined)[] =>
  lista
    .slice(lista.indexOf(relacion) + 1)
    .filter((otra) => otra.trabajadorId === relacion.trabajadorId)
    .map((otra) => propios.get(otra.relacionId)?.descuentos);

/**
 * Liquida las relaciones en orden de fecha de fin: cada recibo ve lo que tomaron de sus descuentos los anteriores de la
 * misma persona, y el saldo sin cubrir se avisa solo en el último.
 */
export function liquidarEnOrden(
  liquidables: readonly RelacionPorLiquidar[],
  datos: { contexto: ContextoDeLiquidacion; propios: DatosPorRelacion },
): ReciboDeLaPersona[] {
  const anteriores = new Map<string, ReciboAnterior[]>();
  return liquidables.map((relacion) => {
    const { trabajadorId, relacionId, fechaDeFin } = relacion;
    const propio = datos.propios.get(relacionId)!;
    const previos = anteriores.get(trabajadorId) ?? [];
    const descuentos = propio.descuentos && descontandoLoAnterior(propio.descuentos, previos);
    const liquidado = liquidarLaRelacion(relacion, { contexto: datos.contexto, propios: { ...propio, descuentos } });
    anteriores.set(trabajadorId, [...previos, { fechaDeFin, lineas: liquidado.recibo.lineas }]);
    const avisos = sinSaldosQueSiguen(liquidado.recibo.avisos, posterioresDe(relacion, liquidables, datos.propios));
    return { ...liquidado, recibo: { ...liquidado.recibo, avisos } };
  });
}
