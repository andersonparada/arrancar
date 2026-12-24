/** Bancos, inventario, conceptos y proveedores que la finca necesita antes de su primer hecho. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear, q } from '../comunes.js';
import { BANCO_DE_DEMO, cuentaBancariaDeDemo, nitDeDemo, telefonoDeDemo } from '../identidades.js';
import { APERTURA_DE_BANCO, ARTICULOS } from './datos.js';
import type { CatalogosDeLaFinca, Proveedor } from './finca.js';
import type { PlanDeLaFinca } from './plan.js';

const DIRECCION = 'Zacapa, Zacapa';

const gasto = (nombre: string, tipo: 'bien' | 'servicio') => ({
  nombre,
  tipoPorOmision: tipo,
  esProductoAgropecuario: false,
  esActivoFijo: false,
  esInventario: tipo === 'bien',
  activo: true,
});

/** Lo que la finca paga por Bancos ya está en las labores o no es de ningún ciclo: no queda «sin asignar». */
const egreso = (nombre: string) => ({
  nombre,
  noAsignableAProduccion: true,
  aplicaA: 'debito',
  actividadDeFlujo: 'operacion',
  grupoDeFlujo: null,
  esCargoBancario: false,
  pideDatosDeIntereses: false,
  admiteFactura: false,
  activo: true,
});

async function conceptos(duena: ClienteDeDemo): Promise<Pick<CatalogosDeLaFinca, 'gasto' | 'egreso'>> {
  const deGasto = (nombre: string, tipo: 'bien' | 'servicio') =>
    crear(duena, '/api/libro-de-compras/conceptos-de-gasto', gasto(nombre, tipo));
  const deEgreso = (nombre: string) => crear(duena, '/api/bancos/conceptos', egreso(nombre));
  return {
    gasto: {
      insumos: await deGasto('Insumos agrícolas', 'bien'),
      servicios: await deGasto('Servicios del campo', 'servicio'),
    },
    egreso: {
      jornales: await deEgreso('Jornales de campo'),
      cuotas: await deEgreso('Cuotas del IGSS'),
      prestaciones: await deEgreso('Prestaciones de la cuadrilla'),
      iva: await deEgreso('IVA de pequeño contribuyente'),
    },
  };
}

async function articulos(duena: ClienteDeDemo): Promise<Map<string, string>> {
  const categoriaId = await crear(duena, '/api/inventarios/categorias', {
    nombre: 'Insumos y cosechas',
    tipoDeInventarioPorOmision: 'materia_prima',
    activo: true,
  });
  const unidades = await duena.get<{ id: string; nombre: string }[]>('/api/inventarios/unidades');
  const creados = new Map<string, string>();
  for (const { codigo, nombre, unidad, tipo } of ARTICULOS) {
    const unidadBaseId = unidades.find((una) => una.nombre === unidad)!.id;
    const manejaLotes = tipo === 'producto_terminado';
    const nuevo = { codigo, nombre, categoriaId, unidadBaseId, tipoDeInventario: tipo, manejaLotes };
    creados.set(codigo, await crear(duena, '/api/inventarios/articulos', nuevo));
  }
  return creados;
}

/** La cuenta con su saldo del día anterior al inicio. */
async function cuentaBancaria(duena: ClienteDeDemo, apertura: string): Promise<string> {
  const bancoId = await crear(duena, '/api/bancos/bancos', { nombre: BANCO_DE_DEMO, observaciones: null });
  const id = await crear(duena, '/api/bancos/cuentas-bancarias', {
    nombre: 'Cuenta de la finca',
    bancoId,
    numero: cuentaBancariaDeDemo(2),
    tipo: 'monetaria',
  });
  const saldo = { cuentaBancariaId: id, tipo: 'credito', fecha: apertura, monto: q(APERTURA_DE_BANCO) };
  await duena.post('/api/bancos/saldos-iniciales', saldo);
  return id;
}

async function proveedor(duena: ClienteDeDemo, n: number, razonSocial: string): Promise<Proveedor> {
  const nit = nitDeDemo(n);
  const tercero = await crear(duena, '/api/terceros', {
    tipo: 'juridica',
    razonSocial: `${razonSocial} (ejemplo)`,
    nit,
    direccion: DIRECCION,
    telefono: telefonoDeDemo(n),
    papel: { tipo: 'proveedor' },
    secciones: {
      'libro-de-compras': { regimenIva: 'general', regimenIsr: 'utilidades', esAgenteDeRetencionIva: false },
    },
  });
  const ficha = await duena.get<{ proveedor: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: ficha.proveedor.id, nit };
}

async function proveedores(duena: ClienteDeDemo): Promise<CatalogosDeLaFinca['proveedores']> {
  return {
    agroservicio: await proveedor(duena, 31, 'Agroservicio Quebrada'),
    maquinaria: await proveedor(duena, 32, 'Maquinaria Vereda'),
    regante: await proveedor(duena, 33, 'Riegos Llovizna'),
    tabacalero: await proveedor(duena, 34, 'Insumos Tamarindo'),
  };
}

export async function crearCatalogos(
  duena: ClienteDeDemo,
  { plan, empresaId }: { plan: PlanDeLaFinca; empresaId: string },
): Promise<Omit<CatalogosDeLaFinca, 'localidadId'>> {
  await duena.put(`/api/empresas/${empresaId}/carga-inicial`, { fechaDeInicio: plan.inicio });
  await duena.post('/api/inventarios/metodo-de-costeo', { metodo: 'promedio_ponderado' });
  const apertura = plan.correr('2026-05-31');
  return {
    empresaId,
    ...(await conceptos(duena)),
    cuentaBancariaId: await cuentaBancaria(duena, apertura),
    bodegaId: await crear(duena, '/api/inventarios/bodegas', { codigo: 'FINCA', nombre: 'Bodega de la finca' }),
    articulos: await articulos(duena),
    proveedores: await proveedores(duena),
  };
}
