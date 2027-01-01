import type { Fraccion } from '../dominio/calculo/fraccion.js';
import { CONCEPTO_DE_COMPLEMENTO_DE_VACACIONES } from '../dominio/vacaciones/complemento-del-goce.js';
import type { ComplementoDeUnGoce } from './complementos-del-finiquito.js';
import {
  avisosDeComplementos,
  devengadoDeComplementos,
  lineasDeComplementos,
  novedadesTomadas,
} from './complementos-en-el-recibo.js';
import { personaDe } from './persona-del-finiquito.js';
import { calcularFiniquito } from '../dominio/calculo/finiquito/finiquito.js';
import { fechasDeNovedades } from '../dominio/calculo/orden-de-descuentos.js';
import {
  claveDeConcepto,
  lineaDeComputo,
  lineaDeNovedadDeMonto,
  reciboDeFiniquito,
} from '../dominio/calculo/finiquito/recibo-de-finiquito.js';
import { devengadoDelAsueto } from '../dominio/calculo/finiquito/comisiones-del-finiquito.js';
import { SEPTIMO_DE_COMISION } from '../dominio/calculo/comision.js';
import type { DatosDeCuotasDeFiniquito } from '../dominio/calculo/finiquito/cuotas-de-finiquito.js';
import type { AsuetoDelFiniquito } from './asueto-de-comision-del-finiquito.js';
import { avisosDeComisionDelFiniquito, comisionesDe } from './comisiones-de-la-liquidacion.js';
import type { ComputoDeFiniquito, EntradaDeFiniquito } from '../dominio/calculo/finiquito/tipos.js';
import type { DatosDeDescuentosDelFiniquito } from '../dominio/calculo/finiquito/tipos-de-descuentos.js';
import type { ConceptoDeCalculo } from '../dominio/calculo/entrada.js';
import { ConceptoDeSistemaFaltante, ConceptoSinCalcular } from '../dominio/calculo/errores-de-calculo.js';
import type { AvisoDeRecibo, LineaCalculada } from '../dominio/calculo/salida.js';
import {
  avisosDeLaPrestacionPorCondicion,
  avisosDeLaRelacion,
  avisosDelIsrDelFiniquito,
} from './avisos-de-la-liquidacion.js';
import { entradaDeFiniquito, type CifrasLeidasParaElFiniquito } from './armador-de-finiquito.js';
import type { ReciboDeLaPersona } from './calculados.js';
import type {
  HistorialDeLaPersona,
  NovedadDeFiniquito,
  PoliticaDeFiniquito,
  RelacionPorLiquidar,
} from './puertos/puertos-de-finiquito.js';

/** Lo que se necesita para liquidar a cualquiera de las relaciones de la planilla. */
export interface ContextoDeLiquidacion {
  politica: PoliticaDeFiniquito;
  cifras: CifrasLeidasParaElFiniquito;
  catalogo: readonly ConceptoDeCalculo[];
  /** La empresa y los porcentajes del IGSS con que se calculan las cuotas de lo que cotiza. */
  cuotas: Pick<DatosDeCuotasDeFiniquito, 'empresa' | 'parametros'>;
}

/** Lo propio de una relación: su historial y las novedades de monto que esperan. */
export interface DatosDeLaRelacion {
  historial: HistorialDeLaPersona;
  novedades: readonly NovedadDeFiniquito[];
  /** Las del recibo de otra relación que se restan en esta (`aCuentaDeOtras`): no dan línea aquí. */
  aCuentaDeOtras?: readonly NovedadDeFiniquito[];
  /** Los descuentos programados que entran en esta relación (PL-8f); sin ellos solo rigen las novedades. */
  descuentos?: DatosDeDescuentosDelFiniquito | undefined;
  /** El mínimo diario de la persona a su fecha de fin: las vacaciones no se pagan por debajo. */
  pisoDeVacaciones?: Fraccion | null;
  /** El asueto de las comisiones anotadas y lo que hay que decir de él (PL-COM-d). */
  asueto?: AsuetoDelFiniquito | undefined;
  /** Lo que falta a los goces «con su sueldo» que nadie completó (PL-COM-e). */
  complementos?: readonly ComplementoDeUnGoce[];
}

function conceptoDeSistema(catalogo: readonly ConceptoDeCalculo[], clave: string): ConceptoDeCalculo {
  const concepto = catalogo.find(({ claveDeSistema }) => claveDeSistema === clave);
  if (concepto === undefined) throw new ConceptoDeSistemaFaltante(clave);
  return concepto;
}

