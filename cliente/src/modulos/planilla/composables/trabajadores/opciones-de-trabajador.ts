import type {
  CausaDeFin,
  FormaDePago,
  ModalidadDelPlazo,
  Sexo,
  TipoDeContrato,
  TipoDeCuenta,
} from '../../servicios/trabajadores.api';

/** Los textos de cada lista del trabajador, tal como se ven en los selectores y las fichas. */
export const OPCIONES_DE_SEXO: Record<Sexo, string> = { F: 'Mujer', M: 'Hombre' };

export const OPCIONES_DE_FORMA_DE_PAGO: Record<FormaDePago, string> = {
  efectivo: 'Efectivo',
  transferencia: 'Transferencia a su cuenta',
  cheque: 'Cheque',
};

export const OPCIONES_DE_TIPO_DE_CUENTA: Record<TipoDeCuenta, string> = {
  monetaria: 'Monetaria',
  ahorro: 'De ahorro',
};

export const OPCIONES_DE_TIPO_DE_CONTRATO: Record<TipoDeContrato, string> = {
  indefinido: 'Indefinido (sin fecha de fin)',
  plazo_fijo: 'A plazo fijo (temporada)',
  obra_determinada: 'Por obra determinada',
};

export const OPCIONES_DE_MODALIDAD: Record<ModalidadDelPlazo, string> = {
  fecha: 'Vence en una fecha pactada',
  hecho: 'Vence al terminar un hecho (la cosecha, la obra)',
};

export const OPCIONES_DE_CAUSA_DE_FIN: Record<CausaDeFin, string> = {
  renuncia: 'Renuncia',
  despido_justificado: 'Despido justificado',
  despido_injustificado: 'Despido injustificado',
  despido_indirecto: 'Despido indirecto (el trabajador invoca una falta del patrono)',
  mutuo_acuerdo: 'Mutuo acuerdo',
  fin_de_plazo_u_obra: 'Fin del plazo o de la obra',
  fallecimiento: 'Fallecimiento',
  otra: 'Otra',
};

export const OPCIONES_DE_ESTADO_CIVIL: Record<string, string> = {
  soltero: 'Soltero(a)',
  casado: 'Casado(a)',
  unido: 'Unido(a)',
  divorciado: 'Divorciado(a)',
  viudo: 'Viudo(a)',
};

/** Lo que el servidor avisa de una persona, dicho para quien lo lee (no bloquea nada). */
export const TEXTOS_DE_AVISOS: Record<string, string> = {
  datos_incompletos:
    'Falta su DPI o su fecha de nacimiento. Complételos cuanto antes: cobrar sin documento es un control interno y el IGSS identifica por DPI.',
  sin_igss:
    'No está afiliada al IGSS. Es un incumplimiento que queda registrado: la ficha y cada recibo lo indican y la contingencia lo lista.',
  afiliado_sin_numero:
    'Está afiliada al IGSS, pero falta su número de afiliación. Anótelo en cuanto el IGSS lo entregue.',
  relacion_vencida:
    'Pasó la fecha estimada de fin de su contrato. Si ya terminó, use «Terminar relación» con la causa «Fin del plazo o de la obra».',
  posible_contrato_indefinido:
    'Por la labor que hace, este contrato a plazo puede considerarse indefinido (CT art. 26). Revíselo con su asesor laboral.',
  contrato_sin_enviar_a_dgt:
    'El contrato escrito lleva más de 15 días sin enviarse a la Dirección General de Trabajo (CT art. 28).',
  modificacion_sin_enviar_a_dgt:
    'Una modificación del contrato escrito lleva más de 15 días sin enviarse a la Dirección General de Trabajo (CT art. 28).',
  contrato_verbal_sin_constancia: 'Falta anotar cuándo se entregó la constancia del contrato verbal (CT art. 27).',
  contrato_verbal_no_permitido:
    'El contrato verbal solo vale para labor agrícola, ganadera o doméstica y obra de poco valor (CT art. 27): hágalo por escrito.',
  embargo_vigente_de_una_relacion_anterior:
    'Tiene un embargo de una relación anterior que sigue vigente y se retiene también en esta relación. No lo registre otra vez. Si el juzgado lo levantó al informarle la terminación, termínelo con la orden de levantamiento.',
  embargo_terminado_con_saldo_de_una_relacion_anterior:
    'Tuvo un embargo que se terminó al finalizar una relación anterior, con saldo sin cubrir. Confirme con el juzgado si sigue y, si sigue, regístrelo otra vez.',
  terminacion_con_posible_inamovilidad:
    'La ficha figura como madre trabajadora: puede estar protegida contra la terminación (CT arts. 151 c y 153).',
  terminacion_con_proteccion_registrada:
    'La persona tiene una protección registrada contra el despido (CT arts. 151, 209, 223 y 380). Pida a quien tenga el permiso que la revise.',
  descuentos_pendientes_al_terminar:
    'Queda una condonación o un reintegro por aplicar. Irá en su última planilla o en el finiquito; si la liquidación no se hace aquí, en una planilla complementaria.',
  antiguedad_por_revisar:
    'Hubo otra relación antes y la antigüedad corre desde el reingreso. Revise si debe sumar el tiempo anterior.',
};

/** El texto de un aviso; si el servidor manda uno nuevo que aquí no se conoce, se muestra el código sin guiones. */
export const textoDeAviso = (codigo: string): string => TEXTOS_DE_AVISOS[codigo] ?? codigo.replaceAll('_', ' ');

/** Las opciones de una lista como las pide un selector, por nombre. */
export function opcionesPorTexto<Valor extends string>(opciones: Record<Valor, string>) {
  return (Object.entries(opciones) as [Valor, string][])
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));
}
