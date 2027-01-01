/** El presupuesto contra lo real, como se entrega. El dinero va como texto con dos decimales. */
import type { AvisoDeLoPedido } from '../pedido/lo-pedido.js';
import type { MedidaDeRubro } from '../rubro.js';

export type MotivoSinComparar = 'solo_dinero' | 'sin_contabilidad' | 'sin_cuenta' | 'sin_concepto' | 'sin_fuente';

export type AvisoDelReporte =
  | 'sin_contabilidad'
  | 'gasto_del_libro_por_aprobacion'
  | 'compras_sin_documento'
  | 'incluye_compras_de_siembras'
  | 'jornales_de_siembra_aparte'
  | 'pedido_con_provision'
  | AvisoDeLoPedido;

/** Lo que va fuera de los meses de un ejercicio, en su columna aparte. */
export interface MontoDeUnAnio {
  anio: number;
  monto: string;
  /** Si el presupuesto incluye esos meses; si no, se muestra y no resta disponible. */
  sumaEnElTotal: boolean;
}

export interface MesDeFila {
  mes: string;
  presupuesto: string;
  /** `null` si no se compara. */
  real: string | null;
  /** Solo con Órdenes de compra. */
  pedido?: string;
}

export interface RealDeFila {
  porMes: MesDeFila[];
  /** Lo del período 13: suma solo si el presupuesto cubre ese año entero. */
  ajustes: MontoDeUnAnio[];
  /** Lo que trajo la apertura contable hecha a media anualidad: suma solo si el presupuesto incluye enero. */
  traidoAlIniciar: MontoDeUnAnio[];
  real: string | null;
  /** Lo pedido que aún no es real (resta disponible). Solo con Órdenes de compra. */
  pedido?: string;
}

export interface FilaDelReporte extends RealDeFila {
  rubroId: string;
  nombre: string;
  grupo: string | null;
  motivoSinComparar: MotivoSinComparar | null;
  original: string;
  vigente: string;
  facturadoSinContabilizar: string;
  /** Vigente menos lo real, lo facturado sin contabilizar y lo pedido; `null` si no se compara. */
  disponible: string | null;
}

/** Lo real que no está en ningún rubro, con las cuentas o los conceptos de donde viene. */
export interface RealSinRubro extends RealDeFila {
  facturadoSinContabilizar: string;
  detalle: { id: string; nombre: string; monto: string }[];
  /** El detalle va vacío porque falta el permiso de ver el módulo de donde sale. */
  detalleOculto: boolean;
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
