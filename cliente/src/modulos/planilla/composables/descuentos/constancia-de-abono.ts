import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Abono, Descuento } from '../../servicios/descuentos.tipos';

/** Un abono en efectivo se imprime si está vigente y se sabe el nombre de quien devolvió el dinero. */
export const sePuedeImprimirLaConstancia = (abono: Abono, persona: string): boolean =>
  abono.estado !== 'anulado' && persona.trim() !== '';

/** El texto de la constancia imprimible de un abono en efectivo. */
export function textoDeLaConstancia(datos: { abono: Abono; descuento: Descuento; persona: string }): string[] {
  const { abono, descuento, persona } = datos;
  if (abono.tipo === 'reintegro') {
    return [
      `Se entregó a ${persona}, el ${formatearFecha(abono.fecha)}, la cantidad de ${formatearMonto(abono.monto)} en efectivo, como devolución de lo que la empresa le había retenido de su salario.`,
      `Motivo: ${abono.motivo}.`,
      `Recibió el dinero: ${abono.recibidoPor ?? ''}.`,
    ];
  }
  const deuda = descuento.clase === 'anticipo' ? 'del anticipo de salario' : 'de la deuda con el patrono';
  return [
    `Se recibió de ${persona}, el ${formatearFecha(abono.fecha)}, la cantidad de ${formatearMonto(abono.monto)} en efectivo, como abono ${deuda} que tiene con la empresa.`,
    `Motivo: ${abono.motivo}.`,
    `Recibió el dinero: ${abono.recibidoPor ?? ''}.`,
  ];
}

/**
 * Las líneas de firma (CT art. 27): quien devuelve firma o pone su huella, quien recibe firma; el testigo a ruego solo si la
 * empresa lo pide (`planilla.anticipos.testigo_en_constancia`).
 */
export function firmasDeLaConstancia(datos: {
  persona: string;
  conTestigo: boolean;
  esDevolucion?: boolean;
}): string[] {
  const firmas = datos.esDevolucion
    ? [`Recibió (firma o huella): ${datos.persona}`, 'Entregó (firma)']
    : [`Entregó (firma o huella): ${datos.persona}`, 'Recibió (firma)'];
  return datos.conTestigo ? [...firmas, 'Testigo (firma a ruego): nombre y firma'] : firmas;
}
