/**
 * Medir otra vez lo que está en disputa al consultar y al pagar (`docs/modulos/diseno-planilla.md` §43.5), con la foto que
 * guardó el recibo y las órdenes registradas hoy. Entre lo que cada orden pidió al calcular y lo que pide hoy se toma la
 * peor cifra: el máximo de las otras y el mínimo de la que se mide.
 */
import { baseDelEmbargo, type MargenDelRecibo } from './base-de-embargo.js';
import type { ContextoDeEmbargos } from './contexto-de-embargos.js';
import { disputaDeLaOrden } from './disputa-de-embargos.js';
import type { ConceptoDeCalculo, DescuentoDeCalculo } from './entrada.js';
import { FuentesDelFiniquito } from './finiquito/fuentes-del-finiquito.js';
import { esAlimentosVigentes, fechaDeLaOrden } from './orden-de-embargos.js';
import type { DatosDeLaMedicion, MotivoSinMedir, OrdenParaMedir } from './orden-para-medir.js';
import { pedidoDel } from './pedido-en-la-liquidacion.js';

/** El recibo cuya retención se mide otra vez. */
export interface ReciboMedido {
  datos: DatosDeLaMedicion;
  periodo: { desde: string; hasta: string };
  enLaLiquidacion: boolean;
}

/** Unos alimentos posteriores puestos delante de todo: con su cuota o tomando hasta el límite (atrasos). */
export interface Forzada {
  descuentoId: string;
  alLimite: boolean;
}

export interface PedidoDeMedicion {
  /** Las órdenes de la persona como están hoy. */
  ordenes: readonly OrdenParaMedir[];
  descuentoId: string;
  monto: number;
  forzadas?: readonly Forzada[];
  /** La duda que frenaba la línea ya se aclaró: rige solo lo que se pide hoy. */
  soloHoy?: boolean;
  /** Lo retenido tras el cese: la orden que se mide pide lo que pidió al calcular, no lo que le queda hoy. */
  propiaComoAlCalcular?: boolean;
  /** Lo que la orden que se mide ya había retenido en el mes antes del recibo (tope por mes). */
  delMes?: number;
}

/** Ningún sueldo llega a esto: pedirlo es tomar todo lo que el límite de la ley deje. */
const HASTA_EL_LIMITE = 100_000_000_000;
export const CONCEPTO_DE_LA_MEDICION = 'medicion';
const CONCEPTO = CONCEPTO_DE_LA_MEDICION;

export function contextoDe({ datos, periodo, enLaLiquidacion }: ReciboMedido): ContextoDeEmbargos {
  const embargos = { ...(datos.reglas as ContextoDeEmbargos['entrada']['configuracion']['embargos']) };
  const concepto = { id: CONCEPTO, codigo: CONCEPTO, tipo: 'descuento', afectaciones: {} } as ConceptoDeCalculo;
  return {
    entrada: {
      periodo,
      complementaria: false,
      minimoDiario: null,
      descuentos: [],
      parametros: datos.parametros as ContextoDeEmbargos['entrada']['parametros'],
      configuracion: { embargos: { ...embargos, fueraDeLoPermitido: false } },
    },
    conceptoPorId: new Map([[CONCEPTO, concepto]]),
    pisoFijo: datos.piso,
    enLaLiquidacion,
    ...(datos.fuentes ? { fuentes: FuentesDelFiniquito.desde(datos.fuentes as never) } : {}),
  };
}

export const margenDe = ({ datos }: ReciboMedido): MargenDelRecibo => ({
  ...datos.margen,
  lineas: [],
  retenido: 0,
  basesGuardadas: datos.bases,
});

/**
 * La orden pidiendo una cifra ya resuelta: así la mide el mismo motor que la calculó. En un finiquito la pide como monto
 * ordenado, porque allí el motor no mira la cuota.
 */
export const pidiendo = (
  orden: DescuentoDeCalculo,
  monto: number,
  periodo: ReciboMedido['periodo'],
): DescuentoDeCalculo => ({
  ...orden,
  conceptoId: CONCEPTO,
  forma: 'cuota',
  cuota: monto,
  porcentaje: null,
  enLaLiquidacion: 'monto_ordenado',
  montoEnLaLiquidacion: monto,
  saldo: null,
  descontadoEnElMes: 0,
  fechaDeInicio: monto > 0 && orden.fechaDeInicio > periodo.hasta ? periodo.desde : orden.fechaDeInicio,
});

interface Medida {
  recibo: ReciboMedido;
  contexto: ContextoDeEmbargos;
  margen: MargenDelRecibo;
  pedido: PedidoDeMedicion;
}

