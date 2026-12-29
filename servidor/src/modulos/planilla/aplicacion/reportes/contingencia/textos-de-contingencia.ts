import type { AvisoDeContingencia } from '../../../dominio/contingencia-laboral.js';

/** Lo que dice cada aviso de la contingencia: sin cifras, para que quien lee sepa qué revisar. */
export const TEXTOS_DE_CONTINGENCIA: Record<AvisoDeContingencia, string> = {
  empresa_no_inscrita: 'La empresa no tiene inscripción vigente en el IGSS (sin inscribir o en trámite).',
  trabajador_sin_igss: 'Sin afiliación al IGSS.',
  provision_de_cuotas_omitidas:
    'Cuotas del IGSS, IRTRA e INTECAP provisionadas contra un gasto no deducible, porque la empresa eligió provisionarlas.',
  salario_bajo_el_minimo: 'Planilla aprobada con salario bajo el mínimo.',
  complemento_no_pagado: 'Días que no llegaron al salario mínimo y no se completaron.',
  jornal_no_completado: 'Días que no llegaron al jornal pactado y no se completaron.',
  relacion_terminada_sin_finiquito: 'La relación terminó y no tiene un finiquito aprobado.',
  finiquito_sin_pagar: 'El finiquito está aprobado y todavía no se paga.',
  jornadas_sin_repartir:
    'Trabajo hecho que ninguna planilla ha pagado. El salario se debe aunque falte saber de quién es; repártalo para conocer el monto. Si el mes cierra sin repartirlo, consulte con su contador si debe registrar un estimado.',
  trabajo_por_revisar:
    'Trabajo de un día de cuadrilla (asueto, descanso u horas extra) sin atender, de una fecha cuya planilla ya se cerró. El salario se debe: atiéndalo en El día de la cuadrilla.',
  trabajo_pagado_bajo_lo_de_ley:
    'Trabajo en asueto, descanso u horas extra que se atendió con menos de lo que toca por ley (50 % más). La diferencia se debe.',
  indemnizacion_fuera_del_sistema:
    'Puede existir una obligación por la terminación (indemnización o daños y perjuicios) que este sistema no calcula.',
  terminacion_antes_del_plazo: 'El patrono terminó un contrato a plazo u obra antes de tiempo (CT art. 84).',
  prestacion_post_mortem_fuera_del_sistema:
    'Terminó por fallecimiento: la prestación post mortem no la calcula el sistema.',
  salario_retirado_sin_entregar:
    'El efectivo retirado del banco para pagar sueldos sigue en custodia pasado el plazo: no es salario pagado hasta que la persona lo recibe con su firma o huella (CT arts. 88, 92 y 102).',
  reintegro_sin_pagar:
    'La empresa le debe un reintegro a una persona con la relación terminada: ninguna planilla ordinaria se lo pagará.',
  comision_sin_descanso:
    'Comisiones pagadas sin la sexta parte del día de descanso. El monto es esa sexta parte, sin prestaciones ni IGSS.',
  comision_sin_asueto: 'Comisión en un período con asueto, sin calcularle la parte del asueto.',
  condonacion_sin_tomar:
    'Se condonó un saldo y ninguna planilla lo tomó como ingreso afecto. No se le debe dinero; revíselo con su contador.',
  dias_pagados_sin_dpi: 'Días pagados a una persona sin DPI en el año.',
  altas_sin_documento: 'Personas activas sin DPI: vea el reporte «Datos incompletos».',
  posible_intermediario:
    'El contratista puede ser solo un intermediario: la empresa puede responder con él por salarios y prestaciones (CT art. 5).',
  bonificacion_de_productividad_documentada:
    'Pagada como bonificación de productividad documentada: la empresa debe conservar el respaldo.',
  posible_contrato_indefinido: 'El contrato a plazo u obra se tiene por indefinido (CT art. 26).',
  antiguedad_por_revisar: 'Hay una relación anterior y la antigüedad no se heredó: revísela.',
  contrato_verbal_no_permitido:
    'Contrato verbal fuera de los casos del Código de Trabajo (art. 27) pasados los días de la ley.',
  terminacion_con_posible_inamovilidad:
    'Terminó una madre en embarazo o lactancia: puede tener inamovilidad (CT art. 151).',
  saldo_de_deuda_sin_cubrir: 'Un descuento programado quedó con saldo sin cubrir.',
  prestaciones_excluidas: 'El finiquito dejó prestaciones fuera de su documento: se liquidan aparte.',
  periodo_anterior_sin_historial:
    'Un período anterior del aguinaldo o del Bono 14 no se calculó por falta de historial.',
  relacion_vencida: 'Pasó la fecha estimada de fin y la relación sigue abierta.',
  relacion_sin_actividad: 'Sin novedades en los días que la empresa fijó: la relación sigue abierta.',
};

/** El texto de un aviso que viene con su propio detalle (el que el recibo guardó) o, si no, el del catálogo. */
export const textoDe = (aviso: AvisoDeContingencia, detalle?: string | null): string =>
  detalle ? `${TEXTOS_DE_CONTINGENCIA[aviso]} ${detalle}` : TEXTOS_DE_CONTINGENCIA[aviso];

/** Lo que dice la relación sin finiquito cuando la empresa liquida fuera de Arrancar (§23.4.6). */
export const TEXTO_DE_LIQUIDACION_FUERA = 'La liquidación se hace fuera de Arrancar; guarde la constancia firmada.';

/** El margen de días no detiene los salarios caídos del art. 78. */
export const TEXTO_DEL_MARGEN = 'El margen de días para pagar no detiene los salarios caídos del CT art. 78.';
