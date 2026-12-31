import type { VentasDeUnArticulo } from '../../../core/contratos/produccion-reportes.contratos.js';
import type { LineaLeida } from './filas-leidas.js';

const DIEZMILESIMAS = 10_000;

interface Suma {
  cantidad: number;
  venta: number;
  costo: number;
  ventaDePequeno: number;
  cantidadSinCosto: number;
  ventaSinCosto: number;
  cantidadEnCombos: number;
  costoEnCombos: number;
  consumida: number;
}

const nueva = (): Suma => ({
  ...{ cantidad: 0, venta: 0, costo: 0, ventaDePequeno: 0, cantidadSinCosto: 0 },
  ...{ ventaSinCosto: 0, cantidadEnCombos: 0, costoEnCombos: 0, consumida: 0 },
});

const diezmilesimas = (cantidad: string) => Math.round(Number(cantidad) * DIEZMILESIMAS);
const comoCantidad = (suma: number) => (suma / DIEZMILESIMAS).toFixed(4);

function sumarDeCombo(suma: Suma, linea: LineaLeida): void {
  suma.consumida += diezmilesimas(linea.consumida ?? '0');
  suma.cantidadEnCombos += diezmilesimas(linea.cantidad);
  suma.costoEnCombos += linea.costoCentavos ?? 0;
}

function sumarSuelta(suma: Suma, linea: LineaLeida): void {
  suma.consumida += diezmilesimas(linea.consumida ?? '0');
  if (linea.costoCentavos === null) {
    suma.cantidadSinCosto += diezmilesimas(linea.cantidad);
    suma.ventaSinCosto += linea.ingresoSinIvaCentavos;
    return;
  }
  suma.cantidad += diezmilesimas(linea.cantidad);
  suma.venta += linea.ingresoSinIvaCentavos;
  suma.costo += linea.costoCentavos;
  if (linea.regimenIva === 'pequeno_contribuyente') suma.ventaDePequeno += linea.ingresoSinIvaCentavos;
}

const aRespuesta = (articuloId: string, s: Suma, tasa: number): VentasDeUnArticulo => ({
  articuloId,
  cantidad: comoCantidad(s.cantidad),
  ventaCentavos: s.venta,
  costoCentavos: s.costo,
  impuestoDePequenoCentavos: Math.round((s.ventaDePequeno * tasa) / 100),
  cantidadSinCosto: comoCantidad(s.cantidadSinCosto),
  ventaSinCostoCentavos: s.ventaSinCosto,
  cantidadEnCombos: comoCantidad(s.cantidadEnCombos),
  costoEnCombosCentavos: s.costoEnCombos,
  cantidadConsumida: comoCantidad(s.consumida),
});

/**
 * Suma por artículo lo vendido por sí solo (`sueltas`, con sus devoluciones en negativo) y lo que salió dentro de
 * combos. `tasaDePequeno` es el porcentaje del impuesto del pequeño contribuyente.
 */
export function ventasPorArticulo(
  { sueltas, enCombos }: { sueltas: readonly LineaLeida[]; enCombos: readonly LineaLeida[] },
  { articuloIds, tasaDePequeno }: { articuloIds: readonly string[]; tasaDePequeno: number },
): VentasDeUnArticulo[] {
  const sumas = new Map<string, Suma>();
  const pedidos = new Set(articuloIds);
  const de = (linea: LineaLeida): Suma | null => {
    if (!linea.articuloId || !pedidos.has(linea.articuloId)) return null;
    const suma = sumas.get(linea.articuloId) ?? nueva();
    sumas.set(linea.articuloId, suma);
    return suma;
  };
  for (const linea of sueltas) {
    const suma = de(linea);
    if (suma) sumarSuelta(suma, linea);
  }
  for (const linea of enCombos) {
    const suma = de(linea);
    if (suma) sumarDeCombo(suma, linea);
  }
  return [...sumas].map(([articuloId, suma]) => aRespuesta(articuloId, suma, tasaDePequeno));
}
