import type { Afectaciones, AjusteDeAfectaciones, Concepto } from '../../servicios/conceptos.api';

/** Las seis bases en que puede entrar un concepto, con su pregunta para el interruptor. */
export const AFECTACIONES: { clave: keyof Afectaciones; etiqueta: string; descripcion: string }[] = [
  {
    clave: 'afectaSeguridadSocial',
    etiqueta: 'Cotiza al IGSS, IRTRA e INTECAP',
    descripcion: 'Entra en la base de las cuotas.',
  },
  { clave: 'afectaIsr', etiqueta: 'Cuenta para el ISR', descripcion: 'Suma a la renta del trabajador.' },
  {
    clave: 'afectaIndemnizacion',
    etiqueta: 'Cuenta para la indemnización',
    descripcion: 'Entra en el promedio de salarios.',
  },
  {
    clave: 'afectaAguinaldoBono14',
    etiqueta: 'Cuenta para aguinaldo y bono 14',
    descripcion: 'Entra en el promedio de salarios.',
  },
  { clave: 'afectaVacaciones', etiqueta: 'Cuenta para las vacaciones', descripcion: 'Entra en el pago de vacaciones.' },
  {
    clave: 'cuentaParaMinimo',
    etiqueta: 'Cuenta para el salario mínimo',
    descripcion: 'Cuenta al comprobar que se paga al menos el mínimo.',
  },
  {
    clave: 'afectaBaseEmbargable',
    etiqueta: 'Cuenta para los embargos',
    descripcion: 'Entra en la base sobre la que se calcula un embargo.',
  },
];

/** La ventana de ajuste abierta con lo que el concepto afecta hoy y el motivo vacío. */
export interface EdicionDeAjuste {
  abierta: boolean;
  afectaciones: Afectaciones;
  motivo: string;
}

export const MOTIVO_MINIMO = 10;
export const MOTIVO_MAXIMO = 300;

/** Lo que el concepto afecta hoy, sacado del propio concepto. */
export function afectacionesDe(concepto: Afectaciones): Afectaciones {
  return {
    afectaSeguridadSocial: concepto.afectaSeguridadSocial,
    afectaIsr: concepto.afectaIsr,
    afectaIndemnizacion: concepto.afectaIndemnizacion,
    afectaAguinaldoBono14: concepto.afectaAguinaldoBono14,
    afectaVacaciones: concepto.afectaVacaciones,
    cuentaParaMinimo: concepto.cuentaParaMinimo,
    afectaBaseEmbargable: concepto.afectaBaseEmbargable,
  };
}

export const ajusteCerrado = (): EdicionDeAjuste => ({
  abierta: false,
  afectaciones: {
    afectaSeguridadSocial: false,
    afectaIsr: false,
    afectaIndemnizacion: false,
    afectaAguinaldoBono14: false,
    afectaVacaciones: false,
    cuentaParaMinimo: false,
    afectaBaseEmbargable: false,
  },
  motivo: '',
});

export const ajusteAbiertoDe = (concepto: Concepto): EdicionDeAjuste => ({
  abierta: true,
  afectaciones: afectacionesDe(concepto),
  motivo: '',
});

/** Las bases que el ajuste quita o pone respecto de lo que el concepto afecta hoy, para el resumen de la confirmación. */
export function cambiosDeAjuste(concepto: Afectaciones, ajuste: Afectaciones): string[] {
  return AFECTACIONES.filter(({ clave }) => concepto[clave] !== ajuste[clave]).map(
    ({ clave, etiqueta }) => `${ajuste[clave] ? 'Pasa a contar' : 'Deja de contar'}: ${etiqueta}`,
  );
}

/** Quitar la cuota del IGSS de algo que la ley afecta: el servidor lo permite con motivo, pero hay que advertirlo. */
export const AVISO_DE_SEGURIDAD_SOCIAL =
  'Según el Reglamento del IGSS (Acuerdo 1421, art. 4), es salario todo pago al trabajador sea cual fuere su nombre. ' +
  'Excluirlo puede generar cuotas atrasadas con recargos.';

/** Lo que se manda: las bases y el motivo sin espacios sobrantes. */
export const solicitudDeAjuste = (edicion: EdicionDeAjuste): AjusteDeAfectaciones => ({
  afectaciones: { ...edicion.afectaciones },
  motivo: edicion.motivo.trim(),
});
