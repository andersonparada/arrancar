/** Los hechos de cada compra: entra la factura, lo comprado se echa a su siembra cuando toca y se paga. */
import type { Hecho as HechoDeDemo } from '../comunes.js';
import { comprarInsumos, comprarServicio, pagar } from './compras.js';
import {
  comprasDeLaFinca,
  renglonesDe,
  type AplicacionDeCompra,
  type CompraDeInsumosDeLaFinca,
  type CompraDeLaFinca,
} from './compras-de-la-finca.js';
import type { Finca } from './finca.js';
import { aplicarInsumos } from './labores.js';
import type { PlanDeLaFinca } from './plan.js';

type Hecho = HechoDeDemo<Finca>;

function registrar(finca: Finca, compra: CompraDeLaFinca, fecha: string): Promise<void> {
  const proveedor = finca.proveedores[compra.proveedor];
  const { numero } = compra;
  if (compra.clase === 'insumos') {
    return comprarInsumos(finca, { proveedor, fecha, numero, renglones: renglonesDe(compra) });
  }
  const { descripcion, rubro, reparto } = compra;
  return comprarServicio(finca, { proveedor, fecha, numero, descripcion, rubro, reparto });
}

async function aplicar(finca: Finca, compra: CompraDeInsumosDeLaFinca, hoy: AplicacionDeCompra[]): Promise<void> {
  for (const aplicacion of hoy) await aplicarInsumos(finca, { ...aplicacion, lote: compra.lote });
}

/** Las aplicaciones con su fecha ya corrida, juntas las de un mismo día. */
function porDia(plan: PlanDeLaFinca, compra: CompraDeLaFinca): Map<string, AplicacionDeCompra[]> {
  const dias = new Map<string, AplicacionDeCompra[]>();
  for (const aplicacion of compra.clase === 'insumos' ? compra.aplicaciones : []) {
    const fecha = plan.diaDe(aplicacion.fecha);
    dias.set(fecha, [...(dias.get(fecha) ?? []), { ...aplicacion, fecha }]);
  }
  return dias;
}

function hechosDe(plan: PlanDeLaFinca, compra: CompraDeLaFinca): Hecho[] {
  const fecha = plan.diaDe(compra.fecha);
  const dias = porDia(plan, compra);
  const insumos = compra as CompraDeInsumosDeLaFinca;
  const llegada: Hecho = {
    fecha,
    hacer: async (finca) => {
      await registrar(finca, compra, fecha);
      await aplicar(finca, insumos, dias.get(fecha) ?? []);
      if (!compra.pagoAparte) await pagar(finca, { proveedor: finca.proveedores[compra.proveedor], fecha });
    },
  };
  const despues = [...dias]
    .filter(([dia]) => dia !== fecha)
    .map(([dia, hoy]): Hecho => ({ fecha: dia, hacer: (finca) => aplicar(finca, insumos, hoy) }));
  return [llegada, ...despues, ...pagoAparte(plan, compra)];
}

function pagoAparte(plan: PlanDeLaFinca, { pagoAparte: pago, proveedor }: CompraDeLaFinca): Hecho[] {
  if (!pago) return [];
  const fecha = plan.diaDe(pago.fecha);
  const hacer = (finca: Finca) => pagar(finca, { proveedor: finca.proveedores[proveedor], fecha, monto: pago.monto });
  return [{ fecha, hacer }];
}

export const hechosDeGastos = (plan: PlanDeLaFinca): Hecho[] =>
  comprasDeLaFinca()
    .flatMap((compra) => hechosDe(plan, compra))
    .filter((hecho) => hecho.fecha <= plan.dia);
