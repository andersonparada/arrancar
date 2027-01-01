import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type DefinicionDeRol } from './definicion-de-rol.js';

const COBRAR = ['cuentas-por-cobrar'];
/** Con «Compras ya pagadas» el libro también saca dinero guardado o anota el que puso el dueño o un socio. */
const COBRAR_Y_COMPRAS = [...COBRAR, 'libro-de-compras'];
const VENTAS = ['cuentas-por-cobrar', 'libro-de-ventas'];
/** Solo se enlazan cuando llega un hecho que los usa. */
const AL_USARSE = { segunOperacion: true };
/** Lo que solo nace de certificar desde la venta: sin Factura electrónica ni se ofrece ni se nombra. */
const DE_FEL = { ...AL_USARSE, exige: ['facturacion-fel'] };

/**
 * Los roles de Ventas y cobros (VCJ-12). Clientes y anticipos son cuentas de auxiliar; el dinero guardado no, porque
 * suele compartir la cuenta de Caja: se compara al cerrar el mes.
 */
export const ROLES_DE_VENTAS = {
  clientes: rol('Clientes', VENTAS, { ...AL_USARSE, auxiliar: true }),
  anticipos_de_clientes: rol('Anticipos de clientes', COBRAR, { ...AL_USARSE, auxiliar: true }),
  ingresos_por_ventas: rol('Ingresos por ventas', VENTAS, {
    ...AL_USARSE,
    llave: 'Concepto de ingreso',
    soloIngresos: true,
  }),
  valores_por_depositar: rol('Dinero guardado (efectivo y cheques por depositar)', COBRAR, AL_USARSE),
  caja_de_ventas: rol('Caja de los turnos de venta', COBRAR, AL_USARSE),
  banco_sin_modulo: rol('Cobros por banco sin cuenta bancaria identificada', COBRAR, AL_USARSE),
  iva_retenido_por_acreditar: rol('Retenciones de IVA por acreditar', COBRAR, AL_USARSE),
  isr_retenido_por_acreditar: rol('Retenciones de ISR por acreditar', COBRAR, AL_USARSE),
  faltantes_de_caja: rol('Faltantes de caja', COBRAR, AL_USARSE),
  sobrantes_de_caja: rol('Sobrantes de caja', COBRAR, AL_USARSE),
  efectivo_en_transito_a_caja: rol('Efectivo en tránsito a caja', COBRAR, AL_USARSE),
  salidas_por_clasificar: rol('Salidas de dinero por clasificar', COBRAR_Y_COMPRAS, AL_USARSE),
  gastos_del_dinero_guardado: rol('Gastos pagados con el dinero guardado', COBRAR, {
    llave: 'Concepto de caja',
    opcional: true,
    siFalta: 'el gasto va a Pérdidas no deducibles',
    sinIngresos: true,
  }),
  cuentas_por_cobrar_a_socios: rol('Cuentas por cobrar a los socios', COBRAR, AL_USARSE),
  cuentas_por_pagar_a_socios: rol('Cuentas por pagar a los socios', COBRAR_Y_COMPRAS, AL_USARSE),
  aportes_del_propietario: rol('Aportes de capital del propietario', COBRAR_Y_COMPRAS, AL_USARSE),
  ventas_por_certificar: rol('Ventas por certificar', COBRAR, DE_FEL),
  clientes_por_facturar: rol('Clientes por facturar', COBRAR, { ...DE_FEL, auxiliar: true }),
  tarjeta_por_liquidar: rol('Tarjeta por liquidar', COBRAR, DE_FEL),
  iva_pendiente_de_documentar: rol('IVA pendiente de documentar', COBRAR, AL_USARSE),
  devoluciones_por_regularizar: rol('Devoluciones por regularizar', COBRAR, DE_FEL),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;