/** Las líneas de unas novedades de monto. */
export function lineasDeNovedades(
  novedades: readonly NovedadDeFiniquito[],
  catalogo: readonly ConceptoDeCalculo[],
): LineaCalculada[] {
  return novedades.map((novedad) => {
    const concepto = catalogo.find(({ id }) => id === novedad.conceptoId);
    if (concepto === undefined) throw new ConceptoSinCalcular(novedad.conceptoId ?? 'sin concepto');
    return lineaDeNovedadDeMonto(novedad, concepto);
  });
}

/** Las comisiones anotadas, con las líneas y el concepto del catálogo. */
const comisionesAnotadas = (
  relacion: RelacionPorLiquidar,
  { novedades, contexto }: { novedades: readonly NovedadDeFiniquito[]; contexto: ContextoDeLaEntrada },
) =>
  comisionesDe(relacion, {
    novedades,
    contexto,
    lineasDe: (suyas) => lineasDeNovedades(suyas, contexto.catalogo),
    concepto: () => conceptoDeSistema(contexto.catalogo, SEPTIMO_DE_COMISION),
  });

type ContextoDeLaEntrada = Pick<ContextoDeLiquidacion, 'catalogo' | 'politica' | 'cifras'>;

/** Las novedades de monto de la relación que entran en su recibo: hasta la fecha de fin. */
const delRecibo = (novedades: readonly NovedadDeFiniquito[], fechaDeFin: string) =>
  novedades.filter(({ fecha }) => fecha <= fechaDeFin);

/**
 * Una novedad de monto de aguinaldo o Bono 14 de un período es un pago a cuenta de ese período: el cómputo paga solo lo
 * que falte, así no se paga dos veces (§23.4.3).
 */
function pagosPorNovedades(
  novedades: readonly NovedadDeFiniquito[],
  datos: { catalogo: readonly ConceptoDeCalculo[]; fechaDeFin: string },
): HistorialDeLaPersona['pagos'] {
  return lineasDeNovedades(novedades, datos.catalogo).flatMap((linea) => {
    const { naturaleza, periodoDePrestacion: periodo } = linea;
    if ((naturaleza !== 'aguinaldo' && naturaleza !== 'bono_14') || !periodo) return [];
    return [{ prestacion: naturaleza, periodo, monto: linea.monto, hasta: datos.fechaDeFin }];
  });
}

/** Una línea por cada cómputo con monto. */
const lineasDeLosComputos = (computos: ComputoDeFiniquito[], catalogo: ContextoDeLiquidacion['catalogo']) =>
  computos
    .filter(({ monto }) => monto > 0)
    .map((computo) => lineaDeComputo(computo, conceptoDeSistema(catalogo, claveDeConcepto(computo))));

/** Lo que las comisiones, su asueto y los complementos suman a los promedios, cada uno en sus fechas. */
function devengadoEnElFiniquito(
  relacion: RelacionPorLiquidar,
  {
    propios,
    contexto,
  }: {
    propios: Pick<DatosDeLaRelacion, 'novedades' | 'asueto' | 'complementos'>;
    contexto: ContextoDeLaEntrada;
  },
) {
  const { relacionId } = relacion;
  return [
    ...comisionesAnotadas(relacion, { novedades: propios.novedades, contexto }).devengado,
    ...devengadoDelAsueto(propios.asueto?.lineas ?? [], relacionId),
    ...devengadoDeComplementos(propios.complementos ?? [], relacionId),
  ];
}

/**
 * La entrada del cálculo: el historial con lo que las novedades de monto ya pagaron a cuenta de cada período. La usa
 * también la aprobación, para volver a leer lo pagado con la misma cuenta (PL-20b).
 */
