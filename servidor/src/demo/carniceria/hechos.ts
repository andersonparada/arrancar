/** Lo que pasa en la carnicería, cada cosa por la misma ruta que su pantalla. */
import { randomUUID } from 'node:crypto';
import { q } from '../comunes.js';
import { MOTIVO_DE_RETROFECHA } from '../comercio/ventas.js';
import {
  codigos,
  costoDeLaCanal,
  DESPIECES,
  INSUMOS_DE_LA_SEMANA,
  totalDeLaCanal,
  type ClaveDeReceta,
} from './datos.js';
import type { VentaDeLaCarniceria } from './dinero.js';
import type { Carniceria } from './quien.js';

interface Factura {
  de: 'canales' | 'insumos';
  numero: string;
  fecha: string;
  total: number;
  descripcion: string;
}

async function registrarFactura({ actores, proveedores, gasto }: Carniceria, factura: Factura): Promise<void> {
  const { de, numero, fecha, total, descripcion } = factura;
  const esInventario = de === 'canales';
  await actores.dueno.post('/api/libro-de-compras/documentos', {
    ...{ tipo: 'factura', tipoDte: 'FACT', destino: 'cuentas-por-pagar', serie: 'EJEMPLO', numero },
    ...{ proveedorId: proveedores[de].id, nitEmisor: proveedores[de].nit },
    ...{ autorizacionFel: randomUUID(), fechaEmision: fecha, fechaRecepcion: fecha },
    lineas: [{ conceptoId: gasto[esInventario ? 'canal' : 'insumos'], descripcion, total: q(total), esInventario }],
  });
}

/** La canal, con su factura, entra al cuarto frío al costo sin IVA. */
export async function comprarCanal(carniceria: Carniceria, clave: 'res' | 'cerdo', fecha: string): Promise<void> {
  const { actores, proveedores, articulos, bodegaId } = carniceria;
  const { materia, tanda } = DESPIECES[clave];
  await registrarFactura(carniceria, {
    ...{ de: 'canales', numero: `C-${clave}-${fecha}`, fecha, total: totalDeLaCanal(clave) },
    descripcion: `Canal de ${clave === 'res' ? 'res' : 'cerdo'}, ${tanda} libras`,
  });
  const ruta = `/api/inventarios/por-recibir?proveedorId=${proveedores.canales.id}`;
  const { lineas } = await actores.dueno.get<{ lineas: { lineaId: string }[] }>(ruta);
  const renglones = lineas.map(({ lineaId }) => ({
    ...{ lineaId, articuloId: articulos[materia], cantidad: String(tanda), monto: q(costoDeLaCanal(clave)) },
  }));
  await actores.dueno.post('/api/inventarios/recepciones', { fecha, bodegaId, renglones });
}

export const comprarInsumos = (carniceria: Carniceria, fecha: string): Promise<void> =>
  registrarFactura(carniceria, {
    ...{ de: 'insumos', numero: `B-${fecha}`, fecha, total: INSUMOS_DE_LA_SEMANA },
    descripcion: 'Bolsas y papel',
  });

/** «Hice un lote» por quien corta: solo pesos. */
export async function despiezar(carniceria: Carniceria, clave: ClaveDeReceta, fecha: string): Promise<void> {
  const { actores, articulos, bodegaId, recetas } = carniceria;
  const { materia, tanda, sale } = DESPIECES[clave];
  await actores.corte.post('/api/produccion/ordenes', {
    ...{ claveDeCaptura: randomUUID(), recetaId: recetas[clave].id, fecha },
    ...{ bodegaDeInsumosId: bodegaId, bodegaDeProductoId: bodegaId },
    consumos: [{ renglonId: recetas[clave].renglonId, articuloId: articulos[materia], usada: String(tanda) }],
    productos: codigos(sale).map((codigo) => ({ articuloId: articulos[codigo], cantidadBuena: String(sale[codigo]) })),
  });
}

export async function vender(carniceria: Carniceria, venta: VentaDeLaCarniceria): Promise<void> {
  const { actores, comedorId, ventas } = carniceria;
  const { alCredito, fecha } = venta;
  await actores.dueno.post('/api/cuentas-por-cobrar/ventas', {
    ...{ cajaId: ventas.cajaDirectaId, formaId: ventas.formaId, claveDeIdempotencia: randomUUID() },
    ...{ clienteId: alCredito ? comedorId : null, condicion: alCredito ? 'credito' : 'contado' },
    lineas: venta.lineas.map(({ codigo, cantidad, monto }) => ({
      ...{ productoId: ventas.productos[codigo], cantidad: String(cantidad) },
      ...(monto === undefined ? {} : { monto: q(monto) }),
    })),
    pagos: alCredito ? [] : [{ medioId: ventas.efectivoId, monto: q(venta.total) }],
    ...{ motivoDeControl: 'pendiente_de_fel', fecha, motivoDeRetrofecha: MOTIVO_DE_RETROFECHA },
  });
}

interface LineaContada {
  articuloId: string;
  loteId: string | null;
  existenciaTeorica: string;
}

interface Conteo {
  id: string;
  ajusteId: string | null;
  lineas: LineaContada[];
}

export interface FaltanteDeUnConteo {
  fecha: string;
  /** Sin ella se cuenta toda la bodega. */
  categoriaId?: string;
  articuloId: string;
  /** En libras. */
  falta: number;
}

/** La cajera cuenta y cierra; si algo no cuadra, el ajuste lo aprueba el dueño: otra persona. */
export async function contar(
  { actores, bodegaId }: Pick<Carniceria, 'actores' | 'bodegaId'>,
  { fecha, articuloId, falta, categoriaId }: FaltanteDeUnConteo,
): Promise<string | null> {
  const ruta = '/api/inventarios/conteos';
  const conteo = await actores.cajera.post<Conteo>(ruta, {
    ...{ bodegaId, categoriaId: categoriaId ?? null, fecha, participantes: 'La cajera', observaciones: null },
  });
  for (const linea of conteo.lineas) {
    const resta = linea.articuloId === articuloId ? falta : 0;
    await actores.cajera.post(`${ruta}/${conteo.id}/contar`, {
      ...{ articuloId: linea.articuloId, loteId: linea.loteId, codigo: null, unidadId: null, observacion: null },
      contado: ((enDiezmilesimas(linea.existenciaTeorica) - resta * 10_000) / 10_000).toFixed(4),
    });
  }
  const cierre = { confirmarNoContados: false, participantes: null };
  const { ajusteId } = await actores.cajera.post<Conteo>(`${ruta}/${conteo.id}/cerrar`, cierre);
  if (ajusteId) {
    await actores.dueno.post(`/api/inventarios/ajustes/${ajusteId}/aprobar`, { motivo: 'Conteo de vitrina revisado' });
  }
  return ajusteId;
}

/** Las existencias llevan 4 decimales: se restan en diezmilésimas. */
const enDiezmilesimas = (cantidad: string): number => Math.round(Number(cantidad) * 10_000);
