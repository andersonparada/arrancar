/**
 * La matriz de naturalezas de `docs/modulos/diseno-planilla.md` §3.2: la ley interpretada. De la naturaleza de un
 * concepto salen sus afectaciones; cambiar una fila es una decisión del contador y lleva su prueba.
 */

export type TipoDeConcepto = 'ingreso' | 'descuento' | 'aporte_patronal' | 'provision';

/** En qué bases entra un concepto. Las copia a sus columnas el caso de uso que lo crea; el cálculo lee las columnas. */
export interface Afectaciones {
  afectaSeguridadSocial: boolean;
  afectaIsr: boolean;
  afectaIndemnizacion: boolean;
  afectaAguinaldoBono14: boolean;
  afectaVacaciones: boolean;
  /** Cuenta para el salario mínimo (la especie, solo hasta el 30 % y con actividad agrícola, lo decide el motor). */
  cuentaParaMinimo: boolean;
  /** Entra en la base sobre la que se calculan los embargos (CT arts. 96 y 97; PE-3). */
  afectaBaseEmbargable: boolean;
}

/** Las provisiones que un ingreso puede pagar. */
export type NaturalezaDeProvision =
  'provision_aguinaldo' | 'provision_bono_14' | 'provision_vacaciones' | 'provision_indemnizacion';

export interface DefinicionDeNaturaleza {
  tipo: TipoDeConcepto;
  nombre: string;
  afectaciones: Afectaciones;
  /** El ingreso paga una provisión: Contabilidad lo carga contra ella y no contra el gasto (C2). */
  cancelaProvision?: NaturalezaDeProvision;
  /** Se resta de la base del ISR (la cuota laboral del IGSS). */
  restaDeLaBaseDelIsr?: true;
  /** Se paga en especie: cuenta en las bases y en el mínimo, pero no sale en el neto que se paga en dinero (B1). */
  enEspecie?: true;
  /** Solo lo pone el motor: ninguna empresa crea conceptos propios con esta naturaleza. */
  soloDeSistema?: true;
  /** Devuelve lo descontado de más: no es salario, va fuera de lo disponible y se paga completo (decisión 8 de §37.15). */
  devuelveDescuento?: true;
  /** Uno de los dos montos del par de la condonación: se excluye de lo disponible, de lo embargable y de la prelación (E3). */
  parDeCondonacion?: true;
}

const SIN_AFECTACIONES: Afectaciones = {
  afectaSeguridadSocial: false,
  afectaIsr: false,
  afectaIndemnizacion: false,
  afectaAguinaldoBono14: false,
  afectaVacaciones: false,
  cuentaParaMinimo: false,
  afectaBaseEmbargable: false,
};

const afecta = (cambios: Partial<Afectaciones>): Afectaciones => ({ ...SIN_AFECTACIONES, ...cambios });

/** Lo que afecta un salario completo: cotiza y entra en todas las bases de prestaciones y en el ISR. */
const SALARIO = {
  afectaSeguridadSocial: true,
  afectaIsr: true,
  afectaIndemnizacion: true,
  afectaAguinaldoBono14: true,
  afectaVacaciones: true,
};

/** Lo que suma un ingreso salarial a la base de los embargos (salario, comisiones, vacaciones y bonificación voluntaria). */
const EMBARGABLE = { afectaBaseEmbargable: true } as const;

const ingreso = (nombre: string, afectaciones: Afectaciones): DefinicionDeNaturaleza => ({
  tipo: 'ingreso',
  nombre,
  afectaciones,
});
const descuento = (nombre: string): DefinicionDeNaturaleza => ({
  tipo: 'descuento',
  nombre,
  afectaciones: SIN_AFECTACIONES,
});
const aporte = (nombre: string): DefinicionDeNaturaleza => ({
  tipo: 'aporte_patronal',
  nombre,
  afectaciones: SIN_AFECTACIONES,
  soloDeSistema: true,
});
const provision = (nombre: string): DefinicionDeNaturaleza => ({
  tipo: 'provision',
  nombre,
  afectaciones: SIN_AFECTACIONES,
  soloDeSistema: true,
});

/**
 * Cada naturaleza con su tipo y sus afectaciones. Fuentes: Código de Trabajo (arts. 82 y 90), Decretos 78-89 y 37-2001
 * (bonificación incentivo), Acuerdo 1421 del IGSS art. 4, Constitución art. 102 d (especie) y LAT arts. 70 y 72
 * (el ISR de aguinaldo, bono 14 e indemnización queda en cero hasta lo legal; el tope lo decide la fase 2, C15).
 */
