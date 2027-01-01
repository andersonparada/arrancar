/** Lo que la quesería deja armado: sus productos de venta, la caja directa y la receta de la tina. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear, q } from '../comunes.js';
import { AVISO_DE_EJEMPLO, LITROS_POR_LOTE, PRODUCTOS, RECETA, TOPE_DEL_COBRO_DIRECTO } from './datos.js';
import type { CodigoDeProducto } from './datos.js';
import type { ActoresDeLaQueseria, CatalogosDeLaQueseria, Queseria } from './quien.js';

const VENTAS = '/api/cuentas-por-cobrar';
const RECETAS = '/api/produccion/recetas';
/** Litros de leche por libra de queso que la quesera tiene por normal. */
const LITROS_NORMALES_POR_LIBRA = '3.5';

/** La configuración de la empresa solo la cambia soporte (`configuracion.gestionar`). */
async function fijarElTope(soporte: ClienteDeDemo, empresaId: string): Promise<void> {
  await soporte.put('/api/sesion/empresa-activa', { empresaId });
  await soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
    nivel: 'empresa',
    valor: TOPE_DEL_COBRO_DIRECTO / 100,
    motivo: 'Cubre la venta de un día; lo mayor lo autoriza otra persona',
  });
}

async function productos(duena: ClienteDeDemo, catalogos: CatalogosDeLaQueseria) {
  const creados = {} as Record<CodigoDeProducto, string>;
  for (const { codigo, nombre, precio } of PRODUCTOS) {
    creados[codigo] = await crear(duena, `${VENTAS}/productos`, {
      ...{ nombre: `${nombre} (ejemplo)`, codigo, tipo: 'articulo', articuloId: catalogos.articulos[codigo] },
      ...{ descarga: 'existencia', precio: q(precio), claseFiscal: 'gravada' },
      conceptoDeIngresoId: catalogos.conceptoDeVentaId,
    });
  }
  return creados;
}

export async function configurarVentas(
  { duena, soporte }: ActoresDeLaQueseria,
  catalogos: CatalogosDeLaQueseria,
): Promise<Queseria['ventas']> {
  await fijarElTope(soporte, catalogos.empresaId);
  const medios = await duena.get<{ id: string; claveDeSistema: string | null }[]>(`${VENTAS}/medios-de-pago`);
  const formaId = await crear(duena, `${VENTAS}/formas`, {
    ...{ nombre: 'Mostrador', tituloDelComprobante: 'Comprobante de venta' },
    ...{ plantilla: 'ticket_80', admiteCredito: true, prefijo: 'QP' },
  });
  const cajas = await duena.get<{ id: string; nombre: string; clase: string }[]>(`${VENTAS}/cajas`);
  const directa = cajas.find(({ clase }) => clase === 'directa')!;
  const caja = { nombre: directa.nombre, localidadId: null, bodegaId: catalogos.bodegaId };
  await duena.put(`${VENTAS}/cajas/${directa.id}`, caja);
  return {
    formaId,
    cajaDirectaId: directa.id,
    efectivoId: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    productos: await productos(duena, catalogos),
  };
}

function datosDeLaReceta({ articulos, unidades }: CatalogosDeLaQueseria): object {
  const tanda = String(LITROS_POR_LOTE);
  const leche = { articuloId: articulos.LECHE, cantidad: tanda, unidadId: unidades.litro, principal: true };
  const salen = PRODUCTOS.map(({ codigo, precio, clase, diasDeVida }) => ({
    ...{ articuloId: articulos[codigo], unidadId: codigo === 'SUERO' ? unidades.litro : unidades.libra },
    ...{ clase, diasDeVida, precioDeReferencia: q(precio), sinIva: false },
  }));
  return {
    ...{ rinde: 'varios', nombre: RECETA, seHace: 'por_lote' },
    version: {
      ...{ rendimiento: tanda, unidadId: unidades.litro, rendimientoNormal: LITROS_NORMALES_POR_LIBRA },
      preparacion: `Son ${AVISO_DE_EJEMPLO}: cámbielos por los suyos.`,
      renglones: [{ nombre: 'Materia prima', esBase: true, articulos: [leche] }],
      productos: salen,
    },
  };
}

export async function crearLaReceta(
  duena: ClienteDeDemo,
  catalogos: CatalogosDeLaQueseria,
  vigenteDesde: string,
): Promise<Queseria['receta']> {
  const id = await crear(duena, RECETAS, datosDeLaReceta(catalogos));
  await duena.post(`${RECETAS}/${id}/publicar`, { vigenteDesde });
  const ficha = await duena.get<{ versiones: { renglones: { id: string }[] }[] }>(`${RECETAS}/${id}`);
  return { id, renglonId: ficha.versiones[0]!.renglones[0]!.id };
}

/** La caja con turnos y su bodega: el turno se abre en vivo. */
export async function encenderLaCaja({ actores, bodegaId }: Queseria): Promise<void> {
  const { duena } = actores;
  const cajaId = await crear(duena, `${VENTAS}/cajas`, { nombre: 'Caja de la quesería', localidadId: null, bodegaId });
  const { usuario } = await duena.get<{ usuario: { id: string } }>('/api/sesion');
  await duena.put(`${VENTAS}/cajas/accesos/${usuario.id}`, { cajaIds: [cajaId] });
  await duena.put(`/api/inventarios/bodegas/accesos/${usuario.id}`, { bodegaIds: [bodegaId] });
  await duena.put(`${VENTAS}/funciones`, {
    ...{ caja: true, credito: true, cartera: true, controlDeExistencias: true },
    motivo: 'La quesería empieza a vender con turnos de caja',
  });
}
