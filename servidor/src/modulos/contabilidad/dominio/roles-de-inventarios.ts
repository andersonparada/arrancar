import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import { rol, type DefinicionDeRol } from './definicion-de-rol.js';
import { RUBROS_DE_PATRIMONIO, RUBROS_DE_RESULTADOS } from './rubros.js';

const INVENTARIOS = ['inventarios'];
const DE_RESULTADOS = RUBROS_DE_RESULTADOS;

/**
 * Los roles de las partidas de Inventarios (`docs/modulos/diseno-contabilidad.md` §CT-INV.4). Los rubros del puente
 * (C-2) y de los retiros del propietario (C-7) están por confirmar con el contador: cambiarlos es cambiar estas listas.
 */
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
  puente_compras_de_inventario: rol('Puente de compras de inventario', ['inventarios', 'libro-de-compras'], {
    auxiliar: true,
    soloRubros: ['inventarios', 'otros_activos'],
  }),
  entradas_sin_compra: rol('Entradas de inventario sin compra', INVENTARIOS, {
    llave: 'Causa de la entrada',
    llaveObligatoria: true,
  }),
  consumo_sin_concepto: rol('Consumo interno sin concepto de gasto', INVENTARIOS, { soloRubros: DE_RESULTADOS }),
  retiros_del_propietario: rol('Retiros del propietario o de los socios', INVENTARIOS, {
    soloRubros: [
      ...RUBROS_DE_PATRIMONIO,
      'cuentas_por_cobrar_partes_relacionadas',
      'cuentas_por_pagar_partes_relacionadas',
    ],
  }),
  donaciones_y_muestras: rol('Donaciones y muestras', INVENTARIOS, {
    llave: 'Causa de la salida',
    soloRubros: DE_RESULTADOS,
  }),
  faltantes_de_inventario: rol('Faltantes de inventario', INVENTARIOS, {
    llave: 'Soporte del faltante (con soporte o sin soporte)',
    soloRubros: DE_RESULTADOS,
  }),
  deterioro_de_inventarios: rol('Deterioro de inventarios (gasto)', INVENTARIOS, { soloRubros: DE_RESULTADOS }),
  estimacion_de_deterioro_de_inventarios: rol('Estimación por deterioro de inventarios', INVENTARIOS, {
    auxiliar: true,
    soloRubros: ['inventarios'],
  }),
} as const satisfies Partial<Record<RolDeCuenta, DefinicionDeRol>>;
