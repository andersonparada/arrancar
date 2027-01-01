/** Inventarios, Bancos, terceros y conceptos que la carnicería necesita antes de su primer hecho. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { BANCO_DE_DEMO, cuentaBancariaDeDemo } from '../identidades.js';
import { ARTICULOS, CATEGORIAS, type CategoriaDeLaCarniceria, type CodigoDeArticulo } from './datos.js';
import type { CatalogosDeLaCarniceria } from './quien.js';
import { crearTercerosDeLaCarniceria } from './terceros.js';

const gasto = (nombre: string, esInventario: boolean) => ({
  nombre,
  tipoPorOmision: 'bien',
  esProductoAgropecuario: false,
  esActivoFijo: false,
  esInventario,
  activo: true,
});

/** La lista sugerida se siembra al abrir el catálogo vacío. */
async function conceptos(dueno: ClienteDeDemo) {
  const ruta = '/api/libro-de-compras/conceptos-de-gasto';
  const sugeridos = await dueno.get<{ id: string; nombre: string }[]>('/api/libro-de-ventas/conceptos-de-ingreso');
  return {
    conceptoDeVentaId: sugeridos.find(({ nombre }) => nombre === 'Venta de bienes')!.id,
    gasto: {
      canal: await crear(dueno, ruta, gasto('Canales para la carnicería', true)),
      insumos: await crear(dueno, ruta, gasto('Bolsas y papel', false)),
    },
  };
}

async function categorias(dueno: ClienteDeDemo): Promise<CatalogosDeLaCarniceria['categorias']> {
  const creadas = {} as Record<CategoriaDeLaCarniceria, string>;
  for (const [clave, nombre] of Object.entries(CATEGORIAS) as [CategoriaDeLaCarniceria, string][]) {
    creadas[clave] = await crear(dueno, '/api/inventarios/categorias', {
      ...{ nombre, tipoDeInventarioPorOmision: 'producto_terminado', activo: true },
    });
  }
  return creadas;
}

async function articulos(
  dueno: ClienteDeDemo,
  { libraId, categorias }: Pick<CatalogosDeLaCarniceria, 'libraId' | 'categorias'>,
) {
  const creados = {} as Record<CodigoDeArticulo, string>;
  for (const codigo of Object.keys(ARTICULOS) as CodigoDeArticulo[]) {
    const { nombre, categoria } = ARTICULOS[codigo];
    creados[codigo] = await crear(dueno, '/api/inventarios/articulos', {
      ...{ codigo, nombre, categoriaId: categorias[categoria], unidadBaseId: libraId, esPerecedero: true },
      tipoDeInventario: categoria === 'canales' ? 'materia_prima' : 'producto_terminado',
    });
  }
  return creados;
}

async function cuentaBancaria(dueno: ClienteDeDemo): Promise<string> {
  const bancoId = await crear(dueno, '/api/bancos/bancos', { nombre: BANCO_DE_DEMO, observaciones: null });
  const cuenta = { nombre: 'Cuenta de la carnicería', bancoId, numero: cuentaBancariaDeDemo(10), tipo: 'monetaria' };
  return crear(dueno, '/api/bancos/cuentas-bancarias', cuenta);
}

export async function crearCatalogos(dueno: ClienteDeDemo, empresaId: string): Promise<CatalogosDeLaCarniceria> {
  await dueno.post('/api/inventarios/metodo-de-costeo', { metodo: 'promedio_ponderado' });
  const unidades = await dueno.get<{ id: string; nombre: string }[]>('/api/inventarios/unidades');
  const libraId = unidades.find(({ nombre }) => nombre === 'Libra')!.id;
  const creadas = await categorias(dueno);
  const bodega = { codigo: 'CARNICERIA', nombre: 'Cuarto frío y vitrina (ejemplo)' };
  return {
    empresaId,
    libraId,
    categorias: creadas,
    ...(await conceptos(dueno)),
    ...(await crearTercerosDeLaCarniceria(dueno)),
    cuentaBancariaId: await cuentaBancaria(dueno),
    bodegaId: await crear(dueno, '/api/inventarios/bodegas', bodega),
    articulos: await articulos(dueno, { libraId, categorias: creadas }),
  };
}
