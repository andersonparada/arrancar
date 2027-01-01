/** Las ventas de la historia y las cifras con que debe quedar la carnicería. Puro: centavos y diezmilésimas. */
import {
  ARTICULOS,
  codigos,
  DESPIECES,
  FALTA_EN_EL_CONTEO,
  INSUMOS_DE_LA_SEMANA,
  precioDe,
  SALDO_INICIAL_DEL_BANCO,
  totalDeLaCanal,
  VENTA_POR_MONTO_DE_COSTILLA,
  VENTAS_DE_CADA_SEMANA,
  type CodigoDeArticulo,
} from './datos.js';
import type { PlanDeLaCarniceria } from './plan.js';

export interface LineaVendida {
  codigo: CodigoDeArticulo;
  /** En libras, con hasta 4 decimales. */
  cantidad: number;
  /** Solo en la venta por monto, en centavos. */
  monto?: number;
}

export interface VentaDeLaCarniceria {
  fecha: string;
  semana: number;
  /** Al comedor, que paga la semana siguiente. */
  alCredito: boolean;
  lineas: LineaVendida[];
  total: number;
}

/** Las libras de un monto, con 4 decimales, como las calcula el mostrador. */
export const librasDeUnMonto = (monto: number, precio: number): number =>
  Math.round((monto * 10_000) / precio) / 10_000;

const porMonto = (monto: number): LineaVendida => ({
  codigo: 'COSTILLA',
  cantidad: librasDeUnMonto(monto, precioDe('COSTILLA')),
  monto,
});

/** Cada corte se vende en tres partes: el primer día, el de en medio (al comedor) y el último, con el resto. */
function partes(semana: number): LineaVendida[][] {
  const pesos = VENTAS_DE_CADA_SEMANA[semana]!;
  return [0, 1, 2].map((n) =>
    codigos(pesos).map((codigo) => {
      const tercio = Math.floor(pesos[codigo]! / 3);
      return { codigo, cantidad: n < 2 ? tercio : pesos[codigo]! - 2 * tercio };
    }),
  );
}

const totalDe = (lineas: readonly LineaVendida[]): number =>
  lineas.reduce((total, { codigo, cantidad, monto }) => total + (monto ?? precioDe(codigo) * cantidad), 0);

export function ventasDeLaCarniceria({ semanas }: PlanDeLaCarniceria): VentaDeLaCarniceria[] {
  return semanas.flatMap(({ primero, medio, ultimo }, semana) => {
    const [inicio, alComedor, cierre] = partes(semana) as [LineaVendida[], LineaVendida[], LineaVendida[]];
    const venta = (fecha: string, lineas: LineaVendida[], alCredito = false) => ({
      ...{ fecha, semana, alCredito, lineas, total: totalDe(lineas) },
    });
    return [
      venta(primero, inicio),
      venta(primero, [porMonto(VENTA_POR_MONTO_DE_COSTILLA)]),
      venta(medio, alComedor, true),
      venta(ultimo, cierre),
    ];
  });
}

const enDiezmilesimas = (cantidad: number): number => Math.round(cantidad * 10_000);

/** Lo que queda de cada artículo al terminar la carga: los dos despieces de res y el de cerdo, menos lo vendido. */
export function existenciasDeLaCarniceria(plan: PlanDeLaCarniceria): Record<CodigoDeArticulo, number> {
  const quedan = Object.fromEntries(Object.keys(ARTICULOS).map((codigo) => [codigo, 0])) as Record<
    CodigoDeArticulo,
    number
  >;
  const sumar = (codigo: CodigoDeArticulo, libras: number) => (quedan[codigo] += enDiezmilesimas(libras));
  for (const { sale } of [DESPIECES.res, DESPIECES.res, DESPIECES.cerdo]) {
    for (const codigo of codigos(sale)) sumar(codigo, sale[codigo]!);
  }
  for (const { codigo, cantidad } of ventasDeLaCarniceria(plan).flatMap(({ lineas }) => lineas)) {
    sumar(codigo, -cantidad);
  }
  sumar('MOLIDA', -FALTA_EN_EL_CONTEO);
  // La canal de hoy está en el cuarto frío.
  sumar('CANAL-RES', DESPIECES.res.tanda);
  for (const codigo of Object.keys(quedan) as CodigoDeArticulo[]) quedan[codigo] /= 10_000;
  return quedan;
}

export interface CifrasDeLaCarniceria {
  porCobrar: number;
  porPagar: number;
  bancoMasGuardado: number;
  existencias: Record<CodigoDeArticulo, number>;
}

const sumarMontos = (ventas: readonly VentaDeLaCarniceria[]): number =>
  ventas.reduce((total, venta) => total + venta.total, 0);

export function cifrasDeLaCarniceria(plan: PlanDeLaCarniceria): CifrasDeLaCarniceria {
  const ventas = ventasDeLaCarniceria(plan);
  const pendientes = ventas.filter(({ alCredito, semana }) => alCredito && semana === plan.semanas.length - 1);
  const porCobrar = sumarMontos(pendientes);
  return {
    porCobrar,
    // La canal de cerdo de la última semana y la de res de hoy.
    porPagar: totalDeLaCanal('cerdo') + totalDeLaCanal('res'),
    bancoMasGuardado:
      SALDO_INICIAL_DEL_BANCO +
      sumarMontos(ventas) -
      porCobrar -
      2 * totalDeLaCanal('res') -
      plan.semanas.length * INSUMOS_DE_LA_SEMANA,
    existencias: existenciasDeLaCarniceria(plan),
  };
}
