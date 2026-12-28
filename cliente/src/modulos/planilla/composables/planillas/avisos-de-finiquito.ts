import type { TextoDeAviso } from './avisos-de-embargos';

/**
 * Lo que dicen los avisos de la liquidación (finiquito) y de la terminación, y qué hacer. Cada uno es un código que
 * manda el servidor; ninguno lleva cifras. Los que piden decisión de la empresa salen como «por revisar».
 */
const OBJETO_DEL_SALDO: Record<string, string> = {
  anticipo: 'un anticipo de salario',
  deuda_con_el_patrono: 'una deuda con el patrono',
  prestamo_de_tercero: 'un préstamo de un tercero (es una obligación con ese tercero, no con el patrono)',
  otro_voluntario: 'un descuento voluntario (es una obligación con ese tercero, no con el patrono)',
};

const CAUSA_DEL_SALDO: Record<string, string> = {
  limite_legal: 'No se descontó más porque la ley limita lo que se puede retener del salario (CT arts. 96 y 99).',
  sin_disponible: 'No había más disponible en esta liquidación para descontarlo.',
  sin_autorizacion_aguinaldo_bono14: 'No se descontó del aguinaldo ni del Bono 14.',
  ajustado_por_la_empresa:
    'La empresa decidió descontar menos que el saldo; lo que falta sigue vigente y no se condona.',
  conservado_por_la_empresa:
    'La empresa decidió conservar el saldo para descontarlo, en su caso, en una relación posterior (CT art. 99).',
};

const TEXTO_DE_MONTO_DESCONOCIDO =
  'Tiene un préstamo o descuento voluntario sin monto total: no se sabe cuánto queda por cubrir. Complete el monto en el descuento; el saldo sigue vigente.';

/**
 * El texto del saldo que el finiquito no descontó, según la clase del descuento y la causa. El saldo sigue vigente y no se
 * perdona solo; sin clase ni causa (avisos viejos) se usa el texto general.
 */
export function textoDelSaldoSinCubrir(aviso: { clase?: string; causa?: string }): string | null {
  if (aviso.causa === 'monto_desconocido') return TEXTO_DE_MONTO_DESCONOCIDO;
  const objeto = OBJETO_DEL_SALDO[aviso.clase ?? ''];
  if (objeto === undefined) return null;
  const causa = CAUSA_DEL_SALDO[aviso.causa ?? ''] ?? '';
  return `Queda saldo de ${objeto} que esta liquidación no descontó. ${causa} El saldo sigue vigente y no se perdona solo: si decide no cobrarlo, termine el descuento con el permiso de condonar.`.replace(
    '  ',
    ' ',
  );
}

