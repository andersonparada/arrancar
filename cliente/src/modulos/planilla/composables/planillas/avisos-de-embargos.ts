/** Qué tan urgente es un aviso: `destacado` pide actuar antes de aprobar; `revisar`, mirarlo; `informativo`, solo saberlo. */
export type Gravedad = 'destacado' | 'revisar' | 'informativo';

export interface TextoDeAviso {
  texto: string;
  gravedad: Gravedad;
}

/** Lo que dice cada aviso de los embargos del recibo y qué hacer (§31.1 y §31.3 del diseño de Planilla). */
export const TEXTOS_DE_AVISOS_DE_EMBARGOS: Record<string, TextoDeAviso> = {
  embargo_por_revisar: {
    texto:
      'Hay un embargo judicial por revisar en este recibo. Antes de aprobar o pagar, pida a quien tiene permiso para ver embargos que lo revise.',
    gravedad: 'destacado',
  },
  embargo_sin_minimo_conocido: {
    texto:
      'Tiene un embargo común y no se pudo saber si gana el mínimo o menos, así que se retuvo según la orden. Falta el salario mínimo de su localidad o, si cobra por hora o a destajo, recibos recientes para calcular su salario diario. Complete la localidad (con su departamento) o el salario mínimo de la persona y calcule otra vez antes de aprobar; si el embargo no procede, ajuste la línea y el cambio queda en la auditoría.',
    gravedad: 'destacado',
  },
  embargo_fijado_excede_limite: {
    texto:
      'Un embargo ajustado a mano pasa del tope que fija la ley. No se puede aprobar la planilla hasta corregirlo: baje el monto de esa línea.',
    gravedad: 'destacado',
  },
  embargo_fijado_desplaza_prelacion: {
    texto:
      'Un embargo ajustado a mano le quita lugar a otro de la misma clase que va antes en el orden que usa la planilla (la fecha en que la empresa recibió la orden y, si es la misma, la que se registró primero). Revise el monto; si las dos órdenes son del mismo día, consulte al juzgado antes de entregar lo retenido.',
    gravedad: 'revisar',
  },
  embargos_del_mismo_dia: {
    texto:
      'Dos embargos recibidos el mismo día no caben completos. Se retuvo en un orden provisional: consulte al juzgado antes de entregar lo que está en disputa e informe a los juzgados cuánto retuvo y qué otra orden existe.',
    gravedad: 'destacado',
  },
  alimentos_sin_cabida: {
    texto:
      'Hay varias órdenes de alimentos y no caben completas. El reparto lo decide el juez: informe a los juzgados cuánto se retuvo y qué otra orden existe.',
    gravedad: 'revisar',
  },
  embargo_sin_margen: {
    texto:
      'No se retuvo nada de un embargo porque no había de dónde: la ley limita lo embargable. Avise al juzgado y revise el recibo.',
    gravedad: 'revisar',
  },
  embargo_excede_limite: {
    texto:
      'Se retuvo menos de lo que ordena un embargo porque la ley limita lo embargable. Lo que falta queda pendiente; avise al juzgado si hace falta.',
    gravedad: 'revisar',
  },
  cuota_del_mes_ya_cubierta: {
    texto: 'La cuota de este mes ya estaba cubierta: de esta orden no se retuvo nada en el finiquito.',
    gravedad: 'informativo',
  },
  cuota_del_mes_con_faltante: {
    texto: 'Falta una parte de la cuota de este mes.',
    gravedad: 'informativo',
  },
  neto_bajo_minimo_por_embargo: {
    texto: 'Con el embargo, el neto de la persona queda debajo del mínimo que la empresa protege. Revise el recibo.',
    gravedad: 'revisar',
  },
  configuracion_de_embargos_no_permitida: {
    texto:
      'La base o la combinación de embargos que eligió la empresa no está permitida en esta instalación, así que rige la de la instalación. Pida a soporte revisar la configuración.',
    gravedad: 'revisar',
  },
};

/** Los códigos que son de embargos. */
export const esAvisoDeEmbargo = (codigo: string): boolean => codigo in TEXTOS_DE_AVISOS_DE_EMBARGOS;