export const NATURALEZAS = {
  salario_ordinario: ingreso('Salario ordinario (sueldo, jornal, destajo, séptimo día y asuetos)', {
    ...afecta({ ...SALARIO, ...EMBARGABLE }),
    cuentaParaMinimo: true,
  }),
  salario_extraordinario: ingreso(
    'Salario extraordinario (horas extra)',
    afecta({ ...SALARIO, ...EMBARGABLE, afectaAguinaldoBono14: false }),
  ),
  comision: ingreso('Comisión', afecta({ ...SALARIO, ...EMBARGABLE })),
  especie_alimentos_campo: {
    ...ingreso('Alimentos al trabajador del campo (en especie)', { ...afecta(SALARIO), cuentaParaMinimo: true }),
    enEspecie: true,
  },
  ventaja_economica: { ...ingreso('Ventaja económica (vivienda, ración u otra)', afecta(SALARIO)), enEspecie: true },
  bonificacion_voluntaria: ingreso('Bonificación voluntaria', afecta({ ...SALARIO, ...EMBARGABLE })),
  bonificacion_incentivo: {
    ...ingreso('Bonificación incentivo de ley', afecta({ afectaIsr: true })),
    soloDeSistema: true,
  },
  bonificacion_productividad_documentada: ingreso(
    'Bonificación de productividad documentada',
    afecta({ afectaIsr: true }),
  ),
  vacaciones_gozadas: {
    ...ingreso('Vacaciones gozadas', afecta({ ...SALARIO, ...EMBARGABLE, afectaVacaciones: false })),
    cancelaProvision: 'provision_vacaciones',
  },
  vacaciones_compensadas: {
    ...ingreso('Vacaciones compensadas (al terminar la relación)', afecta({ afectaIsr: true, ...EMBARGABLE })),
    cancelaProvision: 'provision_vacaciones',
  },
  aguinaldo: {
    ...ingreso('Aguinaldo', afecta({ afectaIndemnizacion: true })),
    cancelaProvision: 'provision_aguinaldo',
  },
  bono_14: { ...ingreso('Bono 14', afecta({ afectaIndemnizacion: true })), cancelaProvision: 'provision_bono_14' },
  indemnizacion: { ...ingreso('Indemnización', afecta({})), cancelaProvision: 'provision_indemnizacion' },
  complemento_de_subsidio: ingreso('Complemento del subsidio del IGSS', afecta({ afectaIsr: true })),
  reembolso: ingreso('Reembolso (viáticos liquidados con documentos)', afecta({})),
  // PL-8d (§37.15): el ingreso que no se repite de condonar una deuda y su par que la cobra; el reintegro de lo descontado de más.
  condonacion_de_deuda: {
    ...ingreso(
      'Condonación de una deuda con el patrono (ingreso que no se repite)',
      afecta({ afectaSeguridadSocial: true, afectaIsr: true }),
    ),
    parDeCondonacion: true,
    soloDeSistema: true,
  },
  reintegro_de_descuento: {
    ...ingreso('Reintegro de un descuento', afecta({})),
    devuelveDescuento: true,
    soloDeSistema: true,
  },
  condonacion_aplicada: {
    ...descuento('Condonación aplicada (cobra la deuda perdonada)'),
    parDeCondonacion: true,
    soloDeSistema: true,
  },
  igss_laboral: { ...descuento('Cuota laboral del IGSS'), restaDeLaBaseDelIsr: true, soloDeSistema: true },
  isr: { ...descuento('ISR retenido'), soloDeSistema: true },
  embargo_alimentos: descuento('Embargo por alimentos'),
  embargo_judicial: descuento('Embargo judicial'),
  anticipo: descuento('Anticipo de salario'),
  prestamo_de_tercero: descuento('Préstamo de tercero'),
  cuota_sindical: descuento('Cuota sindical'),
  otro_descuento_voluntario: descuento('Otro descuento voluntario'),
  ajuste_de_neto: descuento('Ajuste del neto'),
  // E4 (Acuerdo 1421 del IGSS, arts. 3 y 6; por cotejar con el texto oficial): la cuota laboral que no cupo en el neto la asume el patrono; nunca se le cobra después.
  igss_laboral_asumida: aporte('Cuota laboral del IGSS asumida por el patrono'),
  igss_patronal: aporte('Cuota patronal del IGSS'),
  irtra: aporte('Aporte al IRTRA'),
  intecap: aporte('Aporte al INTECAP'),
  provision_aguinaldo: provision('Provisión de aguinaldo'),
  provision_bono_14: provision('Provisión de bono 14'),
  provision_vacaciones: provision('Provisión de vacaciones'),
  provision_indemnizacion: provision('Provisión de indemnización'),
  // C16: las cuotas del IGSS, IRTRA e INTECAP que no se cotizaron; contra un gasto no deducible, no contra una cuenta de pasivo de prestaciones.
  provision_cuotas_omitidas: provision('Provisión de cuotas omitidas (sin IGSS)'),
} as const satisfies Record<string, DefinicionDeNaturaleza>;

export type Naturaleza = keyof typeof NATURALEZAS;

export const NATURALEZAS_VALIDAS = Object.keys(NATURALEZAS) as [Naturaleza, ...Naturaleza[]];

/** La definición de la naturaleza, o `undefined` si el texto no es una (nunca resuelve claves heredadas como `__proto__`). */
export function definicionDeNaturaleza(naturaleza: string): DefinicionDeNaturaleza | undefined {
  if (!Object.hasOwn(NATURALEZAS, naturaleza)) return undefined;
  return (NATURALEZAS as Record<string, DefinicionDeNaturaleza>)[naturaleza];
}

export const AFECTACIONES_DE_SEGURIDAD_SOCIAL_QUITADA =
  'Según el Reglamento del IGSS (Acuerdo 1421, art. 4), es salario todo pago al trabajador sea cual fuere su nombre. Excluirlo puede generar cuotas atrasadas con recargos.';

/** Si la naturaleza devuelve lo descontado de más (el reintegro): no es salario. */
export const devuelveDescuento = (naturaleza: string): boolean =>
  definicionDeNaturaleza(naturaleza)?.devuelveDescuento === true;

const NATURALEZAS_DE_EMBARGO: readonly string[] = ['embargo_alimentos', 'embargo_judicial'];

/** Si la naturaleza es de un embargo (de alimentos o común). */
export const esNaturalezaDeEmbargo = (naturaleza: string): boolean => NATURALEZAS_DE_EMBARGO.includes(naturaleza);

/** La naturaleza que se informa afuera sin permiso de ver embargos: el de alimentos sale como judicial (CT art. 102). */
export const naturalezaSinDetalleDeEmbargo = (naturaleza: Naturaleza): Naturaleza =>
  esNaturalezaDeEmbargo(naturaleza) ? 'embargo_judicial' : naturaleza;
