import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { DatosDeNovedad } from './datos-de-novedad.js';
import { ConceptoNoSirveParaLaNovedad, NovedadInvalida } from './errores-de-novedad.js';

export const COMISION_POR = ['venta', 'cobro'] as const;

/**
 * Lo que sustenta una comisión (PL-COM): lo ganado antes de devoluciones, lo devuelto, el mes en que se ganó y si se
 * gana al vender o al cobrar. Lo que se paga (el monto de la novedad) es lo ganado menos lo devuelto.
 */
export interface DetalleDeComision {
  bruta: string;
  devoluciones: string;
  /** El contrato dice que se paga sobre ventas netas de devoluciones; sin eso no se restan (CT art. 88). */
  netaPorContrato: boolean;
  /** `AAAA-MM`. */
  ganadaEn: string | null;
  /** Los días en que se ganó (PL-COM-d): las anotaciones viejas no los traen y valen por su mes. */
  ganadaDesde?: string | null;
  ganadaHasta?: string | null;
  /** Los días trabajados en ese tiempo, de quien no los anota: de ellos sale su asueto. */
  diasTrabajados?: string | null;
  por: (typeof COMISION_POR)[number];
}

const MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const MES = /^\d{4}-(0[1-9]|1[0-2])$/;

function centavos(texto: string, campo: string): number {
  if (!MONTO.test(texto.trim())) throw new NovedadInvalida(`Escriba "${campo}" con hasta dos decimales.`);
  return aCentavos(texto);
}

/** Lo que se paga, en centavos. @throws NovedadInvalida */
function neta({ bruta, devoluciones, netaPorContrato }: DetalleDeComision): number {
  const ganado = centavos(bruta, 'Comisión antes de devoluciones');
  const devuelto = centavos(devoluciones, 'Devoluciones');
  if (devuelto > 0 && !netaPorContrato) {
    throw new NovedadInvalida(
      'Las devoluciones solo se restan si el contrato dice que la comisión se paga sobre ventas netas. Marque esa casilla o deje las devoluciones en cero.',
    );
  }
  if (ganado <= devuelto) {
    throw new NovedadInvalida(
      'Las devoluciones se llevan toda la comisión: no anote pago este mes y reste lo que falte de la comisión siguiente. Nunca se descuentan del sueldo ni del mínimo.',
    );
  }
  return ganado - devuelto;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DIAS = /^\d{1,3}(\.\d{1,2})?$/;

/** Los días del período en que se ganó; con un solo mes, los de ese mes. */
function diasDelTiempoGanado({ ganadaDesde, ganadaHasta }: DetalleDeComision): number {
  if (!ganadaDesde || !ganadaHasta) return 31;
  return (Date.parse(ganadaHasta) - Date.parse(ganadaDesde)) / 86_400_000 + 1;
}

const esFecha = (texto: string | null | undefined): boolean =>
  Boolean(texto) && FECHA.test(texto!) && !Number.isNaN(Date.parse(texto!));

/** @throws NovedadInvalida si solo dice un extremo, no son fechas o van al revés. */
function exigirFechasDeLoGanado({ ganadaDesde: desde, ganadaHasta: hasta }: DetalleDeComision): void {
  if (!desde && !hasta) return;
  if (!esFecha(desde) || !esFecha(hasta) || desde! > hasta!) {
    throw new NovedadInvalida('Escriba desde y hasta qué día se ganó la comisión.');
  }
}

/** @throws NovedadInvalida si los días en que se ganó o los trabajados no se entienden. */
function exigirCuandoSeGano(detalle: DetalleDeComision): void {
  exigirFechasDeLoGanado(detalle);
  const dias = detalle.diasTrabajados;
  if (!dias) return;
  if (!DIAS.test(dias) || Number(dias) <= 0 || Number(dias) > diasDelTiempoGanado(detalle)) {
    throw new NovedadInvalida('Los días trabajados deben ser más de cero y no pasar de los días en que se ganó.');
  }
}

/**
 * La novedad con su monto ya calculado cuando trae el detalle de una comisión; sin detalle, tal cual.
 * @throws NovedadInvalida si el detalle no cumple o no es un monto.
 */
export function conMontoDeLaComision(datos: DatosDeNovedad): DatosDeNovedad {
  const detalle = datos.comision ?? null;
  if (detalle === null) return datos;
  if (datos.clase !== 'monto') throw new NovedadInvalida('Solo un monto lleva el detalle de una comisión.');
  if (detalle.ganadaEn !== null && !MES.test(detalle.ganadaEn)) {
    throw new NovedadInvalida('Escriba el mes en que se ganó la comisión (AAAA-MM).');
  }
  exigirCuandoSeGano(detalle);
  const bruta = deCentavos(centavos(detalle.bruta, 'Comisión antes de devoluciones'));
  const devoluciones = deCentavos(centavos(detalle.devoluciones, 'Devoluciones'));
  return { ...datos, monto: deCentavos(neta(detalle)), comision: { ...detalle, bruta, devoluciones } };
}

/** El detalle es solo de un concepto de comisión. @throws ConceptoNoSirveParaLaNovedad */
export function exigirConceptoDeComision(datos: DatosDeNovedad, naturaleza: string | undefined): void {
  if (datos.comision && naturaleza !== 'comision') {
    throw new ConceptoNoSirveParaLaNovedad('El detalle de la comisión es solo de un concepto de comisión.');
  }
}
