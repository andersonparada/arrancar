/** Qué cuenta cumple cada rol del sistema en una empresa de la oficina. */
import { libroDeExcel } from '../excel.js';
import type { EmpresaDeLaOficina } from './datos.js';
import { codigoDe } from './nomenclatura.js';

/** El rol, la llave por su nombre (vacía si es la de todo el rol) y el nombre de la cuenta. */
export type Enlace = [rol: string, llave: string, cuenta: string];

const PROPIOS: readonly Enlace[] = [
  ['puente_de_apertura', '', 'Puente de apertura'],
  ['resultado_del_ejercicio', '', 'Resultado del ejercicio'],
  ['resultados_acumulados', '', 'Resultados acumulados'],
  ['reserva_legal', '', 'Reserva legal'],
  ['isr_gasto_corriente', '', 'Gasto de ISR'],
  ['isr_por_pagar', '', 'ISR por pagar'],
  ['proveedores', '', 'Proveedores'],
  ['iva_credito_fiscal', '', 'IVA crédito fiscal'],
  ['clientes', '', 'Clientes'],
  ['ingresos_por_ventas', '', 'Ventas'],
  ['iva_debito_fiscal', '', 'IVA débito fiscal'],
  ['retencion_por_pagar', '', 'Retenciones de ISR por pagar'],
];

const GASTO_DE_PLANILLA: readonly [llave: string, cuenta: string][] = [
  ['', 'Sueldos'],
  ['Bonificación incentivo', 'Bonificación incentivo'],
  ['Cuota patronal del IGSS', 'Cuotas patronales'],
  ['Aporte al IRTRA', 'Cuotas patronales'],
  ['Aporte al INTECAP', 'Cuotas patronales'],
  ['Aguinaldo', 'Aguinaldo'],
  ['Provisión de aguinaldo', 'Aguinaldo'],
  ['Provisión de bono 14', 'Bono 14'],
  ['Provisión de vacaciones', 'Vacaciones'],
  ['Provisión de indemnización', 'Indemnización'],
];

/** Los jornaleros de producción, si la oficina los agrega, cargan a las mismas cuentas de gasto. */
const ROLES_DEL_GASTO = ['planilla_administracion', 'mano_de_obra_de_produccion'];

const PLANILLA: readonly Enlace[] = [
  ...ROLES_DEL_GASTO.flatMap((rol) => GASTO_DE_PLANILLA.map(([llave, cuenta]): Enlace => [rol, llave, cuenta])),
  ['sueldos_por_pagar', '', 'Sueldos por pagar'],
  ...[
    'Cuota laboral del IGSS',
    'Cuota patronal del IGSS',
    'IRTRA',
    'INTECAP',
    'Ajuste a la cuota mínima del IGSS (patrono)',
  ].map((llave): Enlace => ['cuotas_de_seguridad_social_por_pagar', llave, 'Cuotas del IGSS por pagar']),
  ['isr_de_asalariados_por_pagar', '', 'ISR retenido a asalariados por pagar'],
  ['efectivo_para_planilla', '', 'Efectivo para planilla'],
  ['provision_aguinaldo', '', 'Provisión de aguinaldo'],
  ['provision_bono_14', '', 'Provisión de Bono 14'],
  ['provision_vacaciones', '', 'Provisión de vacaciones'],
  ['provision_indemnizacion', '', 'Provisión de indemnización'],
  ['cuentas_por_cobrar_a_empleados', '', 'Cuentas por cobrar a empleados'],
  ['perdidas_no_deducibles', '', 'Pérdidas no deducibles'],
];

/** La cuenta de cada concepto de Bancos de la demo. */
const CUENTA_DEL_CONCEPTO: Record<string, string> = {
  'Cobro a clientes': 'Clientes',
  'IVA por pagar': 'IVA por pagar',
  'ISR por pagar': 'ISR por pagar',
  'Retenciones de ISR por pagar': 'Retenciones de ISR por pagar',
};

export interface Llaves {
  cuentaBancaria: string;
  gastos: readonly string[];
  conceptosDeBancos: readonly string[];
}

export function enlacesDe(empresa: EmpresaDeLaOficina, llaves: Llaves): Enlace[] {
  return [
    ...PROPIOS,
    ['cuenta_bancaria', llaves.cuentaBancaria, 'Bancos'],
    ...llaves.gastos.map((nombre): Enlace => ['gasto_por_concepto', nombre, nombre]),
    ...llaves.conceptosDeBancos.map((nombre): Enlace => ['concepto_bancario', nombre, CUENTA_DEL_CONCEPTO[nombre]!]),
    ...(empresa.llevaPlanilla ? PLANILLA : []),
  ];
}

export const libroDeEnlaces = (enlaces: readonly Enlace[]): Promise<Buffer> =>
  libroDeExcel(
    ['Rol', 'Llave', 'Cuenta'],
    enlaces.map(([rol, llave, cuenta]) => [rol, llave, codigoDe(cuenta)]),
  );
