/** Lo que se sabe de un saldo inicial sin mostrar dinero: solo si cada cifra es o no cero (`docs/modulos/diseno-planilla.md` §29). */
export interface BanderasDeSaldo {
  trabajadorId: string;
  sinProvisiones: boolean;
  sinAguinaldoPendiente: boolean;
  sinBono14Pendiente: boolean;
  vacacionesSinPromedio: boolean;
  vacacionesSobreElTope: boolean;
  sinPromedioDeSeisMeses: boolean;
  conIndemnizacion: boolean;
  conIsr: boolean;
  ordinarioDicEnCero: boolean;
  ordinarioJulEnCero: boolean;
  provisionAguinaldoNoCuadra: boolean;
  provisionBono14NoCuadra: boolean;
  diasSuspendidosSinDeclarar: boolean;
}

export type CodigoDeIncoherencia =
  | 'saldo_sin_provisiones'
  | 'ordinario_desde_diciembre_en_cero'
  | 'ordinario_desde_julio_en_cero'
  | 'provision_aguinaldo_no_cuadra'
  | 'provision_bono_14_no_cuadra'
  | 'dias_suspendidos_sin_declarar'
  | 'aguinaldo_pendiente_esperado'
  | 'bono_14_pendiente_esperado'
  | 'vacaciones_sin_promedio'
  | 'vacaciones_pendientes_altas'
  | 'sin_promedio_de_seis_meses'
  | 'indemnizacion_sin_politica'
  | 'isr_del_anio_con_corte_al_31_12';

/** Un tipo de incoherencia y las personas (ids de trabajador) a las que toca. Nunca lleva dinero. */
export interface Incoherencia {
  codigo: CodigoDeIncoherencia;
  trabajadorIds: string[];
}

export interface ContextoDeCoherencia {
  /** El día anterior a la fecha de inicio de la empresa (`AAAA-MM-DD`). */
  corte: string;
  /** La política `planilla.provisiones.indemnizacion` de la empresa. */
  politicaDeIndemnizacion: 'ninguna' | 'fiscal';
  /** Sin registrar provisiones, lo pagado va al gasto y la provisión declarada no se compara. */
  registraProvisiones: boolean;
}

type Regla = (banderas: BanderasDeSaldo) => boolean;

/** Cada incoherencia que se detecta saldo por saldo. */
const REGLAS_POR_PERSONA: Array<[CodigoDeIncoherencia, Regla]> = [
  ['saldo_sin_provisiones', (b) => b.sinProvisiones],
  ['vacaciones_sin_promedio', (b) => b.vacacionesSinPromedio],
  ['vacaciones_pendientes_altas', (b) => b.vacacionesSobreElTope],
  ['sin_promedio_de_seis_meses', (b) => b.sinPromedioDeSeisMeses],
  ['ordinario_desde_diciembre_en_cero', (b) => b.ordinarioDicEnCero],
  ['ordinario_desde_julio_en_cero', (b) => b.ordinarioJulEnCero],
  ['dias_suspendidos_sin_declarar', (b) => b.diasSuspendidosSinDeclarar],
];

/** La provisión declarada contra ordinario ÷ 12 menos lo ya pagado, solo si la empresa las registra. */
const REGLAS_DE_PROVISION: Array<[CodigoDeIncoherencia, Regla]> = [
  ['provision_aguinaldo_no_cuadra', (b) => b.provisionAguinaldoNoCuadra],
  ['provision_bono_14_no_cuadra', (b) => b.provisionBono14NoCuadra],
];

const mesYDia = (corte: string): string => corte.slice(5);

/** El corte cae entre el 1 de diciembre y el 15 de enero: ya se debía el aguinaldo (Decreto 76-78, art. 2). */
const corteDeAguinaldo = (corte: string): boolean => mesYDia(corte) >= '12-01' || mesYDia(corte) <= '01-15';

/** El corte cae en los primeros 15 días de julio: ya se debía el Bono 14 (Decreto 42-92, art. 3). */
const corteDeBono14 = (corte: string): boolean => mesYDia(corte) >= '07-01' && mesYDia(corte) <= '07-15';

const idsDe = (saldos: readonly BanderasDeSaldo[], regla: Regla): string[] =>
  saldos.filter(regla).map((saldo) => saldo.trabajadorId);

/** Si ningún saldo trae pendiente en una época en que se esperaba, avisa por todas las personas de la carga. */
const sinPendienteEsperado = (saldos: readonly BanderasDeSaldo[], esEpoca: boolean, regla: Regla): string[] =>
  esEpoca && saldos.length > 0 && saldos.every(regla) ? idsDe(saldos, () => true) : [];

/** Lo que se espera de la carga entera o de la política de la empresa, no de una persona. */
function incoherenciasDeLaCargaYLaEmpresa(
  saldos: readonly BanderasDeSaldo[],
  { corte, politicaDeIndemnizacion }: ContextoDeCoherencia,
): Incoherencia[] {
  return [
    {
      codigo: 'aguinaldo_pendiente_esperado',
      trabajadorIds: sinPendienteEsperado(saldos, corteDeAguinaldo(corte), (b) => b.sinAguinaldoPendiente),
    },
    {
      codigo: 'bono_14_pendiente_esperado',
      trabajadorIds: sinPendienteEsperado(saldos, corteDeBono14(corte), (b) => b.sinBono14Pendiente),
    },
    {
      codigo: 'indemnizacion_sin_politica',
      trabajadorIds: politicaDeIndemnizacion === 'ninguna' ? idsDe(saldos, (b) => b.conIndemnizacion) : [],
    },
    {
      codigo: 'isr_del_anio_con_corte_al_31_12',
      trabajadorIds: mesYDia(corte) === '12-31' ? idsDe(saldos, (b) => b.conIsr) : [],
    },
  ];
}

/**
 * Los controles de coherencia de la carga inicial (§29): no bloquean ni piden motivo, solo avisan. Las dos esperas de
 * pendiente (aguinaldo y Bono 14) son de toda la carga: se avisan si ningún saldo trae pendiente en esa época.
 */
export function incoherenciasDeLaCarga(
  saldos: readonly BanderasDeSaldo[],
  contexto: ContextoDeCoherencia,
): Incoherencia[] {
  const reglas = contexto.registraProvisiones ? [...REGLAS_POR_PERSONA, ...REGLAS_DE_PROVISION] : REGLAS_POR_PERSONA;
  const porPersona = reglas.map(([codigo, regla]) => ({ codigo, trabajadorIds: idsDe(saldos, regla) }));
  return [...porPersona, ...incoherenciasDeLaCargaYLaEmpresa(saldos, contexto)].filter(
    ({ trabajadorIds }) => trabajadorIds.length > 0,
  );
}
