import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type DefinicionDeRol } from './definicion-de-rol.js';

const PLANILLA = 'planilla';

/**
 * Los roles de Planilla (`docs/modulos/diseno-planilla.md` §9.3; dictamen del contador del 2026-12-15). Los pasivos con
 * detalle por persona o por mes son de auxiliar: Planilla responde su saldo y registra lo que los aumenta y los extingue.
 */
export const ROLES_DE_PLANILLA = {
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
  efectivo_para_planilla: rol('Efectivo para planilla (retiros)', [PLANILLA], { exige: ['bancos'] }),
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