/** Lo que la orden pide hoy. De la que se mide y de las forzadas, lo que ordena: sin lo que tomaron otras planillas. */
function pideHoy({ recibo, contexto, margen }: Medida, orden: DescuentoDeCalculo, loQueOrdena: boolean): number {
  if (orden.fechaDeInicio > recibo.periodo.hasta) return 0;
  const vista = loQueOrdena ? { ...orden, saldo: null } : orden;
  const enElFiniquito = { ...contexto, enLaLiquidacion: recibo.enLaLiquidacion };
  return pedidoDel(enElFiniquito, vista, baseDelEmbargo(vista, margen));
}

/** La de unos alimentos forzados: su cuota como si ya rigieran o, por los atrasos, todo lo que la ley deje. */
function cifraForzada(medida: Medida, version: DescuentoDeCalculo, { alLimite }: Forzada): number {
  if (alLimite) return HASTA_EL_LIMITE;
  return pideHoy(medida, { ...version, fechaDeInicio: medida.recibo.periodo.desde, descontadoEnElMes: 0 }, true);
}

const cifraPropia = ({ propiaComoAlCalcular }: PedidoDeMedicion, antes: number, hoy: number): number =>
  propiaComoAlCalcular === true ? antes : Math.min(antes, hoy);

/** La orden que se mide, con lo que ya había retenido en el mes. */
const conLoDelMes = (orden: DescuentoDeCalculo, { descuentoId, delMes = 0 }: PedidoDeMedicion): DescuentoDeCalculo =>
  orden.id === descuentoId ? { ...orden, descontadoEnElMes: delMes } : orden;

function cifraDe(medida: Medida, version: DescuentoDeCalculo, id: string): number {
  const { recibo, pedido } = medida;
  const forzada = pedido.forzadas?.find(({ descuentoId }) => descuentoId === id);
  if (forzada) return cifraForzada(medida, version, forzada);
  const propia = id === pedido.descuentoId;
  const hoy = pideHoy(medida, conLoDelMes(version, pedido), propia);
  const antes = recibo.datos.ordenes.find((orden) => orden.descuentoId === id)?.pidio;
  if (antes === undefined || pedido.soloHoy === true) return hoy;
  return propia ? cifraPropia(pedido, antes, hoy) : Math.max(antes, hoy);
}

function conSusCifras(medida: Medida, orden: OrdenParaMedir): OrdenParaMedir {
  const { id } = orden.descuento;
  const poner = (version: DescuentoDeCalculo) => pidiendo(version, cifraDe(medida, version, id), medida.recibo.periodo);
  return { ...orden, descuento: poner(orden.descuento), pediria: orden.pediria && poner(orden.pediria) };
}

/**
 * Entre alimentos de fechas distintas y ya confirmadas no se frena (§43.5): unos que aparecieron después de calcular, con
 * su fecha confirmada y distinta, no cuentan contra los que se miden.
 */
function sinOtrosAlimentosConfirmados({ recibo, pedido }: Medida): readonly OrdenParaMedir[] {
  const propia = pedido.ordenes.find(({ descuento }) => descuento.id === pedido.descuentoId)?.descuento;
  if (propia === undefined || !esAlimentosVigentes(propia)) return pedido.ordenes;
  const antes = new Set(recibo.datos.ordenes.map(({ descuentoId }) => descuentoId));
  return pedido.ordenes.filter(
    ({ descuento, sinLugar, otrasFechas }) =>
      antes.has(descuento.id) ||
      sinLugar ||
      otrasFechas.length > 1 ||
      !esAlimentosVigentes(descuento) ||
      fechaDeLaOrden(descuento) === fechaDeLaOrden(propia),
  );
}

/** Las que cuentan como presentes: las que corrieron en el recibo, las nuevas que ya regían y las forzadas. */
function correnEn({ recibo, pedido }: Medida): ReadonlySet<string> {
  const antes = new Map(recibo.datos.ordenes.map((orden) => [orden.descuentoId, orden.corrio]));
  const nuevas = pedido.ordenes
    .map(({ descuento }) => descuento)
    .filter(({ id, fechaDeInicio }) => !antes.has(id) && fechaDeInicio <= recibo.periodo.hasta);
  return new Set([
    ...[...antes].filter(([, corrio]) => corrio).map(([id]) => id),
    ...nuevas.map(({ id }) => id),
    ...(pedido.forzadas ?? []).map(({ descuentoId }) => descuentoId),
  ]);
}

/** Cuánto de lo retenido por una orden en ese recibo está en disputa con las órdenes de hoy. */
export function medirAlPagar(
  recibo: ReciboMedido,
  pedido: PedidoDeMedicion,
): { enDisputa: number; sinMedir: MotivoSinMedir | null } {
  const medida: Medida = { recibo, contexto: contextoDe(recibo), margen: margenDe(recibo), pedido };
  const ordenes = sinOtrosAlimentosConfirmados(medida).map((orden) => conSusCifras(medida, orden));
  return disputaDeLaOrden(medida.contexto, {
    margen: medida.margen,
    ordenes,
    corren: correnEn(medida),
    id: pedido.descuentoId,
    monto: pedido.monto,
  });
}
