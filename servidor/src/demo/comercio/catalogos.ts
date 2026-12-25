/** Inventarios, Bancos y los conceptos que el comercio necesita antes de su primer hecho. */
import type { ClienteDeDemo } from '../cliente.js';
import { BANCO_DE_DEMO, cuentaBancariaDeDemo } from '../identidades.js';
import { ARTICULOS } from './datos.js';
import { crear, type Catalogos } from './tienda.js';

const gasto = (nombre: string, tipo: 'bien' | 'servicio') => ({
  nombre,
  tipoPorOmision: tipo,
  esProductoAgropecuario: false,
  esActivoFijo: false,
  esInventario: tipo === 'bien',
  activo: true,
});

const egreso = (nombre: string) => ({
  nombre,
  aplicaA: 'debito',
  actividadDeFlujo: 'operacion',
  grupoDeFlujo: null,
  esCargoBancario: false,
  pideDatosDeIntereses: false,
  admiteFactura: false,
  activo: true,
});

/** La lista sugerida se siembra al abrir el catálogo vacío: se abre antes de agregar los conceptos propios. */
async function conceptoDeBienes(dueno: ClienteDeDemo): Promise<string> {
  const sugeridos = await dueno.get<{ id: string; nombre: string }[]>('/api/libro-de-ventas/conceptos-de-ingreso');
  return sugeridos.find(({ nombre }) => nombre === 'Venta de bienes')!.id;
}

type Conceptos = Pick<Catalogos, 'gasto' | 'egreso' | 'conceptoDeServicioId' | 'conceptoDeBienId'>;

async function conceptos(dueno: ClienteDeDemo): Promise<Conceptos> {
  const deGasto = (nombre: string, tipo: 'bien' | 'servicio') =>
    crear(dueno, '/api/libro-de-compras/conceptos-de-gasto', gasto(nombre, tipo));
  const deEgreso = (nombre: string) => crear(dueno, '/api/bancos/conceptos', egreso(nombre));
  const conceptoDeBienId = await conceptoDeBienes(dueno);
  return {
    conceptoDeBienId,
    gasto: {
      mercaderia: await deGasto('Mercadería para la venta', 'bien'),
      alquiler: await deGasto('Alquiler del local', 'servicio'),
      luz: await deGasto('Energía eléctrica', 'servicio'),
    },
    egreso: {
      sueldos: await deEgreso('Sueldos'),
      cuotas: await deEgreso('Cuotas de IGSS, IRTRA e INTECAP'),
      aguinaldo: await deEgreso('Aguinaldo'),
    },
    conceptoDeServicioId: await crear(dueno, '/api/libro-de-ventas/conceptos-de-ingreso', {
      nombre: 'Instalación',
      tipo: 'servicio',
      activo: true,
    }),
  };
}

async function articulos(dueno: ClienteDeDemo): Promise<Map<string, string>> {
  const categoriaId = await crear(dueno, '/api/inventarios/categorias', {
    nombre: 'Ferretería',
    tipoDeInventarioPorOmision: 'mercaderia',
    activo: true,
  });
  const unidades = await dueno.get<{ id: string; nombre: string }[]>('/api/inventarios/unidades');
  const unidadBaseId = unidades.find(({ nombre }) => nombre === 'Unidad')!.id;
  const comun = { categoriaId, unidadBaseId, tipoDeInventario: 'mercaderia' };
  const creados = new Map<string, string>();
  for (const { codigo, nombre } of ARTICULOS) {
    creados.set(codigo, await crear(dueno, '/api/inventarios/articulos', { ...comun, codigo, nombre }));
  }
  return creados;
}

async function cuentaBancaria(dueno: ClienteDeDemo): Promise<string> {
  const bancoId = await crear(dueno, '/api/bancos/bancos', { nombre: BANCO_DE_DEMO, observaciones: null });
  return crear(dueno, '/api/bancos/cuentas-bancarias', {
    nombre: 'Cuenta de la ferretería',
    bancoId,
    numero: cuentaBancariaDeDemo(1),
    tipo: 'monetaria',
  });
}

export async function crearCatalogos(dueno: ClienteDeDemo, empresaId: string): Promise<Catalogos> {
  const deConceptos = await conceptos(dueno);
  return {
    empresaId,
    ...deConceptos,
    cuentaBancariaId: await cuentaBancaria(dueno),
    bodegaId: await crear(dueno, '/api/inventarios/bodegas', { codigo: 'TIENDA', nombre: 'Bodega de la tienda' }),
    articulos: await articulos(dueno),
  };
}
