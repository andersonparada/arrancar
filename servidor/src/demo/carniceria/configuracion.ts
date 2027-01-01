/** Lo que la carnicería deja armado: productos de venta, cajas, recetas y quién entra a la bodega. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear, q } from '../comunes.js';
import {
  ARTICULOS,
  AVISO_DE_EJEMPLO,
  codigos,
  DESPIECES,
  LIMITE_DE_OTRO_CLIENTE,
  LIMITE_DEL_COMEDOR,
  precioDe,
  PRECIO_DEL_TOCINO,
  TOPE_DEL_COBRO_DIRECTO,
  type ClaveDeReceta,
  type CodigoDeArticulo,
} from './datos.js';
import type { ActoresDeLaCarniceria, Carniceria, CatalogosDeLaCarniceria } from './quien.js';

const VENTAS = '/api/cuentas-por-cobrar';
const RECETAS = '/api/produccion/recetas';

/** La configuración de la empresa solo la cambia soporte (`configuracion.gestionar`). */
async function fijarElTope(soporte: ClienteDeDemo, empresaId: string): Promise<void> {
  await soporte.put('/api/sesion/empresa-activa', { empresaId });
  await soporte.put('/api/configuracion/cuentas-por-cobrar.cobros.tope_directo', {
    nivel: 'empresa',
    valor: TOPE_DEL_COBRO_DIRECTO / 100,
    motivo: 'Cubre la venta de un día; lo mayor lo autoriza otra persona',
  });
}

async function productos(dueno: ClienteDeDemo, catalogos: CatalogosDeLaCarniceria) {
  const creados: Carniceria['ventas']['productos'] = {};
  for (const codigo of Object.keys(ARTICULOS) as CodigoDeArticulo[]) {
    const { nombre, precio } = ARTICULOS[codigo];
    if (precio === null) continue;
    creados[codigo] = await crear(dueno, `${VENTAS}/productos`, {
      ...{ nombre: `${nombre} (ejemplo)`, codigo, tipo: 'articulo', articuloId: catalogos.articulos[codigo] },
      ...{ descarga: 'existencia', precio: q(precio), claseFiscal: 'gravada' },
      conceptoDeIngresoId: catalogos.conceptoDeVentaId,
    });
  }
  return creados;
}

export async function configurarVentas(
  { dueno, soporte }: ActoresDeLaCarniceria,
  catalogos: CatalogosDeLaCarniceria,
): Promise<Carniceria['ventas']> {
  await fijarElTope(soporte, catalogos.empresaId);
  const medios = await dueno.get<{ id: string; claveDeSistema: string | null }[]>(`${VENTAS}/medios-de-pago`);
  const formaId = await crear(dueno, `${VENTAS}/formas`, {
    ...{ nombre: 'Mostrador', tituloDelComprobante: 'Comprobante de venta' },
    ...{ plantilla: 'ticket_80', admiteCredito: true, prefijo: 'CP' },
  });
  const cajas = await dueno.get<{ id: string; nombre: string; clase: string }[]>(`${VENTAS}/cajas`);
  const directa = cajas.find(({ clase }) => clase === 'directa')!;
  const caja = { nombre: directa.nombre, localidadId: null, bodegaId: catalogos.bodegaId };
  await dueno.put(`${VENTAS}/cajas/${directa.id}`, caja);
  return {
    formaId,
    cajaDirectaId: directa.id,
    efectivoId: medios.find(({ claveDeSistema }) => claveDeSistema === 'efectivo')!.id,
    productos: await productos(dueno, catalogos),
  };
}

function datosDeLaReceta({ articulos, libraId }: CatalogosDeLaCarniceria, clave: ClaveDeReceta): object {
  const { nombre, materia, tanda, sale, sobrantes, normal } = DESPIECES[clave];
  const entra = { articuloId: articulos[materia], cantidad: String(tanda), unidadId: libraId, principal: true };
  const salen = codigos(sale).map((codigo) => ({
    ...{ articuloId: articulos[codigo], unidadId: libraId, sinIva: false },
    clase: sobrantes.includes(codigo) ? 'subproducto' : 'principal',
    precioDeReferencia: q(codigo === 'TOCINO' ? PRECIO_DEL_TOCINO : precioDe(codigo)),
  }));
  return {
    ...{ rinde: 'varios', nombre, seHace: 'por_lote' },
    version: {
      ...{ rendimiento: String(tanda), unidadId: libraId, rendimientoNormal: normal },
      preparacion: `Son ${AVISO_DE_EJEMPLO}: cámbielos por los suyos.`,
      renglones: [{ nombre: 'Materia prima', esBase: true, articulos: [entra] }],
      productos: salen,
    },
  };
}

