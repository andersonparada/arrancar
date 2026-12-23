import type { CompraDelCosto, HallazgoDeSalida } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import type { LineaPlanificada, PartidaPlanificada } from '../plan-de-hecho.js';
import { RECURSO_DE_CLASIFICACION_DE_COSTOS, type HistoriaPedida } from '../salidas-de-la-puente.js';
import { glosaDe } from './glosas.js';
import { RECURSO_DE_DOCUMENTOS_DE_COMPRA } from './libro-de-compras-registrado.js';
import { RECUPERACION_DE_COSTOS } from './recuperacion-de-costos.js';

export type Lado = 'debe' | 'haber';

export const contrario = (lado: Lado): Lado => (lado === 'debe' ? 'haber' : 'debe');

export const enElLado = (lado: Lado, monto: number) =>
  lado === 'debe' ? { debe: monto, haber: 0 } : { debe: 0, haber: monto };

export const origenDeLaClasificacion = (clave: string) => ({
  modulo: RECURSO_DE_CLASIFICACION_DE_COSTOS,
  documentoId: clave,
});

export const origenDeLaCompra = ({ documentoId }: Pick<CompraDelCosto, 'documentoId'>) => ({
  modulo: RECURSO_DE_DOCUMENTOS_DE_COMPRA,
  documentoId,
});

/** El lado que va a resultados al sacar la compra de la puente: el Debe, y en una nota de crédito, el Haber. */
export const ladoDeResultados = ({ esNotaDeCredito }: CompraDelCosto): Lado => (esNotaDeCredito ? 'haber' : 'debe');

const puente = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'puente_compras_de_activos',
  ...enElLado(lado, monto),
});

const transitoria = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'apertura_por_regularizar',
  ...enElLado(lado, monto),
});

const ajustes = (lado: Lado, monto: number): LineaPlanificada => ({
  rol: 'ajustes_de_ejercicios_anteriores',
  ...enElLado(lado, monto),
});

/** El gasto del concepto y, aparte, el IVA no acreditable (sin enlace propio, al mismo gasto). */
function lineasDeGasto(
  compra: Pick<CompraDelCosto, 'costoCentavos' | 'ivaNoAcreditableCentavos'>,
  concepto: string | null,
  lado: Lado,
): LineaPlanificada[] {
  const gasto = { rol: 'gasto_por_concepto', llave: concepto } as const;
  const { costoCentavos, ivaNoAcreditableCentavos: iva } = compra;
  return [
    { ...gasto, ...enElLado(lado, costoCentavos - iva) },
    { rol: 'iva_no_acreditable', alternativa: gasto, ...enElLado(lado, iva) },
  ];
}

/** El Debe va primero. */
const partidaDe = (lado: Lado, principales: LineaPlanificada[], otra: LineaPlanificada): LineaPlanificada[] =>
  lado === 'debe' ? [...principales, otra] : [otra, ...principales];

export interface SalidaDeCompra {
  compra: CompraDelCosto;
  fecha: string;
  glosa: string;
  concepto: string | null;
  /** «Ya está en los saldos iniciales»: a la transitoria, sea cual sea el ejercicio. */
  aSaldosIniciales: boolean;
  /** Cuándo se hizo de verdad, si no es cuando ocurrió el evento. */
  momento: string | null;
  clave: string;
  vuelta: HallazgoDeSalida;
}

/** La partida que saca de la puente el costo de una línea descartada o llevada a un bien de control. */
export function partidaDeSalida(salida: SalidaDeCompra): Omit<PartidaPlanificada, 'origen'> {
  const { compra, fecha, concepto, aSaldosIniciales, momento, clave, vuelta } = salida;
  const lado = ladoDeResultados(compra);
  const monto = compra.costoCentavos;
  const aLaTransitoria = [transitoria(lado, monto)];
  const principales = aSaldosIniciales ? aLaTransitoria : lineasDeGasto(compra, concepto, lado);
  return {
    fechaDelHecho: fecha,
    glosa: salida.glosa,
    lineas: partidaDe(lado, principales, puente(contrario(lado), monto)),
    salidaDePuente: { clave, vuelta },
    segunElOrigen: {
      origen: origenDeLaCompra(compra),
      lado,
      decideLaFecha: { momento },
      ...(aSaldosIniciales ? {} : { historia: historiaDe(compra) }),
      ejercicioAnterior: aLaTransitoria,
      recogidoPorLaApertura: aLaTransitoria,
    },
  };
}

