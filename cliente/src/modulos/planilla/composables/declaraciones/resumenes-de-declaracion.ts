import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EstadoDeDeclaracion } from '../../servicios/declaraciones.tipos';
import { nombreDelMes } from './mes-de-declaracion';

/** Anular no corrige lo ya presentado: es solo para un pago mal registrado (CT-ORI-p). */
export const AYUDA_DE_ANULAR_LO_PAGADO =
  'Anule solo si el pago no salió del banco o el banco lo devolvió. Esto no corrige lo presentado en el IGSS ni en la SAT.';

/** Lo que pasa al anular una declaración, según el punto en que está. */
export function consecuenciasDeAnularLaDeclaracion(estado: EstadoDeDeclaracion): string[] {
  const consecuencias = ['El mes queda libre para preparar otra declaración con las cifras de ese momento.'];
  if (estado === 'presentada' || estado === 'pagada') {
    consecuencias.push('Se vuelven a poder aprobar y anular planillas de ese mes.');
  }
  if (estado === 'pagada') {
    consecuencias.push('Se anula la nota de débito en el banco y el pago de las cuotas deja de estar registrado.');
    consecuencias.push(AYUDA_DE_ANULAR_LO_PAGADO);
  }
  return consecuencias;
}

/** Lo que pasa al anular el pago del ISR retenido. */
export const CONSECUENCIAS_DE_ANULAR_EL_PAGO_DE_ISR = [
  'Se anula la nota de débito en el banco.',
  'Anule solo si el pago no salió del banco o el banco lo devolvió, o si se anotó mal. Esto no corrige lo presentado en el IGSS ni en la SAT. Si ya se pagó a la SAT, no lo anule: hable con su contador.',
];

/** La pregunta de sí o no al presentar: el número y lo que el mes deja de permitir. */
export function resumenDePresentar(datos: { mes: string; numero: string }): string {
  return `Va a marcar como presentada la declaración de ${nombreDelMes(datos.mes)} con la planilla del IGSS número ${datos.numero}. Mientras esté presentada no se podrán aprobar ni anular planillas de ese mes; si algo falta, anule la declaración y prepare otra.`;
}

/** La pregunta de sí o no al pagar: cuánto, a quién y de dónde sale. */
export function resumenDePagar(datos: {
  destino: string;
  mes: string;
  monto: string | null;
  cuenta: string;
  /** Lo que conviene leer antes de confirmar (en el mes se pagó de más otro ISR). */
  antes?: string | undefined;
}): string {
  const monto = datos.monto === null ? 'el total' : formatearMonto(datos.monto);
  const resumen = `Se pagará ${monto} ${datos.destino} de ${nombreDelMes(datos.mes)} desde ${datos.cuenta}. Se registra una nota de débito en el libro de bancos.`;
  return datos.antes ? `${datos.antes} ${resumen}` : resumen;
}
