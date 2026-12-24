/** Compras de mercadería (Libro de compras y su recepción), gastos con factura y sus pagos. */
import { randomUUID } from 'node:crypto';
import { ARTICULOS } from './datos.js';
import { q, type Proveedor, type Tienda } from './tienda.js';

interface Factura {
  proveedor: Proveedor;
  fecha: string;
  numero: string;
  lineas: { conceptoId: string; descripcion: string; total: string; esInventario: boolean }[];
}

async function registrarFactura({ actores }: Tienda, factura: Factura): Promise<void> {
  const { proveedor, fecha, numero, lineas } = factura;
  await actores.dueno.post('/api/libro-de-compras/documentos', {
    tipo: 'factura',
    tipoDte: 'FACT',
    proveedorId: proveedor.id,
    destino: 'cuentas-por-pagar',
    nitEmisor: proveedor.nit,
    serie: 'EJEMPLO',
    numero,
    autorizacionFel: randomUUID(),
    fechaEmision: fecha,
    fechaRecepcion: fecha,
    lineas,
  });
}

/** Entra a la bodega todo lo que la factura recién registrada dejó por recibir. */
async function recibir({ actores, bodegaId, articulos, terceros }: Tienda, fecha: string, factor: number) {
  const ruta = `/api/inventarios/por-recibir?proveedorId=${terceros.proveedores.mercaderia.id}`;
  const { lineas } = await actores.dueno.get<{ lineas: { lineaId: string; descripcion: string }[] }>(ruta);
  const renglones = lineas.map(({ lineaId, descripcion }) => {
    const { codigo, costo, unidadesAlMes } = ARTICULOS.find(({ nombre }) => nombre === descripcion)!;
    const cantidad = unidadesAlMes * factor;
    return { lineaId, articuloId: articulos.get(codigo), cantidad: String(cantidad), monto: q(cantidad * costo) };
  });
  await actores.dueno.post('/api/inventarios/recepciones', { fecha, bodegaId, renglones });
}

/** La factura del mes del proveedor de mercadería, con su IVA, y su entrada a la bodega. */
export async function comprarMercaderia(tienda: Tienda, { fecha, factor }: { fecha: string; factor: number }) {
  const lineas = ARTICULOS.map(({ nombre, costo, unidadesAlMes }) => ({
    conceptoId: tienda.gasto.mercaderia,
    descripcion: nombre,
    total: q((costo * unidadesAlMes * factor * 112) / 100),
    esInventario: true,
  }));
  const proveedor = tienda.terceros.proveedores.mercaderia;
  await registrarFactura(tienda, { proveedor, fecha, numero: `M-${fecha.slice(0, 7)}`, lineas });
  await recibir(tienda, fecha, factor);
}

export async function registrarGasto(
  tienda: Tienda,
  { fecha, clase, monto }: { fecha: string; clase: 'alquiler' | 'luz'; monto: number },
): Promise<void> {
  const { proveedores } = tienda.terceros;
  const proveedor = clase === 'alquiler' ? proveedores.arrendante : proveedores.electrica;
  const conceptoId = tienda.gasto[clase];
  const descripcion = clase === 'alquiler' ? 'Alquiler del local' : 'Energía eléctrica';
  const lineas = [{ conceptoId, descripcion, total: q(monto), esInventario: false }];
  const numero = `${clase === 'alquiler' ? 'R' : 'L'}-${fecha.slice(0, 7)}`;
  await registrarFactura(tienda, { proveedor, fecha, numero, lineas });
}