const historiaDe = (compra: CompraDelCosto) => ({
  lineaId: compra.lineaId,
  montoCentavos: compra.costoCentavos,
  ivaNoAcreditableCentavos: compra.ivaNoAcreditableCentavos,
  esNota: compra.esNotaDeCredito,
  emisionDeLaFactura: compra.emisionDeLaFacturaAfectada,
});

/**
 * La nota de crédito sin marca aplicada a un activo rebajó el gasto, no la puente: con esta partida deja la puente en
 * cero. Va a lo que la nota abonó; de otro ejercicio, a ajustes; y si la recogió la apertura, a la transitoria.
 */
export function partidaDeNotaSinMarca(
  compra: CompraDelCosto,
  { fecha, clave }: { fecha: string; clave: string },
): PartidaPlanificada {
  const monto = compra.costoCentavos;
  return {
    fechaDelHecho: fecha,
    glosa: glosaDe('Nota de crédito aplicada a un activo'),
    origen: origenDeLaClasificacion(clave),
    lineas: [...lineasDeGasto(compra, compra.conceptoDeCompraId, 'debe'), puente('haber', monto)],
    segunElOrigen: {
      origen: origenDeLaCompra(compra),
      lado: 'debe',
      siElOrigenAbono: { ...RECUPERACION_DE_COSTOS, lineas: [{ ...RECUPERACION_DE_COSTOS, debe: monto, haber: 0 }] },
      ejercicioAnterior: [ajustes('debe', monto)],
      recogidoPorLaApertura: [transitoria('debe', monto)],
    },
  };
}

export interface VueltaDeCompra {
  compra: CompraDelCosto;
  fecha: string;
  glosa: string;
  clave: string;
  salida: HallazgoDeSalida;
  origen: PartidaPlanificada['origen'];
}

/** Deshacer la salida de una línea descartada o de un bien de control. */
export function partidaDeVuelta(vuelta: VueltaDeCompra): PartidaPlanificada {
  const { compra, fecha, glosa, clave, salida, origen } = vuelta;
  const lado = ladoDeResultados(compra);
  const monto = compra.costoCentavos;
  return {
    fechaDelHecho: fecha,
    glosa,
    origen,
    lineas: [],
    inversaDe: {
      origen,
      salida,
      clave,
      compra: { documentoId: compra.documentoId, lineaId: compra.lineaId, esNota: compra.esNotaDeCredito },
      decideLaFecha: true,
      lado,
      sinPartida: partidaDe(contrario(lado), [transitoria(contrario(lado), monto)], puente(lado, monto)),
    },
  };
}

/**
 * Deshacer la partida de una nota sin marca: sigue la regla de fechas de siempre. Si quedó antes del inicio, la apertura
 * trae el activo ya rebajado sin nada en la puente, y la vuelta deja el importe en la transitoria.
 */
export function vueltaDeNotaSinMarca(
  compra: CompraDelCosto,
  { fecha, clave, salida }: { fecha: string; clave: string; salida: HallazgoDeSalida },
): PartidaPlanificada {
  const origen = origenDeLaClasificacion(clave);
  const deLaCompra = { documentoId: compra.documentoId, lineaId: compra.lineaId, esNota: false };
  const monto = compra.costoCentavos;
  return {
    fechaDelHecho: fecha,
    glosa: glosaDe('Nota de crédito quitada de un activo'),
    origen,
    lineas: [],
    inversaDe: {
      origen,
      salida,
      clave,
      compra: deLaCompra,
      decideLaFecha: false,
      lado: 'debe',
      sinPartida: [puente('debe', monto), transitoria('haber', monto)],
    },
  };
}

/**
 * Las líneas de resultados y de ajustes de una salida de otro ejercicio, según la historia de la línea: los ajustes van
 * siempre de últimos. `concepto` es el del gasto; el IVA no acreditable se separa solo de la parte que va a él.
 */
export function lineasRepartidas(
  pedida: HistoriaPedida,
  reparto: { resultados: number; ajustes: number },
  concepto: string | null,
): LineaPlanificada[] {
  const { montoCentavos, ivaNoAcreditableCentavos, esNota } = pedida;
  const lado: Lado = esNota ? 'haber' : 'debe';
  const resultados = Math.abs(reparto.resultados);
  const iva = Math.round((ivaNoAcreditableCentavos * resultados) / montoCentavos);
  const enResultados = esNota
    ? [{ ...RECUPERACION_DE_COSTOS, ...enElLado(lado, resultados) }]
    : lineasDeGasto({ costoCentavos: resultados, ivaNoAcreditableCentavos: iva }, concepto, lado);
  return [...enResultados, ajustes(lado, Math.abs(reparto.ajustes))];
}
