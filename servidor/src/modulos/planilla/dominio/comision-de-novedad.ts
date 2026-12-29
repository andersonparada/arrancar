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
