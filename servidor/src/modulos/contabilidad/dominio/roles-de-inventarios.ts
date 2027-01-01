import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type CuentasDeLlave, type DefinicionDeRol } from './definicion-de-rol.js';
import { RUBROS_DE_RESULTADOS } from './rubros.js';

const INVENTARIOS = ['inventarios'];
const TAMBIEN_RETIRAN = ['cuentas-por-cobrar', 'contabilidad'];
const DE_RESULTADOS = RUBROS_DE_RESULTADOS;

const AL_PUENTE = 'se usa la cuenta del puente de compras de inventario';

/**
 * Las cuentas de cada causa de una entrada sin compra (C-6); `otra` no tiene límite. La existencia inicial nunca es un
 * ingreso (§24.8-D de Ventas y cobros).
 */
const CUENTAS_POR_CAUSA: Record<string, CuentasDeLlave> = {
  aporte: {
    soloRubros: ['capital', 'aportes_para_futuras_capitalizaciones', 'cuentas_por_pagar_partes_relacionadas'],
    sinIngresos: true,
  },
  produccion_propia: {
    soloRubros: [
      'costo_de_produccion',
      'gastos_de_venta',
      'gastos_de_administracion',
      'otros_gastos',
      'inventarios',
      'activos_biologicos',
    ],
    sinIngresos: true,
  },
  compra_sin_factura: { soloRubros: ['inventarios', 'otros_activos'], sinIngresos: true, siFalta: AL_PUENTE },
  otra: { soloRubros: null, sinIngresos: false, siFalta: AL_PUENTE },
  donacion_recibida: { soloRubros: DE_RESULTADOS, sinIngresos: false, siFalta: 'se usa la cuenta de otros ingresos' },
  existencia_inicial: { soloRubros: null, sinIngresos: true, siFalta: 'se usa la cuenta de apertura por regularizar' },
};

/** Los roles de las partidas de Inventarios (`docs/modulos/diseno-contabilidad.md` §CT-INV.4). */
export const ROLES_DE_INVENTARIOS = {
  inventario: rol('Inventario', INVENTARIOS, {
    llave: 'Tipo de inventario',
    auxiliar: true,
    soloRubros: ['inventarios'],
  }),
  costo_de_ventas: rol('Costo de ventas', INVENTARIOS, {
    llave: 'Tipo de inventario',
    soloRubros: ['costo_de_ventas'],
  }),
  puente_compras_de_inventario: rol('Puente de compras de inventario', INVENTARIOS, {
    auxiliar: true,
    soloRubros: ['inventarios', 'otros_activos'],
  }),
  // Sin su cuenta el hecho espera: la deuda no facturada nunca cae callada al puente.
  mercaderia_recibida_por_facturar: rol('Mercadería recibida por facturar', INVENTARIOS, {
    exige: ['libro-de-compras'],
    auxiliar: true,
    soloRubros: ['proveedores', 'otras_cuentas_por_pagar', 'cuentas_por_pagar_partes_relacionadas'],
  }),
  entradas_sin_compra: rol('Entradas de inventario sin compra', INVENTARIOS, {
    llave: 'Causa de la entrada',
    llaveObligatoria: true,
    cuentasPorLlave: CUENTAS_POR_CAUSA,
  }),
  consumo_sin_concepto: rol('Consumo interno sin concepto de gasto', INVENTARIOS, {
    soloRubros: DE_RESULTADOS,
    sinIngresos: true,
  }),
  // El cierre del ejercicio también salda esta cuenta: se ofrece aunque solo esté Contabilidad.
  retiros_del_propietario: rol('Retiros del propietario o de los socios', [...INVENTARIOS, ...TAMBIEN_RETIRAN], {
    soloRubros: [
      'capital',
      'resultados_acumulados',
      'aportes_para_futuras_capitalizaciones',
      'cuentas_por_cobrar_partes_relacionadas',
      'cuentas_por_pagar_partes_relacionadas',
    ],
  }),
  donaciones_y_muestras: rol('Donaciones y muestras', INVENTARIOS, {
    llave: 'Causa de la salida',
    soloRubros: DE_RESULTADOS,
    sinIngresos: true,
  }),
  faltantes_de_inventario: rol('Faltantes de inventario', INVENTARIOS, {
    llave: 'Soporte del faltante (con soporte o sin soporte)',
    soloRubros: DE_RESULTADOS,
    sinIngresos: true,
    cuentasPorLlave: {
      sin_soporte: {
        soloRubros: DE_RESULTADOS,
        sinIngresos: true,
        siFalta: 'se usa la cuenta de pérdidas no deducibles, no la cuenta general',
      },
    },
  }),
  merma_normal: rol('Merma normal de inventario', INVENTARIOS, { soloRubros: ['costo_de_ventas'], sinIngresos: true }),
  deterioro_de_inventarios: rol('Deterioro de inventarios (gasto)', INVENTARIOS, {
    soloRubros: DE_RESULTADOS,
    sinIngresos: true,
  }),
  estimacion_de_deterioro_de_inventarios: rol('Estimación por deterioro de inventarios', INVENTARIOS, {
    auxiliar: true,
    soloRubros: ['inventarios'],
  }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;