export async function crearRecetas(
  dueno: ClienteDeDemo,
  catalogos: CatalogosDeLaCarniceria,
  vigenteDesde: string,
): Promise<Carniceria['recetas']> {
  const creadas = {} as Carniceria['recetas'];
  for (const clave of Object.keys(DESPIECES) as ClaveDeReceta[]) {
    const id = await crear(dueno, RECETAS, datosDeLaReceta(catalogos, clave));
    await dueno.post(`${RECETAS}/${id}/publicar`, { vigenteDesde });
    const ficha = await dueno.get<{ versiones: { renglones: { id: string }[] }[] }>(`${RECETAS}/${id}`);
    creadas[clave] = { id, renglonId: ficha.versiones[0]!.renglones[0]!.id };
  }
  return creadas;
}

const idDe = async (cliente: ClienteDeDemo): Promise<string> =>
  (await cliente.get<{ usuario: { id: string } }>('/api/sesion')).usuario.id;

/** Soporte nombra dueño de esta empresa a quien la lleva: así aprueba lo que haga falta. */
export async function nombrarAlDueno({ dueno, soporte }: ActoresDeLaCarniceria, empresaId: string): Promise<void> {
  await soporte.post(`/api/plataforma/cuentas/${await cuentaDe(soporte, empresaId)}/empresas/${empresaId}/duenos`, {
    usuarioId: await idDe(dueno),
    motivo: 'Cuenta de demostración: lleva la carnicería.',
  });
}

async function cuentaDe(soporte: ClienteDeDemo, empresaId: string): Promise<string> {
  const cuentas = await soporte.get<{ id: string }[]>('/api/plataforma/cuentas');
  for (const { id } of cuentas) {
    const empresas = await soporte.get<{ id: string }[]>(`/api/plataforma/cuentas/${id}/empresas`);
    if (empresas.some((empresa) => empresa.id === empresaId)) return id;
  }
  throw new Error('La empresa no está en ninguna cuenta.');
}

/** Quien corta y la cajera trabajan en el cuarto frío. */
export async function darLaBodega({ dueno, corte, cajera }: ActoresDeLaCarniceria, bodegaId: string): Promise<void> {
  for (const cliente of [corte, cajera]) {
    await dueno.put(`/api/inventarios/bodegas/accesos/${await idDe(cliente)}`, { bodegaIds: [bodegaId] });
  }
}

/** La caja con turnos de la cajera: el turno se abre en vivo. */
export async function encenderLaCaja({ actores, bodegaId }: Carniceria): Promise<void> {
  const { dueno, cajera } = actores;
  const caja = { nombre: 'Caja de la carnicería', localidadId: null, bodegaId };
  const cajaId = await crear(dueno, `${VENTAS}/cajas`, caja);
  await dueno.put(`${VENTAS}/cajas/accesos/${await idDe(cajera)}`, { cajaIds: [cajaId] });
  await dueno.put(`${VENTAS}/funciones`, {
    ...{ caja: true, credito: true, cartera: true, controlDeExistencias: true },
    motivo: 'La carnicería empieza a vender con turnos de caja',
  });
}

/** Los clientes son de la cuenta: aquí se ofrecen también los de las otras empresas. */
export async function clientesDeLaCuenta(dueno: ClienteDeDemo): Promise<{ id: string; nombre: string }[]> {
  type Tercero = { nombreMostrar: string; cliente: { id: string } | null };
  const terceros = await dueno.get<Tercero[]>('/api/terceros');
  return terceros.flatMap(({ nombreMostrar, cliente }) => (cliente ? [{ id: cliente.id, nombre: nombreMostrar }] : []));
}

export const condicionesDeCreditoDe = (clienteId: string): string =>
  `${VENTAS}/clientes/${clienteId}/condiciones-de-credito`;

/** Las condiciones son de cada empresa: el cliente que quede sin límite aquí recibe fiado sin tope. */
export async function ponerLosLimitesDeCredito({ actores, comedorId }: Carniceria): Promise<void> {
  for (const { id } of await clientesDeLaCuenta(actores.dueno)) {
    const limite = id === comedorId ? LIMITE_DEL_COMEDOR : LIMITE_DE_OTRO_CLIENTE;
    await actores.dueno.put(condicionesDeCreditoDe(id), { limiteDeCredito: q(limite) });
  }
}
