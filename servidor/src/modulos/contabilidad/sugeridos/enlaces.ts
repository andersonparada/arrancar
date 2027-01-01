import type { RolDeCuenta } from '../../core/contratos/contabilidad.contratos.js';
import {
  ENLACES_DE_CULTIVOS,
  ENLACES_DE_INVENTARIOS,
  ENLACES_DE_OTROS_MODULOS,
  ENLACES_DE_PRODUCCION,
} from './enlaces-por-modulo.js';
import { ENLACES_PRINCIPALES } from './enlaces-principales.js';
import { lineasDe } from './lineas.js';

export interface EnlaceSugerido {
  rol: RolDeCuenta;
  /** El nombre de la llave; vacío = rige para todo el rol. */
  llave: string;
  /** El código de la cuenta en la nomenclatura sugerida. */
  cuenta: string;
}

const enlacesDe = (...bloques: string[]): EnlaceSugerido[] =>
  bloques.flatMap(lineasDe).map(([rol, llave, cuenta]) => ({
    rol: rol as RolDeCuenta,
    llave: llave!,
    cuenta: cuenta!,
  }));

/**
 * Un archivo que se importa entero falla entero si una fila nombra la llave de un módulo apagado; por eso lo de Cultivos,
 * lo de Producción y lo de los otros módulos va aparte.
 */
export const ENLACES_SUGERIDOS = {
  principales: enlacesDe(ENLACES_PRINCIPALES, ENLACES_DE_INVENTARIOS),
  cultivos: enlacesDe(ENLACES_DE_CULTIVOS),
  otros: enlacesDe(ENLACES_DE_OTROS_MODULOS),
  produccion: enlacesDe(ENLACES_DE_PRODUCCION),
};

/** Los roles que se dejan sin enlace a propósito, y por qué. */
export const ROLES_SIN_ENLACE_SUGERIDO: Partial<Record<RolDeCuenta, string>> = {
  reserva_legal: 'Es de sociedades; la propuesta es para una persona individual.',
  cuentas_por_cobrar_a_socios: 'Es de sociedades; la propuesta es para una persona individual.',
  cuentas_por_pagar_a_socios: 'Es de sociedades; la propuesta es para una persona individual.',
  isr_diferido_resultado: 'Solo con NIIF y el régimen sobre las utilidades; la función todavía no existe.',
  isr_diferido_activo: 'Solo con NIIF y el régimen sobre las utilidades; la función todavía no existe.',
  isr_diferido_pasivo: 'Solo con NIIF y el régimen sobre las utilidades; la función todavía no existe.',
  iva_no_acreditable: 'Sin enlace el IVA se suma al costo, que es lo correcto si no hay crédito fiscal.',
  recuperacion_de_provisiones_laborales: 'Sin enlace baja el mismo gasto, que es lo correcto.',
  costos_manuales_de_activos: 'La cuenta se elige por procedencia cuando se usa.',
  ventas_por_certificar: 'Transitoria de la factura electrónica; el contador todavía no le asigna cuenta sugerida.',
  clientes_por_facturar: 'De la factura electrónica; el contador todavía no le asigna cuenta sugerida.',
  tarjeta_por_liquidar: 'De la factura electrónica; el contador todavía no le asigna cuenta sugerida.',
  iva_pendiente_de_documentar: 'IVA de lo vendido sin factura; el contador todavía no le asigna cuenta sugerida.',
  devoluciones_por_regularizar: 'De la factura electrónica; el contador todavía no le asigna cuenta sugerida.',
};
