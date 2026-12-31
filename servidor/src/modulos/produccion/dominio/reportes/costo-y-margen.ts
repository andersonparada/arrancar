import type { VentasDeUnArticulo } from '../../../core/contratos/produccion-reportes.contratos.js';
import type { SeHace } from '../receta.js';
import {
  aDiezmilesimas,
  cantidad,
  columna,
  comoCantidad,
  comoDinero,
  dinero,
  porcentajeDe,
  totalesDeDinero,
  type ColumnaDeReporte,
  type CuerpoDeReporte,
  type FilaDeReporte,
} from './reporte.js';

/** Un producto de receta con lo que sus lotes hicieron en el período (en cero en lo que se hace al vender). */
export interface ProductoHecho {
  articuloId: string;
  nombre: string;
  unidad: string;
  seHace: SeHace;
  buenos: string;
  danados: string;
  costoCentavos: number;
}

export interface DatosDeCostoYMargen {
  productos: readonly ProductoHecho[];
  /** Nulo: las ventas no existen para esta empresa (no se ofrecen ni se nombran). */
  ventas: readonly VentasDeUnArticulo[] | null;
  /** Falso: puede verlas la empresa, pero no quien pide; el costo de lo hecho al vender sí sale. */
  verVentas: boolean;
}

interface Calculado {
  producto: ProductoHecho;
  ventas?: VentasDeUnArticulo;
  /** En diezmilésimas. */
  hecho: number;
  repartidoEntre: number;
  costo: number;
}

const SIN_VENTAS: VentasDeUnArticulo = {
  ...{ articuloId: '', cantidad: '0', ventaCentavos: 0, costoCentavos: 0, impuestoDePequenoCentavos: 0 },
  ...{
    cantidadSinCosto: '0',
    ventaSinCostoCentavos: 0,
    cantidadEnCombos: '0',
    costoEnCombosCentavos: 0,
    cantidadConsumida: '0',
  },
};

/** Cómo se hace solo se dice si hay dos formas: sin ventas todo es por lote. */
const columnasDeCosto = (conDosFormas: boolean) => [
  columna('producto', 'Producto'),
  ...(conDosFormas ? [columna('seHace', 'Cómo se hace')] : []),
  cantidad('hecho', 'Hecho'),
  columna('unidad', 'Unidad'),
  dinero('costo', 'Costo de lo hecho'),
  dinero('unitario', 'Costo por unidad'),
];

const columnasDeVenta = (conImpuesto: boolean): ColumnaDeReporte[] => [
  cantidad('vendido', 'Vendido'),
  dinero('venta', 'Venta sin IVA'),
  dinero('costoVendido', 'Costo de lo vendido'),
  dinero('ganancia', 'Ganancia bruta'),
  columna('margen', 'Margen', 'porcentaje'),
  ...(conImpuesto
    ? [dinero('impuesto', 'Impuesto de pequeño contribuyente'), dinero('queda', 'Queda después del impuesto')]
    : []),
];

/** Lo que se hace al vender es lo que se vendió, también dentro de combos y lo que falta descargar. */
function calcularAlVender(producto: ProductoHecho, ventas: VentasDeUnArticulo | undefined): Calculado {
  const {
    cantidad: suelto,
    cantidadEnCombos,
    cantidadSinCosto,
    costoCentavos,
    costoEnCombosCentavos,
    cantidadConsumida,
  } = ventas ?? SIN_VENTAS;
  const conCosto = [suelto, cantidadEnCombos, cantidadConsumida].reduce((suma, c) => suma + aDiezmilesimas(c), 0);
  const hecho = conCosto + aDiezmilesimas(cantidadSinCosto);
  return { producto, ventas, hecho, repartidoEntre: conCosto, costo: costoCentavos + costoEnCombosCentavos };
}

/** Lo de un lote es lo que salió de él; los dañados también llevan costo. */
function calcular(producto: ProductoHecho, ventas: VentasDeUnArticulo | undefined): Calculado {
  if (producto.seHace === 'al_vender') return calcularAlVender(producto, ventas);
  const hecho = aDiezmilesimas(producto.buenos);
  const repartidoEntre = hecho + aDiezmilesimas(producto.danados);
  return { producto, ventas, hecho, repartidoEntre, costo: producto.costoCentavos };
}

