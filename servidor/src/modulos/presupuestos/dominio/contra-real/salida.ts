/** El presupuesto contra lo real, como se entrega. El dinero va como texto con dos decimales. */
import type { MedidaDeRubro } from '../rubro.js';

export type MotivoSinComparar = 'solo_dinero' | 'sin_contabilidad' | 'sin_cuenta' | 'sin_concepto' | 'sin_fuente';

export type AvisoDelReporte =
  'sin_contabilidad' | 'compras_sin_documento' | 'incluye_compras_de_siembras' | 'jornales_de_siembra_aparte';

/** Lo del período 13 de un ejercicio, en su columna aparte. */
export interface AjusteDeCierre {
  anio: number;
  monto: string;
  /** Solo si el presupuesto cubre ese año entero; si no, se muestra y no resta disponible. */
  sumaEnElTotal: boolean;
}

export interface MesDeFila {
  mes: string;
  presupuesto: string;
  /** `null` si no se compara. */
  real: string | null;
}

export interface RealDeFila {
  porMes: MesDeFila[];
  ajustes: AjusteDeCierre[];
  /** Lo que trajo la apertura contable hecha a media anualidad; está dentro del total. */
  traidoAlIniciar: string;
  real: string | null;
}

export interface FilaDelReporte extends RealDeFila {
  rubroId: string;
  nombre: string;
  grupo: string | null;
  motivoSinComparar: MotivoSinComparar | null;
  original: string;
  vigente: string;
  facturadoSinContabilizar: string;
  /** Vigente menos lo real y lo facturado sin contabilizar; `null` si no se compara. */
  disponible: string | null;
}

/** Lo real que no está en ningún rubro, con las cuentas o los conceptos de donde viene. */
export interface RealSinRubro extends RealDeFila {
  facturadoSinContabilizar: string;
  detalle: { id: string; nombre: string; monto: string }[];
}

export interface SeccionDelReporte {
  mide: MedidaDeRubro;
  rubros: FilaDelReporte[];
  sinRubro: RealSinRubro | null;
}

export interface SiembrasDelReporte {
  porMes: { mes: string; monto: string }[];
  insumos: string;
  manoDeObra: string;
  otros: string;
}

export interface ContraRealDto {
  meses: string[];
  /** Nunca se suman entre sí. */
  secciones: SeccionDelReporte[];
  costoDeLoVendido: RealSinRubro | null;
  /** Notas de crédito de compras anteriores al presupuesto: no liberan presupuesto. */
  notasDeComprasAnteriores: Record<'gasto' | 'compra' | 'inversion', string>;
  siembras: SiembrasDelReporte | null;
  avisos: AvisoDelReporte[];
}
