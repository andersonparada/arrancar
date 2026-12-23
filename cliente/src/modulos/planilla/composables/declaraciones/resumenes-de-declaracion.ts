import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EstadoDeDeclaracion } from '../../servicios/declaraciones.tipos';
import { nombreDelMes } from './mes-de-declaracion';

/** Lo que pasa al anular una declaración, según el punto en que está. */
export function consecuenciasDeAnularLaDeclaracion(estado: EstadoDeDeclaracion): string[] {
  const consecuencias = ['El mes queda libre para preparar otra declaración con las cifras de ese momento.'];
  if (estado === 'presentada' || estado === 'pagada') {
    consecuencias.push('Se vuelven a poder aprobar y anular planillas de ese mes.');
  }
  if (estado === 'pagada') {
    consecuencias.push('Se anula la nota de débito en el banco y el pago de las cuotas deja de estar registrado.');
  }
  return consecuencias;
}

/** Lo que pasa al anular el pago del ISR retenido. */
export const CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR = [
  'Se anula la nota de débito en el banco.',
  'El mes vuelve a quedar con el ISR retenido sin pagar: podrá pagarlo otra vez por el total vigente.',
];

/** La pregunta de sí o no al presentar: el número y lo que el mes deja de permitir. */
export function resumenDePresentar(datos: { mes: string; numero: string }): string {
  return `Va a marcar como presentada la declaración de ${nombreDelMes(datos.mes)} con la planilla del IGSS número ${datos.numero}. Mientras esté presentada no se podrán aprobar ni anular planillas de ese mes; si algo falta, anule la declaración y prepare otra.`;
}

/** La pregunta de sí o no al pagar: cuánto, a quién y de dónde sale. */
export function resumenDePagar(datos: { destino: string; mes: string; monto: string | null; cuenta: string }): string {
  const monto = datos.monto === null ? 'el total' : formatearMonto(datos.monto);
  return `Se pagará ${monto} ${datos.destino} de ${nombreDelMes(datos.mes)} desde ${datos.cuenta}. Se registra una nota de débito en el libro de bancos.`;
}