function filaDeVenta(ventas: VentasDeUnArticulo | undefined): FilaDeReporte {
  const {
    cantidad: vendido,
    ventaCentavos: venta,
    costoCentavos: costo,
    impuestoDePequenoCentavos: impuesto,
  } = ventas ?? SIN_VENTAS;
  return {
    vendido: comoCantidad(aDiezmilesimas(vendido)),
    venta: comoDinero(venta),
    costoVendido: comoDinero(costo),
    ganancia: comoDinero(venta - costo),
    margen: porcentajeDe(venta - costo, venta),
    impuesto: comoDinero(impuesto),
    queda: comoDinero(venta - costo - impuesto),
  };
}

function filaDe({ producto, ventas, hecho, repartidoEntre, costo }: Calculado, conVentas: boolean): FilaDeReporte {
  return {
    producto: producto.nombre,
    seHace: producto.seHace === 'por_lote' ? 'Por lote' : 'Al vender',
    hecho: comoCantidad(hecho),
    unidad: producto.unidad,
    costo: comoDinero(costo),
    unitario: repartidoEntre > 0 ? comoDinero(Math.round((costo * 10_000) / repartidoEntre)) : null,
    ...(conVentas && filaDeVenta(ventas)),
  };
}

const tieneMovimiento = ({ hecho, costo, ventas }: Calculado) =>
  hecho !== 0 || costo !== 0 || (ventas?.ventaCentavos ?? 0) !== 0;

const alguna = (calculados: Calculado[], de: (ventas: VentasDeUnArticulo) => number) =>
  calculados.some(({ ventas }) => ventas !== undefined && de(ventas) !== 0);

function notasDeVentas(calculados: Calculado[]): string[] {
  const notas: string[] = [];
  if (alguna(calculados, (v) => aDiezmilesimas(v.cantidadSinCosto))) {
    notas.push('Lo vendido que todavía no tiene costo (sin descargar) no entra en la venta ni en el margen.');
  }
  if (alguna(calculados, (v) => aDiezmilesimas(v.cantidadEnCombos))) {
    notas.push('Lo vendido dentro de combos cuenta en lo hecho al vender, pero no en la venta ni en el margen.');
  }
  if (alguna(calculados, (v) => v.impuestoDePequenoCentavos)) {
    notas.push('El impuesto de pequeño contribuyente es un estimado sobre estas ventas; no es la declaración.');
  }
  return notas;
}

/** La fila de totales: el dinero se suma; el margen y el costo por unidad no. */
function totalesDe(columnas: ColumnaDeReporte[], filas: FilaDeReporte[]): FilaDeReporte | null {
  const totales = totalesDeDinero(
    columnas.filter((c) => c.clave !== 'unitario'),
    filas,
  );
  if (!totales || totales.venta === undefined) return totales;
  const [ganancia, venta] = [Number(totales.ganancia), Number(totales.venta)];
  return { ...totales, margen: porcentajeDe(ganancia, venta) };
}

/** Costo de lo hecho y, si se venden, margen por producto (`PRODUCCION.md` §14, casos A y C). */
export function armarCostoYMargen({ productos, ventas, verVentas }: DatosDeCostoYMargen): CuerpoDeReporte {
  const porArticulo = new Map((ventas ?? []).map((v) => [v.articuloId, v]));
  // Sin ventas en la empresa, lo que se hace al vender no se hace.
  const hechos = ventas === null ? productos.filter((p) => p.seHace === 'por_lote') : productos;
  const calculados = hechos.map((p) => calcular(p, porArticulo.get(p.articuloId))).filter(tieneMovimiento);
  const conVentas = ventas !== null && verVentas;
  const conImpuesto = alguna(calculados, (v) => v.impuestoDePequenoCentavos);
  const columnas = [...columnasDeCosto(ventas !== null), ...(conVentas ? columnasDeVenta(conImpuesto) : [])];
  const filas = calculados.map((uno) => filaDe(uno, conVentas));
  const notas = [
    'El costo de un lote es el de lo que salió (bueno y dañado), con los cambios de costo posteriores.',
    ...(conVentas ? notasDeVentas(calculados) : []),
  ];
  return { columnas, filas, totales: totalesDe(columnas, filas), secciones: [], notas };
}
