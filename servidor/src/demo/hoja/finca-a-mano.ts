/** Lo que conviene tener a mano en la finca si preguntan. Puro. */
import { personaDeDemo } from '../identidades.js';
import type { Nomina } from './finca-cifras.js';
import { fechaCorta, quetzales } from './formato.js';
import { menu } from './pantallas.js';

/** La planilla recién aprobada se paga en efectivo: los jornaleros no tienen cuenta para la transferencia. */
function comoSePaga({ semana }: Nomina): string[] {
  if (!semana) return [];
  const { nombres, apellidos } = personaDeDemo(0);
  return [
    `Si preguntan cómo se paga, ya aprobada: ${menu('pagosYRetiros')}, botón «Retirar efectivo». «Cómo se retira»: nota de débito; «Cuenta bancaria»: Cuenta de la finca; «Monto a retirar»: ${quetzales(semana.neto)}; «Fecha del retiro»: hoy; «Custodio (quién lleva y entrega el efectivo)»: ${nombres} ${apellidos}; toque «Registrar el retiro» y confirme. Por transferencia no: los jornaleros no tienen cuenta registrada.`,
    `Para repartir ese efectivo: la pantalla se queda en la lista; toque «verlos», abra la tarjeta del retiro que acaba de registrar y, en «Repartir el efectivo», toque la planilla de la semana. Toque «Pagar» y confirme. Los recibos para firmar quedan en el ${menu('recibosParaFirmar')}.`,
  ];
}

export function aManoDeLaFinca(nomina: Nomina): string[] {
  const { jornal, semanaConAsueto } = nomina;
  return [
    ...comoSePaga(nomina),
    `Jornal de la finca: ${quetzales(jornal)} al día.`,
    ...(semanaConAsueto
      ? [
          `El asueto pagado se ve en la planilla de la semana del ${fechaCorta(semanaConAsueto)} (${menu('planillas')}).`,
        ]
      : []),
    'No se abre la rentabilidad sin filtro. Si preguntan por la papaya: “La papaya ya carga el costo de formarla y sigue cosechando; su resultado se ve al cerrar”.',
    'Si preguntan por el SAT-2237: “Es para el régimen general; el menú trae todos los formularios”. El SAT-2046 sí es el de la finca.',
  ];
}
