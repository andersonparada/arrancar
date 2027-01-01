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
  bono14: {
    para: 'Saber cuánto Bono 14 le toca a cada persona y dejar listas las planillas para pagarlo en julio.',
    pasos: [
      'Elija el período: el de este año va de julio del año pasado a junio de este. Antes del cierre las cifras son estimadas.',
      'Revise «Por corregir»: cada persona dice qué le falta. Toque su nombre para ver cómo se calculó.',
      'Toque «Preparar planillas», revise el resumen y la fecha de pago, y confirme. Se calcula una planilla por grupo.',
      'Abra cada planilla, revísela y apruébela. Si hay datos incompletos, se le pedirá un motivo.',
      'Páguela como cualquier planilla e imprima los recibos para que cada persona firme o ponga su huella.',
    ],
    preguntas: [
      {
        pregunta: '¿Puedo pagar si a alguien le faltan datos?',
        respuesta:
          'Sí. Entra con lo comprobado. Cuando complete sus datos, prepare otra vez: se crea otra planilla solo con la diferencia.',
      },
      {
        pregunta: '¿Por qué alguien no aparece?',
        respuesta:
          'Entran quienes seguían trabajando el 30 de junio, en el grupo de pago que tenían ese día. A quien terminó antes se le paga en su liquidación.',
      },
      {
        pregunta: '¿Por qué no puedo calcular un finiquito?',
        respuesta:
          'La persona está en una planilla de Bono 14 calculada y sin aprobar. Apruébela o descártela primero.',
      },
      {
        pregunta: 'Ya pagué una parte por fuera. ¿Qué hago?',
        respuesta:
          'Anótela en los saldos iniciales o como pago del período antes de preparar, para que se reste y no se pague dos veces.',
      },
    ],
  },
  planillas: {
    para: 'Calcular, revisar y aprobar lo que se le paga a cada persona en cada período.',
    preguntas: [
      {
        pregunta: '¿Qué agrega el sistema a una comisión?',
        respuesta:
          'El día de descanso, en su propia línea. Con sueldo por mes o quincena depende de la configuración de Planilla. A quien cobra solo comisión le paga además el asueto y le completa el salario mínimo.',
      },
      {
        pregunta: '¿Y el asueto de quien tiene sueldo o jornal y además comisión?',
        respuesta:
          'Por omisión el recibo solo avisa. Si la empresa enciende en la configuración de Planilla el asueto sobre la comisión, sale en su propia línea con la cuenta: la comisión de los días en que se ganó entre los días trabajados en ellos (a jornal, destajo y mixto sin sueldo fijo, los anotados o los que declare al anotar la comisión), aunque se pague después. Por eso al anotarla se dice de qué días es. La de una semana paga el asueto de la semana siguiente. El sueldo por mes o quincena ya incluye su asueto, así que ese no se paga dos veces. Cambiarlo pide el motivo y no toca lo ya aprobado.',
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
