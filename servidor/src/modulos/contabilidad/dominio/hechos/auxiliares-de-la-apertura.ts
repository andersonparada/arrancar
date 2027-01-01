import { ReglaDeNegocioInfringida } from '../../../core/compartido/dominio/errores.js';
import type { RolDeCuenta } from '../../../core/contratos/contabilidad.contratos.js';

/**
 * Quién puso en la apertura el saldo de un rol: un módulo (el de la clave, o el destino del documento), el contador
 * (el IVA, que no tiene auxiliar), un módulo cuyo paso aún no sabe corregirlo, o nadie (CT-ORI-h).
 */
export type Informante =
  | { tipo: 'modulo'; modulo: string }
  | { tipo: 'destino' }
  | { tipo: 'contador' }
  | { tipo: 'paso_pendiente' }
  | { tipo: 'nadie' };

const DE_UN_MODULO: Partial<Record<RolDeCuenta, string>> = {
  proveedores: 'cuentas-por-pagar',
  puente_compras_de_activos: 'activos-fijos',
  puente_compras_de_inventario: 'inventarios',
  mercaderia_recibida_por_facturar: 'inventarios',
  inventario: 'inventarios',
  estimacion_de_deterioro_de_inventarios: 'inventarios',
  cuenta_bancaria: 'bancos',
  caja_chica: 'caja-chica',
  anticipos_por_liquidar: 'cuentas-por-liquidar',
  cultivos_en_proceso: 'cultivos',
  plantaciones_en_formacion: 'cultivos',
  costos_agricolas_por_distribuir: 'cultivos',
  clientes: 'cuentas-por-cobrar',
  anticipos_de_clientes: 'cuentas-por-cobrar',
  provision_aguinaldo: 'planilla',
  provision_bono_14: 'planilla',
  provision_vacaciones: 'planilla',
  provision_indemnizacion: 'planilla',
};

const DEL_CONTADOR: readonly RolDeCuenta[] = ['iva_credito_fiscal', 'iva_por_rectificar'];

/** Los informa un módulo, pero ningún paso sabe todavía deshacerlos: nunca van a la transitoria. */
const DE_UN_PASO_PENDIENTE: readonly RolDeCuenta[] = [
  'retenciones_de_apertura',
  'activo_fijo',
  'depreciacion_acumulada',
  'construcciones_en_curso',
];

