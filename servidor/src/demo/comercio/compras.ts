/** Compras de mercadería (Libro de compras y su recepción), gastos con factura y sus pagos. */
import { randomUUID } from 'node:crypto';
import { ARTICULOS } from './datos.js';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { q, type Proveedor, type Tienda } from './tienda.js';

const RUTA_DE_CXP = '/api/cuentas-por-pagar';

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

interface Cargo {
  id: string;
  saldo: string;
  fechaEmision: string;
  estado: string;
}

/** Autoriza, mete en una contraseña y paga todo lo del proveedor emitido hasta `hasta`, con una nota de débito. */
export async function pagarAlProveedor(
  { actores, cuentaBancariaId }: Tienda,
  proveedorId: string,
  { fecha, hasta }: { fecha: string; hasta: string },
): Promise<void> {
  const consulta = `${RUTA_DE_CXP}/documentos?proveedorId=${proveedorId}&conSaldo=true&emitidosHasta=${hasta}&limite=200`;
  const { elementos } = await actores.dueno.get<{ elementos: Cargo[] }>(consulta);
  const documentos = elementos.filter(({ saldo }) => aCentavos(saldo) > 0);
  const ids = documentos.map(({ id }) => id);
  const nuevos = documentos.filter(({ estado }) => estado === 'pendiente').map(({ id }) => ({ id }));
  if (nuevos.length > 0) await actores.dueno.post(`${RUTA_DE_CXP}/documentos/registrar`, { documentos: nuevos });
  await actores.dueno.post(`${RUTA_DE_CXP}/documentos/autorizar`, { ids });
  await actores.dueno.post(`${RUTA_DE_CXP}/contrasenas`, { proveedorId, fecha, fechaDePago: fecha, documentos: ids });
  await actores.dueno.post(`${RUTA_DE_CXP}/pagos`, {
    forma: 'nota_de_debito',
    proveedorId,
    cuentaBancariaId,
    fecha,
    referencia: `Pago del ${fecha}`,
    aplicaciones: documentos.map(({ id, saldo }) => ({ cargoId: id, monto: saldo })),
  });
}
