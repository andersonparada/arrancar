/** Lo que pasa en la quesería, cada cosa por la misma ruta que su pantalla. */
import { randomUUID } from 'node:crypto';
import { aCentavos } from '../../modulos/core/compartido/dominio/centavos.js';
import { q } from '../comunes.js';
import { MOTIVO_DE_RETROFECHA } from '../comercio/ventas.js';
import { INSUMOS_DE_LA_SEMANA, LECHE_POR_LOTE, LITROS_POR_LOTE } from './datos.js';
import type { VentaDeLaQueseria } from './dinero.js';
import { lotesPorVencer, type LoteConExistencia } from './lotes.js';
import type { Tina } from './plan.js';
import type { Queseria } from './quien.js';

interface Factura {
  de: 'leche' | 'insumos';
  fecha: string;
  total: number;
  descripcion: string;
}

async function registrarFactura({ actores, proveedores, gasto }: Queseria, factura: Factura): Promise<void> {
  const { de, fecha, total, descripcion } = factura;
  const esInventario = de === 'leche';
  await actores.duena.post('/api/libro-de-compras/documentos', {
    ...{ tipo: 'factura_pequeno_contribuyente', tipoDte: 'FPEQ', destino: 'cuentas-por-pagar', serie: 'EJEMPLO' },
    ...{ proveedorId: proveedores[de].id, nitEmisor: proveedores[de].nit, numero: `${de}-${fecha}` },
    ...{ autorizacionFel: randomUUID(), fechaEmision: fecha, fechaRecepcion: fecha },
    lineas: [{ conceptoId: gasto[de], descripcion, total: q(total), esInventario }],
  });
}

/** La leche del día, con su factura, entra al cuarto frío. */
export async function comprarLeche(queseria: Queseria, fecha: string): Promise<void> {
  const { actores, proveedores, articulos, bodegaId } = queseria;
  const descripcion = `Leche, ${LITROS_POR_LOTE} litros`;
  await registrarFactura(queseria, { de: 'leche', fecha, total: LECHE_POR_LOTE, descripcion });
  const ruta = `/api/inventarios/por-recibir?proveedorId=${proveedores.leche.id}`;
  const { lineas } = await actores.duena.get<{ lineas: { lineaId: string }[] }>(ruta);
  const renglones = lineas.map(({ lineaId }) => ({
    ...{ lineaId, articuloId: articulos.LECHE, cantidad: String(LITROS_POR_LOTE), monto: q(LECHE_POR_LOTE) },
  }));
  await actores.duena.post('/api/inventarios/recepciones', { fecha, bodegaId, renglones });
}

export const comprarInsumos = (queseria: Queseria, fecha: string): Promise<void> =>
  registrarFactura(queseria, { de: 'insumos', fecha, total: INSUMOS_DE_LA_SEMANA, descripcion: 'Cuajo, sal y bolsas' });

/** «Hice un lote»: entra la leche y salen el queso, la crema y el suero. */
export async function anotarTina(queseria: Queseria, { fecha, rendimiento }: Tina): Promise<void> {
  const { actores, articulos, bodegaId, receta } = queseria;
  const usada = String(LITROS_POR_LOTE);
  await actores.duena.post('/api/produccion/ordenes', {
    ...{ claveDeCaptura: randomUUID(), recetaId: receta.id, fecha },
    ...{ bodegaDeInsumosId: bodegaId, bodegaDeProductoId: bodegaId },
    consumos: [{ renglonId: receta.renglonId, articuloId: articulos.LECHE, usada }],
    productos: Object.entries(rendimiento).map(([codigo, cantidad]) => ({
      articuloId: articulos[codigo as keyof typeof rendimiento],
      cantidadBuena: String(cantidad),
    })),
  });
}

interface Existencias {
  articulos: { articuloId: string; manejaLotes: boolean; lotes: LoteConExistencia[] }[];
}

/** Las líneas de la venta, con el lote de lo que lo lleva. */
async function lineasDe({ actores, ventas, articulos }: Queseria, venta: VentaDeLaQueseria): Promise<object[]> {
  const ruta = `/api/cuentas-por-cobrar/mostrador/${ventas.cajaDirectaId}/existencias`;
  const enBodega = (await actores.duena.get<Existencias>(ruta)).articulos;
  return venta.lineas.map(({ codigo, cantidad }) => {
    const articulo = enBodega.find(({ articuloId }) => articuloId === articulos[codigo])!;
    const lotes = articulo.manejaLotes ? { lotes: lotesPorVencer(articulo.lotes, cantidad) } : {};
    return { productoId: ventas.productos[codigo], cantidad: String(cantidad), ...lotes };
  });
}

export async function vender(queseria: Queseria, venta: VentaDeLaQueseria): Promise<void> {
  const { actores, clientes, ventas } = queseria;
  const alCredito = venta.cliente !== null;
  await actores.duena.post('/api/cuentas-por-cobrar/ventas', {
    ...{ cajaId: ventas.cajaDirectaId, formaId: ventas.formaId, claveDeIdempotencia: randomUUID() },
    ...{ clienteId: alCredito ? clientes[venta.cliente!] : null, condicion: alCredito ? 'credito' : 'contado' },
    lineas: await lineasDe(queseria, venta),
    pagos: alCredito ? [] : [{ medioId: ventas.efectivoId, monto: q(venta.total) }],
    ...{ motivoDeControl: 'pendiente_de_fel', fecha: venta.fecha, motivoDeRetrofecha: MOTIVO_DE_RETROFECHA },
  });
}

interface Cargo {
  id: string;
  saldo: string;
  fechaEmision: string;
}

/** Cobra por transferencia, un recibo por cliente, lo que se le debía de antes de `antesDe`. */
export async function cobrarLoFiado(
  { actores, clientes, cuentaBancariaId }: Queseria,
  { fecha, antesDe }: { fecha: string; antesDe: string },
): Promise<void> {
  for (const clienteId of clientes) {
    const ruta = `/api/cuentas-por-cobrar/documentos?clienteId=${clienteId}&limite=200`;
    const { elementos } = await actores.duena.get<{ elementos: Cargo[] }>(ruta);
    const pendientes = elementos.filter((cargo) => cargo.fechaEmision < antesDe && aCentavos(cargo.saldo) > 0);
    if (pendientes.length === 0) continue;
    await actores.duena.post('/api/cuentas-por-cobrar/cobros', {
      ...{ clienteId, forma: 'deposito', medio: 'transferencia', fecha, cuentaBancariaId },
      ...{ referencia: `Transferencia del ${fecha}`, claveDeIdempotencia: randomUUID() },
      monto: q(pendientes.reduce((total, { saldo }) => total + aCentavos(saldo), 0)),
      aplicaciones: pendientes.map(({ id, saldo }) => ({ cargoId: id, monto: saldo })),
    });
  }
}
