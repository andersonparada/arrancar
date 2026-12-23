import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type CuentasDeLlave, type DefinicionDeRol } from './definicion-de-rol.js';
import type { Rubro } from './rubros.js';

const deudas: readonly Rubro[] = [
  'proveedores',
  'otras_cuentas_por_pagar',
  'cuentas_por_pagar_partes_relacionadas',
  'anticipos_a_proveedores',
  'otros_activos',
];

const conEspera = (soloRubros: readonly Rubro[]): CuentasDeLlave => ({ soloRubros, sinIngresos: true });

/**
 * Las cuentas de cada procedencia de un costo de activo sin factura en el libro (CT-ORI-g, D-5 decisión 1); `otra` no
 * tiene límite porque la elige el contador.
 */
const CUENTAS_POR_PROCEDENCIA: Record<string, CuentasDeLlave> = {
  importacion: conEspera([...deudas, 'impuestos_por_pagar']),
  planilla_de_obra: conEspera([
    'gastos_de_administracion',
    'gastos_de_venta',
    'costo_de_ventas',
    'costo_de_produccion',
    'otros_gastos',
    'beneficios_a_empleados',
    'otros_activos',
  ]),
  compra_sin_factura: conEspera(deudas),
  aporte: conEspera(['capital', 'aportes_para_futuras_capitalizaciones', 'cuentas_por_pagar_partes_relacionadas']),
  donacion_recibida: {
    soloRubros: ['ingresos_ordinarios', 'otros_ingresos', 'ingresos_financieros', 'ingresos_diferidos'],
    sinIngresos: false,
    siFalta: 'se usa la cuenta de otros ingresos',
  },
  desmantelamiento: conEspera(['provisiones']),
  otra: { soloRubros: null, sinIngresos: false },
};

/** Los roles que son solo de las partidas de Activos fijos y no estaban en el catálogo general. */
export const ROLES_DE_COSTOS_DE_ACTIVOS = {
  costos_manuales_de_activos: rol('Costos de activos sin factura en el libro', ['activos-fijos'], {
    llave: 'De dónde sale el costo',
    llaveObligatoria: true,
    cuentasPorLlave: CUENTAS_POR_PROCEDENCIA,
  }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;
