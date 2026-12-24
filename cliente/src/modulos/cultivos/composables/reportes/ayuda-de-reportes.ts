import type { AyudaDePantalla } from '@/modulos/core/tipos';

const DETERIORO = {
  pregunta: '¿Qué hago si sale «Deterioro posible»?',
  respuesta:
    'Es un aviso: con lo que falta por gastar, el ciclo costaría más de lo que se espera sacar de la cosecha. Si ya no va a gastar más, cierre el ciclo o corrija el presupuesto.',
};

const PASOS = [
  'Elija las fechas «Desde» y «Hasta», o pulse uno de los períodos frecuentes.',
  'Pulse «Ver reporte».',
  'Para guardarlo en papel o en PDF, pulse «Imprimir».',
];

/** La ayuda de los reportes que la piden; los demás usan su descripción y los pasos comunes. */
const PROPIAS: Record<string, Pick<AyudaDePantalla, 'preguntas'>> = {
  'hoja-de-costo': { preguntas: [DETERIORO] },
  'cultivos-en-proceso': { preguntas: [DETERIORO] },
  rentabilidad: {
    preguntas: [
      {
        pregunta: '¿Cómo veo el resultado completo de un ciclo?',
        respuesta:
          'Elija un período que incluya sus ventas y su cierre; en «Ciclo» puede dejar el reporte de uno solo.',
      },
    ],
  },
};

/** La ayuda («¿Cómo se usa?») de un reporte. */
export const ayudaDelReporte = (clave: string, descripcion: string): AyudaDePantalla => ({
  para: descripcion,
  pasos: PASOS,
  ...PROPIAS[clave],
});