/** Lo que ningún módulo informa en la apertura: su línea va a la transitoria. */
const DE_NADIE: readonly RolDeCuenta[] = [
  'capital_del_propietario',
  'iva_no_acreditable',
  'retencion_por_pagar',
  'gasto_por_concepto',
  'costos_manuales_de_activos',
  'pagos_por_aplicar',
  'saldos_por_regularizar',
  'efectivo_para_pagos',
  'concepto_bancario',
  'isr_sobre_intereses',
  'fondos_en_transito',
  'apertura_por_regularizar',
  'cuentas_por_cobrar_a_empleados',
  'perdidas_no_deducibles',
  'otros_ingresos',
  'puente_de_apertura',
  'gasto_de_depreciacion',
  'resultado_en_venta_de_activos',
  'perdida_en_baja_de_activos',
  'iva_debito_fiscal',
  'cuentas_por_cobrar_otras',
  'diferencial_realizado_ganancia',
  'diferencial_realizado_perdida',
  'diferencial_no_realizado_ganancia',
  'diferencial_no_realizado_perdida',
  'isr_gasto_corriente',
  'isr_por_pagar',
  'isr_diferido_resultado',
  'isr_diferido_activo',
  'isr_diferido_pasivo',
  'resultado_del_ejercicio',
  'resultados_acumulados',
  'ajustes_de_ejercicios_anteriores',
  'reserva_legal',
  'jornales_por_pagar',
  'perdidas_agricolas',
  'variacion_de_produccion_agricola',
  'costos_pasados_a_produccion',
  'variacion_de_produccion',
  'costos_agricolas_no_absorbidos',
  'prestaciones_por_pagar',
  'cuotas_patronales_por_pagar',
  'otros_ingresos_de_subproductos',
  'deterioro_de_produccion_agricola',
  'ingresos_por_produccion_en_formacion',
  'renta_en_especie_por_pagar',
  'planilla_administracion',
  'planilla_ventas',
  'mano_de_obra_de_produccion',
  'mano_de_obra_por_asignar',
  'sueldos_por_pagar',
  'cuotas_de_seguridad_social_por_pagar',
  'isr_de_asalariados_por_pagar',
  'retenciones_a_terceros_por_pagar',
  'provision_cuotas_omitidas',
  'gasto_no_deducible_de_planilla',
  'efectivo_para_planilla',
  'caja_general_de_planilla',
  'especie_entregada_al_personal',
  'ajustes_de_neto_de_planilla',
  'recuperacion_de_provisiones_laborales',
  'prestamos_y_deudas_de_empleados',
  'cuota_laboral_asumida_por_el_patrono',
  'recuperacion_de_danos',
  'costo_de_ventas',
  'entradas_sin_compra',
  'consumo_sin_concepto',
  'retiros_del_propietario',
  'donaciones_y_muestras',
  'faltantes_de_inventario',
  'merma_normal',
  'deterioro_de_inventarios',
  'ingresos_por_ventas',
  'caja_de_ventas',
  'banco_sin_modulo',
  'iva_retenido_por_acreditar',
  'isr_retenido_por_acreditar',
  'faltantes_de_caja',
  'sobrantes_de_caja',
  'efectivo_en_transito_a_caja',
  'salidas_por_clasificar',
  // El efectivo no entra en la apertura: se cuenta el primer día y entra como saldo inicial.
  'valores_por_depositar',
  'gastos_del_dinero_guardado',
  'cuentas_por_cobrar_a_socios',
  'cuentas_por_pagar_a_socios',
  'aportes_del_propietario',
  // Lo de la venta sin factura se deshace al certificarla: ningún saldo suyo entra en la apertura.
  'ventas_por_certificar',
  'clientes_por_facturar',
  'tarjeta_por_liquidar',
  'iva_pendiente_de_documentar',
  'devoluciones_por_regularizar',
  // Lo de «Compras ya pagadas» es efectivo, banco sin módulo o transitoria: nadie lo lleva como auxiliar.
  'efectivo_de_compras_pagadas',
  'banco_de_compras_pagadas',
  'compras_pagadas_por_aclarar',
];

/** Un rol nuevo debe decir quién lo informa antes de poder corregir algo recogido por la apertura. */
export class RolSinClaseEnLaApertura extends ReglaDeNegocioInfringida {
  readonly codigo = 'rol_sin_clase_en_la_apertura';

  constructor(rol: string) {
    super(`No está definido quién informa en la apertura el saldo del rol «${rol}».`, { rol });
  }
}

/** @throws RolSinClaseEnLaApertura si el rol no está en ninguna de las listas: no cae en la transitoria por omisión. */
export function informanteDe(rol: RolDeCuenta): Informante {
  const modulo = DE_UN_MODULO[rol];
  if (modulo) return { tipo: 'modulo', modulo };
  if (rol === 'documentos_por_asignar') return { tipo: 'destino' };
  if (DEL_CONTADOR.includes(rol)) return { tipo: 'contador' };
  if (DE_UN_PASO_PENDIENTE.includes(rol)) return { tipo: 'paso_pendiente' };
  if (DE_NADIE.includes(rol)) return { tipo: 'nadie' };
  throw new RolSinClaseEnLaApertura(rol);
}

/**
 * El módulo que pone en la apertura el saldo del rol para un documento de ese destino; `null` si no es de un módulo.
 * Proveedores lo lleva quien lleva la deuda: Cuentas por pagar o, en las compras ya pagadas, el Libro de compras.
 * @throws RolSinClaseEnLaApertura
 */
export function moduloQueInforma(rol: RolDeCuenta, destino: string): string | null {
  const informante = informanteDe(rol);
  if (informante.tipo === 'destino') return destino;
  if (informante.tipo !== 'modulo') return null;
  return rol === 'proveedores' && destino === 'libro-de-compras' ? destino : informante.modulo;
}
