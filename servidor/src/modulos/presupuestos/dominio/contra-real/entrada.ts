/** Lo que se lee para armar el presupuesto contra lo real. El dinero va en centavos enteros y los meses como `AAAA-MM-01`. */
import type { AvisoDeLoPedido } from '../pedido/lo-pedido.js';
import type { MedidaDeRubro } from '../rubro.js';

/** De dónde sale lo real de cada medida; `null` si no hay con qué compararla. */
export interface Fuentes {
  gasto: 'contabilidad' | 'libro' | null;
  ingreso: 'contabilidad' | null;
  compra: 'libro' | null;
  inversion: 'libro' | null;
}

export type MedidaDelLibro = 'gasto' | 'compra' | 'inversion';

export interface PeriodoDelPresupuesto {
  mesInicial: string;
  meses: number;
}

export interface RubroDelReporte {
  id: string;
  nombre: string;
  grupo: string | null;
  orden: number;
  mide: MedidaDeRubro;
  cuentaIds: readonly string[];
  conceptoIds: readonly string[];
}

export interface RenglonDelReporte {
  rubroId: string;
  mes: string;
  originalCentavos: number;
  vigenteCentavos: number;
}

/** Una cuenta de resultados de la nomenclatura. */
export interface CuentaDeResultados {
  id: string;
  nombre: string;
  rubroContable: string | null;
  naturaleza: 'deudora' | 'acreedora';
}

/** Lo que cae fuera de los meses: lo que trajo la apertura y los ajustes del período 13. */
export type Columna = 'mes' | 'apertura' | 'ajuste';

export interface Movimiento {
  mes: string;
  columna: Columna;
  centavos: number;
}

/** Debe menos Haber de una cuenta. */
export interface MovimientoContable extends Movimiento {
  cuentaId: string;
}

export interface MovimientoDeCompra {
  conceptoId: string;
  concepto: string;
  medida: MedidaDelLibro;
  mes: string;
  centavos: number;
  /** Nota que corrige una factura anterior al presupuesto. */
  anterior: boolean;
  /** Línea sin marca de activo, de bodega ni de intereses: sin Inventarios puede ser una compra para guardar. */
  sinMarcas?: boolean;
}

/** Facturado en el libro cuyo asiento todavía no está contabilizado. */
export interface GastoSinContabilizar {
  conceptoId: string;
  /** La cuenta a la que irá, según los enlaces de Contabilidad. */
  cuentaId: string | null;
  centavos: number;
}

export type ClaseDeSiembra = 'insumos' | 'mano_de_obra' | 'otros';

/** Lo de una orden de compra que todavía no es factura ni entrega, sin el IVA que da crédito. */
export interface MovimientoDePedido {
  medida: MedidaDelLibro;
  conceptoId: string;
  /** La cuenta a la que irá, según los enlaces de Contabilidad. */
  cuentaId: string | null;
  mes: string;
  centavos: number;
  sinMarcas: boolean;
}

/** Lo que Cultivos llevó a las siembras y no está en los gastos. */
export interface MovimientoDeSiembra {
  mes: string;
  clase: ClaseDeSiembra;
  centavos: number;
}

export interface DatosDelReporte {
  periodo: PeriodoDelPresupuesto;
  fuentes: Fuentes;
  rubros: readonly RubroDelReporte[];
  renglones: readonly RenglonDelReporte[];
  cuentas: readonly CuentaDeResultados[];
  contable: readonly MovimientoContable[];
  compras: readonly MovimientoDeCompra[];
  sinContabilizar: readonly GastoSinContabilizar[];
  /** `null` si no se informa (sin Contabilidad o sin Cultivos). */
  siembras: readonly MovimientoDeSiembra[] | null;
  conCultivos: boolean;
  conInventarios: boolean;
  /** Solo con Órdenes de compra: lo pedido y sus avisos. */
  pedido?: { movimientos: readonly MovimientoDePedido[]; avisos: readonly AvisoDeLoPedido[] };
}
