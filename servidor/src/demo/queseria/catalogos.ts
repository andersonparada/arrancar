/** Inventarios, Bancos, terceros y conceptos que la quesería necesita antes de su primer hecho. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { BANCO_DE_DEMO, cuentaBancariaDeDemo } from '../identidades.js';
import { PRODUCTOS, type CodigoDeArticulo } from './datos.js';
import type { CatalogosDeLaQueseria } from './quien.js';
import { crearTercerosDeLaQueseria } from './terceros.js';

const gasto = (nombre: string, esInventario: boolean) => ({
  nombre,
  tipoPorOmision: 'bien',
  esProductoAgropecuario: false,
  esActivoFijo: false,
  esInventario,
  activo: true,
});

/** La lista sugerida se siembra al abrir el catálogo vacío. */
async function conceptos(duena: ClienteDeDemo) {
  const ruta = '/api/libro-de-compras/conceptos-de-gasto';
  const sugeridos = await duena.get<{ id: string; nombre: string }[]>('/api/libro-de-ventas/conceptos-de-ingreso');
  return {
    conceptoDeVentaId: sugeridos.find(({ nombre }) => nombre === 'Venta de bienes')!.id,
    gasto: {
      leche: await crear(duena, ruta, gasto('Leche para la quesería', true)),
      insumos: await crear(duena, ruta, gasto('Cuajo, sal y bolsas', false)),
    },
  };
}

async function unidades(duena: ClienteDeDemo): Promise<CatalogosDeLaQueseria['unidades']> {
  const lista = await duena.get<{ id: string; nombre: string }[]>('/api/inventarios/unidades');
  const id = (nombre: string) => lista.find((unidad) => unidad.nombre === nombre)!.id;
  return { litro: id('Litro'), libra: id('Libra') };
}

async function articulos(duena: ClienteDeDemo, { litro, libra }: CatalogosDeLaQueseria['unidades']) {
  const categoriaId = await crear(duena, '/api/inventarios/categorias', {
    nombre: 'Lácteos (ejemplo)',
    tipoDeInventarioPorOmision: 'producto_terminado',
    activo: true,
  });
  const nuevo = (codigo: CodigoDeArticulo, nombre: string, cambios: object) =>
    crear(duena, '/api/inventarios/articulos', { codigo, nombre, categoriaId, ...cambios });
  const leche = { unidadBaseId: litro, tipoDeInventario: 'materia_prima' };
  const creados = { LECHE: await nuevo('LECHE', 'Leche', leche) } as Record<CodigoDeArticulo, string>;
  for (const { codigo, nombre, diasDeVida } of PRODUCTOS) {
    const vence = diasDeVida !== null;
    creados[codigo] = await nuevo(codigo, nombre, {
      unidadBaseId: codigo === 'SUERO' ? litro : libra,
      tipoDeInventario: 'producto_terminado',
      manejaLotes: vence,
      manejaVencimiento: vence,
    });
  }
  return creados;
}

async function cuentaBancaria(duena: ClienteDeDemo): Promise<string> {
  const bancoId = await crear(duena, '/api/bancos/bancos', { nombre: BANCO_DE_DEMO, observaciones: null });
  const cuenta = { nombre: 'Cuenta de la quesería', bancoId, numero: cuentaBancariaDeDemo(9), tipo: 'monetaria' };
  return crear(duena, '/api/bancos/cuentas-bancarias', cuenta);
}

export async function crearCatalogos(duena: ClienteDeDemo, empresaId: string): Promise<CatalogosDeLaQueseria> {
  await duena.post('/api/inventarios/metodo-de-costeo', { metodo: 'promedio_ponderado' });
  const medidas = await unidades(duena);
  const bodega = { codigo: 'QUESERIA', nombre: 'Cuarto frío de la quesería (ejemplo)' };
  return {
    empresaId,
    unidades: medidas,
    ...(await conceptos(duena)),
    ...(await crearTercerosDeLaQueseria(duena)),
    cuentaBancariaId: await cuentaBancaria(duena),
    bodegaId: await crear(duena, '/api/inventarios/bodegas', bodega),
    articulos: await articulos(duena, medidas),
  };
}