export function entradaDeLaRelacion(
  relacion: RelacionPorLiquidar,
  datos: {
    contexto: ContextoDeLaEntrada;
    propios: Pick<
      DatosDeLaRelacion,
      'historial' | 'novedades' | 'aCuentaDeOtras' | 'pisoDeVacaciones' | 'asueto' | 'complementos'
    >;
  },
) {
  const { contexto, propios } = datos;
  const delCatalogo = { catalogo: contexto.catalogo, fechaDeFin: relacion.fechaDeFin };
  const suyas = delRecibo(propios.novedades, relacion.fechaDeFin);
  const aCuenta = pagosPorNovedades([...suyas, ...(propios.aCuentaDeOtras ?? [])], delCatalogo);
  const entrada = entradaDeFiniquito(relacion, {
    historial: { ...propios.historial, pagos: [...propios.historial.pagos, ...aCuenta] },
    politica: contexto.politica,
    cifras: contexto.cifras,
  });
  const devengado = devengadoEnElFiniquito(relacion, { propios, contexto });
  const conLoDelFiniquito = devengado.length === 0 ? entrada : { ...entrada, delFiniquito: devengado };
  const { pisoDeVacaciones } = propios;
  return pisoDeVacaciones ? { ...conLoDelFiniquito, pisoDeVacaciones } : conLoDelFiniquito;
}

/** Los avisos del recibo que no salen del cálculo: de la relación, del ISR, de la condición y de las comisiones. */
function avisosDelRecibo(
  relacion: RelacionPorLiquidar,
  datos: {
    contexto: ContextoDeLiquidacion;
    computos: readonly ComputoDeFiniquito[];
    entrada: EntradaDeFiniquito;
    anotadas: ReturnType<typeof comisionesAnotadas>;
  },
): AvisoDeRecibo[] {
  const { contexto, computos, entrada, anotadas } = datos;
  return [
    ...avisosDeLaRelacion(relacion, contexto.politica),
    ...avisosDelIsrDelFiniquito(relacion, computos),
    ...avisosDeLaPrestacionPorCondicion(relacion, computos),
    ...avisosDeComisionDelFiniquito(relacion, { entrada, anotadas }),
  ];
}

/** Las líneas del recibo: los cómputos, las novedades de monto y lo que suman las comisiones y las vacaciones. */
function lineasDelFiniquito(
  relacion: RelacionPorLiquidar,
  datos: {
    catalogo: ContextoDeLiquidacion['catalogo'];
    propios: DatosDeLaRelacion;
    computos: ComputoDeFiniquito[];
    sextas: LineaCalculada[];
  },
): LineaCalculada[] {
  const { catalogo, propios, computos, sextas } = datos;
  const complemento = () => conceptoDeSistema(catalogo, CONCEPTO_DE_COMPLEMENTO_DE_VACACIONES);
  return [
    ...lineasDeLosComputos(computos, catalogo),
    ...lineasDeNovedades(delRecibo(propios.novedades, relacion.fechaDeFin), catalogo),
    ...sextas,
    ...(propios.asueto?.lineas ?? []),
    ...lineasDeComplementos(propios.complementos ?? [], complemento),
  ];
}

/**
 * El recibo de finiquito de una relación (§23.4.3): una línea por cada cómputo con monto, las novedades de monto que la
 * empresa agregó, los complementos de vacaciones pendientes, las cuotas de lo que cotiza y los avisos. Sin bonificación
 * ni provisiones: la relación terminó.
 * @throws ConceptoDeSistemaFaltante si falta el concepto de aguinaldo, Bono 14 o vacaciones compensadas.
 */
export function liquidarLaRelacion(
  relacion: RelacionPorLiquidar,
  datos: { contexto: ContextoDeLiquidacion; propios: DatosDeLaRelacion },
): ReciboDeLaPersona {
  const { contexto, propios } = datos;
  const entrada = entradaDeLaRelacion(relacion, datos);
  const { computos, avisos } = calcularFiniquito(entrada);
  const anotadas = comisionesAnotadas(relacion, { novedades: propios.novedades, contexto });
  const recibo = reciboDeFiniquito({
    cuotas: { ...contexto.cuotas, afiliadoIgss: relacion.afiliadoIgss, conceptos: contexto.catalogo },
    lineas: lineasDelFiniquito(relacion, { catalogo: contexto.catalogo, propios, computos, sextas: anotadas.sextas }),
    ...(propios.descuentos && {
      descuentos: { ...propios.descuentos, fechaDeNovedad: fechasDeNovedades(propios.novedades) },
    }),
    avisos: [
      ...avisos,
      ...avisosDelRecibo(relacion, { contexto, computos, entrada, anotadas }),
      ...(propios.asueto?.avisos ?? []),
      ...avisosDeComplementos(propios.complementos ?? []),
    ],
  });
  const persona = personaDe(relacion, propios.novedades);
  const periodo = { desde: relacion.fechaDeFin, hasta: relacion.fechaDeFin };
  return { persona, recibo, computos, periodo, ...novedadesTomadas(persona, propios.complementos ?? []) };
}
