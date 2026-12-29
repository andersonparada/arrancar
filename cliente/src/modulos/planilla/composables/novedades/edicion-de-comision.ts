import { sinMiles } from '@/modulos/core/utilidades/numero-escrito';
import type { Concepto } from '../../servicios/conceptos.api';
import type { DatosDeNovedad } from '../../servicios/novedades.api';
import { aCentavos } from './centavos-de-captura';

/** La ventana «Anotar comisión»: un monto con lo ganado, lo devuelto y cuándo se ganó. */
export interface EdicionDeComision {
  abierta: boolean;
  trabajadorId: string | null;
  conceptoId: string | null;
  fecha: string;
  bruta: string;
  devoluciones: string;
  netaPorContrato: boolean;
  /** `AAAA-MM`. */
  ganadaEn: string;
  por: 'venta' | 'cobro';
  observaciones: string;
}

export const comisionCerrada = (): EdicionDeComision => ({
  abierta: false,
  trabajadorId: null,
  conceptoId: null,
  fecha: '',
  bruta: '',
  devoluciones: '',
  netaPorContrato: false,
  ganadaEn: '',
  por: 'venta',
  observaciones: '',
});

/** Los conceptos de comisión que se anotan a mano: los del sistema (descanso, asueto y mínimo) los pone el cálculo. */
export const conceptosDeComision = (conceptos: Concepto[]): Concepto[] =>
  conceptos.filter(
    (c) => c.activo && c.tipo === 'ingreso' && c.naturaleza === 'comision' && c.formaDeCalculo === 'monto_fijo',
  );

/** La ventana recién abierta, con la fecha y el mes del último día del período. */
export const comisionNueva = (fecha: string, conceptos: Concepto[]): EdicionDeComision => ({
  ...comisionCerrada(),
  abierta: true,
  fecha,
  ganadaEn: fecha.slice(0, 7),
  conceptoId: conceptos.length === 1 ? (conceptos[0]?.id ?? null) : null,
});

const FORMA_DEL_MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const devueltas = (edicion: EdicionDeComision): string => sinMiles(edicion.devoluciones.trim()) || '0';

/** Lo que se va a pagar, en centavos; `null` mientras las cifras no se entiendan. */
export function comisionPorPagar(edicion: EdicionDeComision): number | null {
  const bruta = sinMiles(edicion.bruta.trim());
  if (!FORMA_DEL_MONTO.test(bruta) || !FORMA_DEL_MONTO.test(devueltas(edicion))) return null;
  const neta = aCentavos(bruta) - aCentavos(devueltas(edicion));
  return neta > 0 ? neta : null;
}

function problemasDeLasCifras(edicion: EdicionDeComision): Record<string, string> {
  const problemas: Record<string, string> = {};
  const formato = 'Escriba el monto en quetzales, con hasta dos decimales. Ejemplo: 1250.50';
  if (!FORMA_DEL_MONTO.test(sinMiles(edicion.bruta.trim()))) problemas.bruta = formato;
  if (!FORMA_DEL_MONTO.test(devueltas(edicion))) problemas.devoluciones = formato;
  if (Object.keys(problemas).length) return problemas;
  if (aCentavos(sinMiles(edicion.bruta.trim())) === 0) return { bruta: 'La comisión debe ser mayor que cero.' };
  if (aCentavos(devueltas(edicion)) > 0 && !edicion.netaPorContrato) {
    problemas.devoluciones = 'Solo se restan si el contrato dice que se paga sobre ventas netas. Márquelo o deje cero.';
  } else if (comisionPorPagar(edicion) === null) {
    problemas.devoluciones = 'Se llevan toda la comisión: no la anote y reste lo que falte de la siguiente.';
  }
  return problemas;
}

/** Lo que falta o está mal, por campo, antes de molestar al servidor. */
export function problemasDeLaComision(edicion: EdicionDeComision): Record<string, string> {
  const problemas = problemasDeLasCifras(edicion);
  if (!edicion.trabajadorId) problemas.trabajadorId = 'Elija a la persona.';
  if (!edicion.conceptoId) problemas.conceptoId = 'Elija el concepto de comisión.';
  if (!edicion.fecha) problemas.fecha = 'Escriba la fecha del pago.';
  return problemas;
}

/** La novedad que se manda: sin monto, que el servidor saca del detalle. */
export function datosDeLaComision(edicion: EdicionDeComision): DatosDeNovedad {
  return {
    trabajadorId: edicion.trabajadorId as string,
    fecha: edicion.fecha,
    clase: 'monto',
    conceptoId: edicion.conceptoId,
    comision: {
      bruta: sinMiles(edicion.bruta.trim()),
      devoluciones: devueltas(edicion),
      netaPorContrato: edicion.netaPorContrato,
      ganadaEn: edicion.ganadaEn || null,
      por: edicion.por,
    },
    observaciones: edicion.observaciones.trim() || null,
  };
}
