import { ROLES_DE_CUENTA, type RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type DefinicionDeRol } from './definicion-de-rol.js';
import { ROLES_DE_INVENTARIOS } from './roles-de-inventarios.js';
import { LLAVE_DE_RECUPERACION } from './hechos/reglas/recuperacion-de-costos.js';
import { ROLES_DE_COSTOS_DE_ACTIVOS } from './roles-de-activos.js';
import { ROLES_DE_PLANILLA } from './roles-de-planilla.js';
import { ROLES_DE_PRODUCCION } from './roles-de-produccion.js';
import { ROLES_DE_VENTAS } from './roles-de-ventas.js';

export type { DefinicionDeRol } from './definicion-de-rol.js';

const COMPRAS = 'libro-de-compras';
const PAGAR = 'cuentas-por-pagar';
const LIQUIDAR = 'cuentas-por-liquidar';
const CAJA = 'caja-chica';
const ACTIVOS = 'activos-fijos';
const BANCOS = 'bancos';
const PLANILLA = 'planilla';
const INVENTARIOS = 'inventarios';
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
  // Un gasto en ventas rebaja el ingreso y esconde el gasto; el activo, el pasivo y el capital sí se admiten (QA-16).
  gasto_por_concepto: rol('Gasto por concepto del libro', [COMPRAS, INVENTARIOS], {
    llave: 'Concepto de gasto',
    sinIngresos: true,
    ingresosPorRubro: true,
  }),
  documentos_por_asignar: rol('Documentos por asignar', [COMPRAS, CAJA, LIQUIDAR], { auxiliar: true }),
  puente_compras_de_activos: rol('Puente de compras de activos', [COMPRAS, ACTIVOS], {
    soloRubros: ['propiedad_planta_y_equipo', 'otros_activos'],
  }),
  pagos_por_aplicar: rol('Pagos por aplicar', [BANCOS, PAGAR], { auxiliar: true }),
  saldos_por_regularizar: rol('Saldos por regularizar', [BANCOS, PAGAR]),
  efectivo_para_pagos: rol('Efectivo para pagos', [BANCOS, PAGAR], { auxiliar: true }),
  cuenta_bancaria: rol('Cuenta bancaria', [BANCOS, PAGAR, LIQUIDAR, CAJA, 'cuentas-por-cobrar'], {
    llave: 'Cuenta bancaria',
    auxiliar: true,
  }),
  concepto_bancario: rol('Concepto bancario', [BANCOS], { llave: 'Concepto bancario' }),
  isr_sobre_intereses: rol('ISR sobre intereses (gasto)', [BANCOS]),
  fondos_en_transito: rol('Fondos en tránsito', [BANCOS]),
  apertura_por_regularizar: rol('Apertura por regularizar', [PAGAR, ...CULTIVOS, INVENTARIOS, COMPRAS, ACTIVOS]),
  retenciones_de_apertura: rol('Retenciones de apertura', [PAGAR], { segunOperacion: true }),
  iva_por_rectificar: rol('IVA por rectificar', [COMPRAS]),
  caja_chica: rol('Caja chica', [CAJA], { llave: 'Fondo', auxiliar: true, generalObligatoria: true }),
  anticipos_por_liquidar: rol('Anticipos por liquidar', [LIQUIDAR, PAGAR, CAJA], { auxiliar: true }),
  cuentas_por_cobrar_a_empleados: rol('Cuentas por cobrar a empleados', [LIQUIDAR, PAGAR, CAJA, PLANILLA]),
  efectivo_de_compras_pagadas: rol('Efectivo de compras ya pagadas', [COMPRAS], { segunOperacion: true }),
  banco_de_compras_pagadas: rol('Banco de compras ya pagadas', [COMPRAS], { segunOperacion: true }),
  compras_pagadas_por_aclarar: rol('Compras pagadas por aclarar', [COMPRAS], { segunOperacion: true }),
  perdidas_no_deducibles: rol('Pérdidas no deducibles', [
    COMPRAS,
    'cuentas-por-cobrar',
    CAJA,
    LIQUIDAR,
    PAGAR,
    PLANILLA,
    INVENTARIOS,
  ]),
  otros_ingresos: rol(
    'Otros ingresos',
    ['cuentas-por-cobrar', CAJA, LIQUIDAR, PAGAR, PLANILLA, COMPRAS, ACTIVOS, INVENTARIOS, ...CULTIVOS],
    {
      soloIngresos: true,
      // Llave opcional: sin enlace propio, lo recuperado de años anteriores usa la cuenta general (decisión 10).
      llave: 'Recuperación de costos',
      cuentasPorLlave: {
        [LLAVE_DE_RECUPERACION]: {
          soloRubros: null,
          sinIngresos: false,
          soloIngresos: true,
          siFalta: 'usa la cuenta general de «Otros ingresos»',
        },
      },
    },
  ),
  puente_de_apertura: rol('Puente de apertura', [...PROPIOS, 'cuentas-por-cobrar']),
  activo_fijo: rol('Activo fijo', [ACTIVOS], { llave: 'Clase de activo', auxiliar: true }),
  depreciacion_acumulada: rol('Depreciación acumulada', [ACTIVOS], { llave: 'Clase de activo', auxiliar: true }),
  gasto_de_depreciacion: rol('Gasto de depreciación', [ACTIVOS], { llave: 'Clase de activo' }),
  construcciones_en_curso: rol('Construcciones en curso', [ACTIVOS, INVENTARIOS], { auxiliar: true }),
  resultado_en_venta_de_activos: rol('Resultado en venta de activos', [ACTIVOS]),
  perdida_en_baja_de_activos: rol('Pérdida en baja de activos', [ACTIVOS]),
  iva_debito_fiscal: rol('IVA débito fiscal', [ACTIVOS, 'libro-de-ventas']),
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
  resultado_del_ejercicio: rol('Resultado del ejercicio', PROPIOS, { soloRubros: ['resultado_del_ejercicio'] }),
  resultados_acumulados: rol('Resultados acumulados', PROPIOS, { soloRubros: ['resultados_acumulados'] }),
  ajustes_de_ejercicios_anteriores: rol('Ajustes de ejercicios anteriores', PROPIOS, {
    soloRubros: ['resultados_acumulados'],
  }),
  reserva_legal: rol('Reserva legal', PROPIOS, { segunOperacion: true, soloRubros: ['reservas'] }),
  capital_del_propietario: rol('Capital del propietario', PROPIOS, {
    opcional: true,
    siFalta: 'la ganancia o pérdida del año se queda en Resultados acumulados',
    soloRubros: ['capital'],
  }),
  ...ROLES_DE_CULTIVOS,
  ...ROLES_DE_PLANILLA,
  ...ROLES_DE_INVENTARIOS,
  ...ROLES_DE_COSTOS_DE_ACTIVOS,
  ...ROLES_DE_VENTAS,
  ...ROLES_DE_PRODUCCION,
};

/** El módulo activo bajo el que se muestra el rol; `null` si con estos módulos no hace falta. */
export function moduloDelRol(clave: RolDeCuenta, activos: ReadonlySet<string>): string | null {
  const { modulos, exige } = DEFINICIONES_DE_ROLES[clave];
  if (!exige.every((modulo) => activos.has(modulo))) return null;
  return modulos.find((modulo) => activos.has(modulo)) ?? null;
}

/** Los roles que un conjunto de módulos activos necesita, en el orden del catálogo. */
export function rolesDeLosModulos(activos: ReadonlySet<string>): RolDeCuenta[] {
  return ROLES_DE_CUENTA.filter((clave) => moduloDelRol(clave, activos) !== null);
}
