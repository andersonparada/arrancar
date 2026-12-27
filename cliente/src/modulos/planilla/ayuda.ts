/**
 * Ayuda y estados vacíos de Planilla. Lo que dicen se comprueba contra el código; no cita artículos ni promete que la
 * empresa queda liberada.
 */
import type { VacioDeLista } from '@/modulos/core/ayuda/vacio-de-lista';
import type { AyudaDePantalla } from '@/modulos/core/tipos';

export const AYUDA_PLANILLA = {
  retenciones: {
    para: 'Entregar lo que se descontó en la planilla y es de otro: un juzgado, un acreedor o un tercero. Sale de las planillas aprobadas.',
    pasos: [
      'Mire primero el aviso de urgentes y la lista «Falta informar»: anotar el informe deja constancia, no envía nada.',
      'Toque «Pagar» en la tarjeta, revise a quién se entrega y cuánto, y confirme.',
      'Cuando tenga el recibo de quien cobró, ábralo en «Pagos recientes» y anote el comprobante.',
      'Si algo está en disputa, registre la resolución del juzgado en la ficha de la orden y pida la liberación: otra persona la autoriza.',
    ],
    preguntas: [
      {
        pregunta: '¿Por qué no me deja pagar?',
        respuesta:
          'Cada período lo explica debajo: falta una resolución, falta completar la orden, o usted registró la orden o aprobó la planilla y debe pagar otra persona.',
      },
      {
        pregunta: 'Se le retuvo de más a un trabajador. ¿Qué hago?',
        respuesta:
          'Si la cuota o el total quedaron mal registrados, corríjalos en «Corregir datos de la orden». Después pida devolverlo en el aviso «De más» o en «Resoluciones» de la orden: otra persona lo autoriza y se registra en «Reintegros».',
      },
      {
        pregunta: 'Me equivoqué en un pago. ¿Qué hago?',
        respuesta: 'Ábralo en «Pagos recientes» y anúlelo con su motivo: lo retenido vuelve a quedar por entregar.',
      },
    ],
  },
  // generador: ayuda
} satisfies Record<string, AyudaDePantalla>;

export const VACIOS_PLANILLA = {
  // generador: vacios
} satisfies Record<string, VacioDeLista>;

interface Vacio {
  titulo: string;
  descripcion: string;
}

/** Sin `planilla.embargos.ver` los embargos no salen: el vacío no puede decir que no hay nada. */
export const vacioDeDescuentos = (veEmbargos: boolean): Vacio =>
  veEmbargos
    ? {
        titulo: 'Todavía no hay descuentos',
        descripcion:
          'Aquí se registran los embargos, los anticipos, las deudas con el patrono y los descuentos que la persona autorizó. Cada uno se descuenta solo en cada planilla.',
      }
    : {
        titulo: 'No hay descuentos que usted pueda ver',
        descripcion:
          'Aquí aparecen los anticipos, las deudas con el patrono y los descuentos que la persona autorizó. Los embargos solo los ve quien tiene permiso para verlos.',
      };

export const vacioDeRetenciones = (veEmbargos: boolean): Vacio =>
  veEmbargos
    ? {
        titulo: 'No hay nada por entregar aquí',
        descripcion: 'Lo descontado para terceros aparece al aprobar una planilla.',
      }
    : {
        titulo: 'No hay nada por entregar que usted pueda ver',
        descripcion:
          'Lo descontado para terceros aparece al aprobar una planilla. Lo de los embargos solo lo ve quien tiene permiso para verlos.',
      };
