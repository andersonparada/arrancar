import { ROLES_DE_CUENTA, type RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';

/** Cómo se usa un rol de sistema: quién lo necesita y qué lleva (`docs/modulos/diseno-contabilidad.md` §3.9). */
export interface DefinicionDeRol {
  nombre: string;
  /** Las claves de los módulos que lo usan; la pantalla de enlaces lo enseña si alguno está activo. */
  modulos: readonly string[];
  /** Si se puede enlazar por llave (cuenta bancaria, categoría, regla…); sin llave rige para todas. */
  admiteLlave: boolean;
  /** Qué elige la llave (para la pantalla): «Cuenta bancaria», «Categoría de proveedor»… */
  nombreDeLlave: string | null;
  /**
   * Un auxiliar lleva el detalle de la cuenta: al enlazarla queda marcada como cuenta de control. Lo es solo si un módulo
   * responde su saldo por rol y llave, ese módulo registra lo que lo aumenta y lo que lo extingue, y nadie necesita
   * partida manual en la cuenta en la operación normal (dictamen del contador, §5.3).
   */
  esDeAuxiliar: boolean;
  /** Sin enlace el hecho se contabiliza igual con otra regla (p. ej. el IVA no acreditable va al costo de la línea). */
  opcional: boolean;
  /** Solo en los opcionales: qué pasa sin enlace, dicho para el usuario («el IVA no acreditable se suma al costo…»). */
  siFalta: string | null;
  /**
   * La llave del hecho puede venir vacía (proveedor sin categoría, caja chica sin fondo), así que la cuenta general es
   * obligatoria aunque cada registro tenga la suya.
   */
  generalObligatoria: boolean;
  /** Solo aplica a ciertas empresas (crédito fiscal, sociedades, NIIF…): sin dato fiscal para decidirlo, se exige al llegar el primer hecho. */
  segunOperacion: boolean;
  /** Solo admite una cuenta de resultados de naturaleza acreedora (de ingreso). */
  soloIngresos: boolean;
}

interface Opciones {
  llave?: string;
  auxiliar?: boolean;
  opcional?: boolean;
  siFalta?: string;
  generalObligatoria?: boolean;
  segunOperacion?: boolean;
  soloIngresos?: boolean;
}

const rol = (nombre: string, modulos: readonly string[], opciones: Opciones = {}): DefinicionDeRol => {
  const propias = {
    auxiliar: false,
    opcional: false,
    generalObligatoria: false,
    segunOperacion: false,
    soloIngresos: false,
    ...opciones,
  };
  return {
    nombre,
    modulos,
    admiteLlave: propias.llave !== undefined,
    nombreDeLlave: propias.llave ?? null,
    esDeAuxiliar: propias.auxiliar,
    opcional: propias.opcional,
    siFalta: propias.opcional ? (propias.siFalta ?? null) : null,
    generalObligatoria: propias.generalObligatoria,
    segunOperacion: propias.segunOperacion,
    soloIngresos: propias.soloIngresos,
  };
};

const COMPRAS = 'libro-de-compras';
const PAGAR = 'cuentas-por-pagar';
const LIQUIDAR = 'cuentas-por-liquidar';
const CAJA = 'caja-chica';
const ACTIVOS = 'activos-fijos';
const BANCOS = 'bancos';
const PLANILLA = 'planilla';
const CULTIVOS = ['cultivos'];
const PROPIOS = ['contabilidad'];

/** Los roles de Cultivos (`docs/modulos/diseno-cultivos.md` §4.3); sus nombres siguen la presentación que pidió el contador. */
const ROLES_DE_CULTIVOS = {
  cultivos_en_proceso: rol(
    'Activos biológicos corrientes (cultivo en pie; fiscal: producción en proceso, LAT art. 42 num. 3)',
    CULTIVOS,
    { llave: 'Cultivo', auxiliar: true },
  ),
  plantaciones_en_formacion: rol(
    'Plantaciones en desarrollo (activo biológico no corriente o PPE en construcción, sección 17)',
    CULTIVOS,
    { llave: 'Cultivo', auxiliar: true },
  ),
  jornales_por_pagar: rol('Jornales por pagar', CULTIVOS),
  costos_agricolas_por_distribuir: rol('Costos agrícolas por distribuir (bolsa común de la finca)', CULTIVOS, {
    llave: 'Localidad',
    auxiliar: true,
  }),
  perdidas_agricolas: rol('Pérdidas agrícolas', CULTIVOS, { llave: 'Soporte de la pérdida (con acta o sin acta)' }),
  variacion_de_produccion_agricola: rol('Variación de la producción agrícola', CULTIVOS),
  costos_agricolas_no_absorbidos: rol('Costos agrícolas no absorbidos (tierra sin sembrar)', CULTIVOS, {
    llave: 'Localidad',
  }),
  prestaciones_por_pagar: rol('Prestaciones por pagar de jornales (provisión)', CULTIVOS),
  cuotas_patronales_por_pagar: rol('Cuotas patronales por pagar de jornales (provisión)', CULTIVOS),
  otros_ingresos_de_subproductos: rol('Otros ingresos: subproductos de ciclos cerrados', CULTIVOS, {
    opcional: true,
    siFalta: 'el subproducto de un ciclo cerrado acredita la cuenta de «Otros ingresos»',
    soloIngresos: true,
  }),
  deterioro_de_produccion_agricola: rol('Deterioro de la producción agrícola', CULTIVOS),
  ingresos_por_produccion_en_formacion: rol('Ingresos por producción en formación', CULTIVOS, {
    segunOperacion: true,
  }),
  renta_en_especie_por_pagar: rol('Renta en especie por pagar', CULTIVOS, { segunOperacion: true }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;

/**
 * Los roles de Planilla (`docs/modulos/diseno-planilla.md` §9.3; dictamen del contador del 2026-12-15). Los pasivos con
 * detalle por persona o por mes son de auxiliar: Planilla responde su saldo y registra lo que los aumenta y los extingue.
 */
const ROLES_DE_PLANILLA = {
  planilla_administracion: rol('Sueldos y cargas de administración', [PLANILLA], { llave: 'Concepto de planilla' }),
  planilla_ventas: rol('Sueldos y cargas de ventas', [PLANILLA], { llave: 'Concepto de planilla' }),
  mano_de_obra_de_produccion: rol('Mano de obra de producción (sin módulo de rubro)', [PLANILLA], {
    llave: 'Concepto de planilla',
  }),
  mano_de_obra_por_asignar: rol('Mano de obra por asignar (transitoria, la absorbe el módulo de rubro)', [PLANILLA], {
    llave: 'Localidad',
    segunOperacion: true,
  }),
  sueldos_por_pagar: rol('Sueldos por pagar', [PLANILLA]),
  cuotas_de_seguridad_social_por_pagar: rol('Cuotas de seguridad social por pagar', [PLANILLA], {
    llave: 'Cuota',
  }),
  isr_de_asalariados_por_pagar: rol('ISR retenido a asalariados por pagar', [PLANILLA]),
  retenciones_a_terceros_por_pagar: rol('Retenciones a terceros por pagar (embargos, préstamos, sindicato)', [
    PLANILLA,
  ]),
  provision_aguinaldo: rol('Provisión de aguinaldo', [PLANILLA], { auxiliar: true }),
  provision_bono_14: rol('Provisión de Bono 14', [PLANILLA], { auxiliar: true }),
  provision_vacaciones: rol('Provisión de vacaciones', [PLANILLA], { auxiliar: true }),
  provision_indemnizacion: rol('Provisión de indemnización', [PLANILLA], { auxiliar: true }),
  provision_cuotas_omitidas: rol('Provisión de cuotas omitidas del IGSS', [PLANILLA], { segunOperacion: true }),
  gasto_no_deducible_de_planilla: rol('Gasto no deducible de planilla', [PLANILLA], {
    opcional: true,
    siFalta: 'el gasto de las cuotas omitidas va a pérdidas no deducibles, nunca a una cuenta deducible',
  }),
  efectivo_para_planilla: rol('Efectivo para planilla (retiros)', [PLANILLA]),
  caja_general_de_planilla: rol('Caja general de planilla (pagos sin banco)', [PLANILLA]),
  especie_entregada_al_personal: rol('Especie entregada al personal', [PLANILLA], { segunOperacion: true }),
  ajustes_de_neto_de_planilla: rol('Ajustes del neto de planilla', [PLANILLA], {
    llave: 'Concepto de planilla',
    segunOperacion: true,
  }),
  prestamos_y_deudas_de_empleados: rol('Préstamos y deudas de empleados con el patrono', [PLANILLA], {
    opcional: true,
    siFalta:
      'usa la cuenta de «Cuentas por cobrar a empleados»; enlácelo para separar los préstamos y las deudas de los anticipos de salario',
  }),
  cuota_laboral_asumida_por_el_patrono: rol('Cuota laboral del IGSS asumida por el patrono', [PLANILLA], {
    opcional: true,
    siFalta:
      'va a «Gasto no deducible de planilla» (la LAT deduce las cuotas patronales, no la laboral que asume el patrono)',
  }),
  recuperacion_de_danos: rol('Recuperación de daños cobrados al personal', [PLANILLA], {
    opcional: true,
    siFalta: 'va a «Otros ingresos»',
  }),
  recuperacion_de_provisiones_laborales: rol('Recuperación de provisiones laborales', [PLANILLA], {
    opcional: true,
    siFalta:
      'lo que se libera de una provisión de producción baja el gasto de su naturaleza (cambio de estimación, sección 10.16 de la NIIF para las PYMES)',
  }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;

/** Todos los roles de sistema, con lo que la pantalla de enlaces necesita saber de cada uno. */
export const DEFINICIONES_DE_ROLES: Readonly<Record<RolDeCuenta, DefinicionDeRol>> = {
  proveedores: rol('Proveedores', [COMPRAS, PAGAR], {
    llave: 'Categoría de proveedor',
    auxiliar: true,
    generalObligatoria: true,
  }),
  iva_credito_fiscal: rol('IVA crédito fiscal', [COMPRAS], { segunOperacion: true }),
  iva_no_acreditable: rol('IVA no acreditable', [COMPRAS], {
    opcional: true,
    siFalta: 'el IVA no acreditable se suma al costo o gasto de cada línea',
  }),
  retencion_por_pagar: rol('Retención por pagar', [COMPRAS, CAJA], {
    llave: 'Regla de retención',
    auxiliar: true,
    segunOperacion: true,
  }),
  gasto_por_concepto: rol('Gasto por concepto del libro', [COMPRAS], { llave: 'Concepto de gasto' }),
  documentos_por_asignar: rol('Documentos por asignar', [COMPRAS, CAJA, LIQUIDAR], { auxiliar: true }),
  puente_compras_de_activos: rol('Puente de compras de activos', [COMPRAS, ACTIVOS]),
  pagos_por_aplicar: rol('Pagos por aplicar', [BANCOS, PAGAR], { auxiliar: true }),
  saldos_por_regularizar: rol('Saldos por regularizar', [BANCOS, PAGAR]),
  efectivo_para_pagos: rol('Efectivo para pagos', [BANCOS, PAGAR], { auxiliar: true }),
  cuenta_bancaria: rol('Cuenta bancaria', [BANCOS, PAGAR, LIQUIDAR, CAJA, PLANILLA], {
    llave: 'Cuenta bancaria',
    auxiliar: true,
  }),
  concepto_bancario: rol('Concepto bancario', [BANCOS], { llave: 'Concepto bancario' }),
  isr_sobre_intereses: rol('ISR sobre intereses (gasto)', [BANCOS]),
  fondos_en_transito: rol('Fondos en tránsito', [BANCOS]),
  apertura_por_regularizar: rol('Apertura por regularizar', [PAGAR, ...CULTIVOS]),
  retenciones_de_apertura: rol('Retenciones de apertura', [PAGAR], { segunOperacion: true }),
  iva_por_rectificar: rol('IVA por rectificar', [COMPRAS]),
  caja_chica: rol('Caja chica', [CAJA], { llave: 'Fondo', auxiliar: true, generalObligatoria: true }),
  anticipos_por_liquidar: rol('Anticipos por liquidar', [LIQUIDAR, PAGAR, CAJA], { auxiliar: true }),
  cuentas_por_cobrar_a_empleados: rol('Cuentas por cobrar a empleados', [LIQUIDAR, PAGAR, CAJA, PLANILLA]),
  perdidas_no_deducibles: rol('Pérdidas no deducibles', [CAJA, LIQUIDAR, PAGAR, PLANILLA]),
  otros_ingresos: rol('Otros ingresos', [CAJA, LIQUIDAR, PAGAR, PLANILLA, COMPRAS, ACTIVOS, ...CULTIVOS]),
  puente_de_apertura: rol('Puente de apertura', PROPIOS),
  activo_fijo: rol('Activo fijo', [ACTIVOS], { llave: 'Clase de activo', auxiliar: true }),
  depreciacion_acumulada: rol('Depreciación acumulada', [ACTIVOS], { llave: 'Clase de activo', auxiliar: true }),
  gasto_de_depreciacion: rol('Gasto de depreciación', [ACTIVOS], { llave: 'Clase de activo' }),
  construcciones_en_curso: rol('Construcciones en curso', [ACTIVOS], { auxiliar: true }),
  resultado_en_venta_de_activos: rol('Resultado en venta de activos', [ACTIVOS]),
  perdida_en_baja_de_activos: rol('Pérdida en baja de activos', [ACTIVOS]),
  iva_debito_fiscal: rol('IVA débito fiscal', [ACTIVOS]),
  cuentas_por_cobrar_otras: rol('Cuentas por cobrar (otras)', [ACTIVOS]),
  diferencial_realizado_ganancia: rol('Diferencial realizado (ganancia)', ['multimoneda']),
  diferencial_realizado_perdida: rol('Diferencial realizado (pérdida)', ['multimoneda']),
  diferencial_no_realizado_ganancia: rol('Diferencial no realizado (ganancia)', ['multimoneda']),
  diferencial_no_realizado_perdida: rol('Diferencial no realizado (pérdida)', ['multimoneda']),
  isr_gasto_corriente: rol('ISR gasto corriente', PROPIOS),
  isr_por_pagar: rol('ISR por pagar', PROPIOS),
  isr_diferido_resultado: rol('ISR diferido (resultado)', PROPIOS, { segunOperacion: true }),
  isr_diferido_activo: rol('ISR diferido activo', PROPIOS, { segunOperacion: true }),
  isr_diferido_pasivo: rol('ISR diferido pasivo', PROPIOS, { segunOperacion: true }),
  resultado_del_ejercicio: rol('Resultado del ejercicio', PROPIOS),
  resultados_acumulados: rol('Resultados acumulados', PROPIOS),
  ajustes_de_ejercicios_anteriores: rol('Ajustes de ejercicios anteriores', PROPIOS),
  reserva_legal: rol('Reserva legal', PROPIOS, { segunOperacion: true }),
  ...ROLES_DE_CULTIVOS,
  ...ROLES_DE_PLANILLA,
};

/** Los roles que un conjunto de módulos activos necesita, en el orden del catálogo. */
export function rolesDeLosModulos(activos: ReadonlySet<string>): RolDeCuenta[] {
  return ROLES_DE_CUENTA.filter((clave) => DEFINICIONES_DE_ROLES[clave].modulos.some((modulo) => activos.has(modulo)));
}