export const TEXTOS_DE_FINIQUITO: Record<string, TextoDeAviso> = {
  prestacion_mensualizada_riesgo_salarial: {
    texto:
      'Su condición paga el Aguinaldo o el Bono 14 como monto fijo cada período. Eso se trata como salario: la prestación se vuelve a deber en su fecha y sube la base de las cuotas del IGSS. Quite ese concepto de su condición y consúltelo con su contador o su abogado.',
    gravedad: 'revisar',
  },
  prestacion_por_condicion_por_revisar: {
    texto:
      'Parte del Aguinaldo o del Bono 14 ya se le pagó como concepto fijo de su condición. Revise que no se pague dos veces: lo pagado por la condición se descontó de lo que se liquida aquí, pero confírmelo antes de aprobar.',
    gravedad: 'revisar',
  },
  posible_contrato_indefinido: {
    texto:
      'Terminó pasada la fecha pactada o por una labor permanente: la ley lo puede tener por contrato indefinido (Código de Trabajo, art. 26) y entonces corresponde indemnización. Revíselo con su abogado antes de pagar.',
    gravedad: 'revisar',
  },
  indemnizacion_fuera_del_sistema: {
    texto:
      'Puede existir una obligación por la terminación (indemnización o daños y perjuicios) que Arrancar no calcula: se liquida fuera de este documento. Consulte a su abogado antes de pagar.',
    gravedad: 'revisar',
  },
  terminacion_antes_del_plazo: {
    texto:
      'Se terminó antes de cumplirse el plazo o la obra pactados (Código de Trabajo, art. 84): pueden deberse daños y perjuicios.',
    gravedad: 'revisar',
  },
  terminacion_con_posible_inamovilidad: {
    texto:
      'En su ficha figura como madre trabajadora: puede estar protegida contra la terminación (Código de Trabajo, arts. 151 c y 153) y la reinstalación es un riesgo. Revíselo con su abogado.',
    gravedad: 'revisar',
  },
  prestacion_post_mortem_fuera_del_sistema: {
    texto: 'La prestación por fallecimiento se liquida fuera de este documento.',
    gravedad: 'revisar',
  },
  relacion_anterior_sin_finiquito: {
    texto: 'Tuvo una relación anterior que no se liquidó en Arrancar: revise que sus prestaciones estén al día.',
    gravedad: 'revisar',
  },
  prestaciones_fuera_de_este_documento: {
    texto: 'La empresa dejó algunas prestaciones fuera de este documento: se liquidan por aparte.',
    gravedad: 'informativo',
  },
  isr_de_finiquito_por_revisar: {
    texto:
      'Las vacaciones compensadas están gravadas con el ISR y este documento no calcula esa retención. Pida a su contador que la revise.',
    gravedad: 'revisar',
  },
  vacaciones_de_anios_anteriores_por_revisar: {
    texto: 'Hay años de vacaciones anteriores sin historial completo: revíselos antes de pagar.',
    gravedad: 'revisar',
  },
  vacaciones_pendientes_mayores_a_5_anios: {
    texto: 'Tiene vacaciones sin gozar de hace más de cinco años: revise si todavía se pueden reclamar.',
    gravedad: 'revisar',
  },
  vacaciones_adelantadas_sobre_el_derecho: {
    texto:
      'El saldo inicial trae más días de vacaciones gozados por adelantado que el derecho de ese año: el exceso no se le cobra. Revise que no haya anotado los mismos días dos veces.',
    gravedad: 'revisar',
  },
  vacaciones_gozadas_sin_dias: {
    texto:
      'Hay vacaciones gozadas sin días anotados: no se restaron del derecho y, si son recientes, bajan el salario diario. Ajuste a mano la línea de vacaciones, con motivo, antes de pagar.',
    gravedad: 'revisar',
  },
  sin_historial_completo: {
    texto:
      'La relación empezó antes de que el sistema tuviera historial y no hay saldo inicial declarado: lo liquidado puede estar incompleto. Declare su saldo inicial o revise a mano antes de firmar.',
    gravedad: 'revisar',
  },
  dias_suspendidos_sin_declarar: {
    texto:
      'El saldo inicial no dice cuántos días estuvo suspendida la persona antes del corte: si los hubo, su aguinaldo y Bono 14 salen de menos. Corrija el saldo y vuelva a calcular.',
    gravedad: 'revisar',
  },
  suspension_con_promedio_de_sueldo: {
    texto:
      'Hubo suspensión y la empresa paga a sueldo fijo con el promedio: los días suspendidos bajan la base. Revise la cifra antes de pagar.',
    gravedad: 'revisar',
  },
  periodo_completo_suspendido: {
    texto:
      'La persona estuvo suspendida todo el tiempo del período: se usó su último salario ordinario. Revise la cifra.',
    gravedad: 'revisar',
  },
  periodo_anterior_sin_historial: {
    texto: 'El Aguinaldo o el Bono 14 de un período anterior no tiene historial: se liquida fuera de este documento.',
    gravedad: 'revisar',
  },
  prestacion_anterior_sin_pago_registrado: {
    texto: 'Una prestación de un período anterior no tiene pago registrado: revise si se pagó.',
    gravedad: 'revisar',
  },
  pago_mayor_que_el_pendiente_del_saldo: {
    texto: 'Lo pagado después del corte del saldo inicial supera lo que estaba pendiente: el excedente no se descontó.',
    gravedad: 'revisar',
  },
  embargo_activo_en_terminacion: {
    texto:
      'Tiene un embargo vigente al terminar la relación: informe al juzgado la terminación, aunque de este finiquito no se retenga nada. Si se retiene algo, aparece entre los descuentos del recibo.',
    gravedad: 'revisar',
  },
  indemnizacion_no_embargable: {
    texto:
      'La orden menciona la indemnización, pero cobra alimentos de más de seis meses antes de su notificación. La ley no permite tomarla para esa deuda (CT arts. 82 y 97) y no se retuvo. Consulte al juzgado antes de pagar.',
    gravedad: 'revisar',
  },
  saldo_de_deuda_sin_cubrir: {
    texto:
      'Queda saldo de un anticipo o de una deuda que el finiquito no alcanzó a cubrir. El saldo sigue vigente y no se perdona solo: si decide no cobrarlo, termine el descuento con el permiso de condonar; si es un préstamo de un tercero, informe al tercero.',
    gravedad: 'revisar',
  },
  limite_de_voluntarios_sobre_el_tope: {
    texto:
      'La empresa fijó para los préstamos y descuentos voluntarios un porcentaje mayor que el embargo común, y la ley no lo permite: se usó el del embargo común. Pida a soporte revisar la configuración.',
    gravedad: 'revisar',
  },
  jornada_supuesta_en_el_piso: {
    texto:
      'El mínimo que protege el embargo se midió suponiendo una jornada de 8 horas, porque la condición de la persona no trae jornada. Complete la jornada y calcule otra vez.',
    gravedad: 'revisar',
  },
  isr_sin_descontar_en_la_liquidacion: {
    texto:
      'El ISR no cupo en lo que queda del salario después de la cuota del IGSS: no se descontó completo ni se toma de las prestaciones. Consulte a su contador, porque la empresa responde ante la SAT.',
    gravedad: 'revisar',
  },
  ajuste_reducido_al_limite_legal: {
    texto:
      'Un anticipo, deuda con el patrono, préstamo o descuento voluntario ajustado a mano pasaba de lo que la ley permite retener y se redujo al límite. Lo que falta sigue vigente como saldo (en un tercero, con ese tercero) y aparece en la constancia; no se condona.',
    gravedad: 'revisar',
  },
};
