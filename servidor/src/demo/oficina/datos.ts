/** Las tablas de la oficina contable (punto 8 del diseño). Dinero en centavos; ventas y compras llevan IVA. */
import type { FiestaLocal } from '../calendario.js';

export const CONTADORA = 'oficinacontadora';
export const AUXILIAR = 'oficinaauxiliar';
export const CUENTA_DE_LA_OFICINA = 'Contaduría El Tamarindo (ejemplo)';

/** Chiquimula: la Virgen del Tránsito. */
export const FIESTAS_DE_LA_OFICINA: readonly FiestaLocal[] = [{ mes: 8, dia: 15 }];

export type ClaveDeEmpresa = 'A' | 'B' | 'C';

export interface CompraDelMes {
  proveedor: 'arrendante' | 'suministros' | 'servicios';
  concepto: string;
  total: number;
}

export interface EmpresaDeLaOficina {
  clave: ClaveDeEmpresa;
  nombre: string;
  /** Cuántos meses completos antes del lunes base lleva. */
  meses: number;
  aperturaDeBanco: number;
  /** Las facturas de venta de cada mes, por cliente. */
  ventas: readonly number[];
  compras: readonly CompraDelMes[];
  /** Cobra y paga el mismo mes, no el siguiente. */
  deContado: boolean;
  llevaContabilidad: boolean;
  llevaPlanilla: boolean;
}

export const EMPRESA_A: EmpresaDeLaOficina = {
  clave: 'A',
  nombre: 'Mantenimientos Jocotal, S.A. (ejemplo)',
  meses: 4,
  aperturaDeBanco: 8_000_000,
  ventas: [2_800_000, 1_680_000],
  compras: [
    { proveedor: 'arrendante', concepto: 'Alquiler', total: 336_000 },
    { proveedor: 'suministros', concepto: 'Suministros', total: 1_120_000 },
    { proveedor: 'servicios', concepto: 'Servicios', total: 560_000 },
  ],
  deContado: false,
  llevaContabilidad: true,
  llevaPlanilla: true,
};

export const EMPRESA_C: EmpresaDeLaOficina = {
  clave: 'C',
  nombre: 'Librería Madrugada (ejemplo)',
  meses: 2,
  aperturaDeBanco: 1_000_000,
  ventas: [1_800_000],
  compras: [{ proveedor: 'suministros', concepto: 'Suministros', total: 600_000 }],
  deContado: true,
  llevaContabilidad: false,
  llevaPlanilla: false,
};

export const EMPRESA_B: EmpresaDeLaOficina = {
  clave: 'B',
  nombre: 'Servicios Llovizna, S.A. (ejemplo)',
  meses: 2,
  aperturaDeBanco: 2_500_000,
  ventas: [1_344_000],
  compras: [{ proveedor: 'servicios', concepto: 'Servicios', total: 448_000 }],
  deContado: false,
  llevaContabilidad: true,
  llevaPlanilla: false,
};

/** El orden de la carga: B de última. */
export const EMPRESAS_DE_LA_OFICINA = [EMPRESA_A, EMPRESA_C, EMPRESA_B] as const;

/** Lo que A, B y C liquidan y pagan de impuestos, por mes. */
export const IMPUESTOS_DE_A = { ventas: 4_000_000, debito: 480_000, credito: 216_000, iva: 264_000, isr: 220_000 };
export const RETENCION_DEL_ALQUILER = 15_000;
export const IMPUESTOS_DE_B = { ventas: 1_200_000, debito: 144_000, credito: 48_000 };
export const ISR_ANUAL_DE_B = 400_000;
export const CUOTA_DE_C = 90_000;

/** Las dos personas de A; la bonificación incentivo la pone Planilla. */
export const SUELDOS_DE_A = [420_000, 600_000] as const;
export const DIAS_DEL_ANIO = 365;
export const DIA_LIMITE_DEL_AGUINALDO = 10;
