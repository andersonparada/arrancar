/** Las compras de la finca: insumos que entran a la bodega y servicios que se cargan a una siembra. */
import { randomUUID } from 'node:crypto';
import { q } from '../comunes.js';
import { pagarAlProveedor } from '../proveedores.js';
import { ARTICULOS, type Lote, type Renglon } from './datos.js';
import type { Finca, Proveedor } from './finca.js';

interface Factura {
  proveedor: Proveedor;
  fecha: string;
  numero: string;
  lineas: { conceptoId: string; descripcion: string; total: string; esInventario: boolean }[];
}

async function registrarFactura(finca: Finca, factura: Factura): Promise<string> {
  const { proveedor, fecha, numero, lineas } = factura;
  const creada = await finca.actores.oficina.post<{ documento: { id: string } }>('/api/libro-de-compras/documentos', {
    ...{ tipo: 'factura', tipoDte: 'FACT', destino: 'cuentas-por-pagar' },
    ...{ proveedorId: proveedor.id, nitEmisor: proveedor.nit, serie: 'EJEMPLO', numero },
    ...{ autorizacionFel: randomUUID(), fechaEmision: fecha, fechaRecepcion: fecha, lineas },
  });
  return creada.documento.id;
}

export interface Pago {
  proveedor: Proveedor;
  fecha: string;
  /** Lo que se paga, en centavos, si no es todo lo que se le debe. */
  monto?: number;
}

export function pagar(finca: Finca, { proveedor, fecha, monto }: Pago): Promise<void> {
  const { actores, cuentaBancariaId } = finca;
  const pago = { proveedorId: proveedor.id, cuentaBancariaId, fecha, hasta: fecha, autorizador: actores.duena };
  return pagarAlProveedor(actores.oficina, { ...pago, ...(monto === undefined ? {} : { monto }) });
}

export interface CompraDeInsumos {
  proveedor: Proveedor;
  fecha: string;
  numero: string;
  renglones: readonly Renglon[];
}

const nombreDe = (codigo: string): string => ARTICULOS.find((articulo) => articulo.codigo === codigo)!.nombre;

/** La factura y su entrada a la bodega, al costo que se pagó: la finca no tiene crédito de IVA. */
export async function comprarInsumos(finca: Finca, compra: CompraDeInsumos): Promise<void> {
  const { proveedor, fecha, numero, renglones } = compra;
  const conceptoId = finca.gasto.insumos;
  const lineas = renglones.map(([codigo, cantidad, precio]) => ({
    ...{ conceptoId, descripcion: nombreDe(codigo), total: q(cantidad * precio), esInventario: true },
  }));
  await registrarFactura(finca, { proveedor, fecha, numero, lineas });
  const ruta = `/api/inventarios/por-recibir?proveedorId=${proveedor.id}`;
  const { lineas: porRecibir } = await finca.actores.oficina.get<{
    lineas: { lineaId: string; descripcion: string }[];
  }>(ruta);
  const recibidos = porRecibir.map(({ lineaId, descripcion }) => {
    const [codigo, cantidad, precio] = renglones.find(([codigo]) => nombreDe(codigo) === descripcion)!;
    const articuloId = finca.articulos.get(codigo);
    return { lineaId, articuloId, cantidad: String(cantidad), monto: q(cantidad * precio) };
  });
  await finca.actores.oficina.post('/api/inventarios/recepciones', {
    fecha,
    bodegaId: finca.bodegaId,
    renglones: recibidos,
  });
}

export interface Servicio {
  proveedor: Proveedor;
  fecha: string;
  numero: string;
  descripcion: string;
  rubro: string;
  /** Cuánto va a cada lote, en centavos. */
  reparto: [lote: Lote, monto: number][];
}

/** La factura de un servicio del campo, cargada a sus siembras. */
export async function comprarServicio(finca: Finca, servicio: Servicio): Promise<void> {
  const { proveedor, fecha, numero, descripcion, rubro, reparto } = servicio;
  const total = reparto.reduce((suma, [, monto]) => suma + monto, 0);
  const linea = { conceptoId: finca.gasto.servicios, descripcion, total: q(total), esInventario: false };
  const documentoId = await registrarFactura(finca, { proveedor, fecha, numero, lineas: [linea] });
  const { lineas } = await finca.actores.duena.get<{ lineas: { lineaId: string; documentoId: string }[] }>(
    `/api/cultivos/por-asignar?proveedorId=${proveedor.id}`,
  );
  const origenId = lineas.find((una) => una.documentoId === documentoId)!.lineaId;
  for (const [lote, monto] of reparto) {
    await finca.actores.duena.post('/api/cultivos/asignaciones', {
      ...{ origen: 'linea_de_compra', origenId, cicloId: finca.ciclos.get(lote), localidadId: null },
      ...{ rubroId: finca.rubros.get(rubro), monto: q(monto) },
    });
  }
}
