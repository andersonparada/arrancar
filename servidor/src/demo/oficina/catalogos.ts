/** El banco, los conceptos, los proveedores y los clientes de una empresa antes de su primer hecho. */
import type { ClienteDeDemo } from '../cliente.js';
import { crear } from '../comunes.js';
import { BANCO_DE_DEMO, cuentaBancariaDeDemo, nitDeDemo, personaDeDemo, telefonoDeDemo } from '../identidades.js';
import type { EmpresaDeLaOficina } from './datos.js';
import type { CatalogosDeLaOficina, Cliente, Proveedor } from './empresa.js';

const DIRECCION = 'Chiquimula, Chiquimula';
/** Cada empresa usa su tramo de NIT ficticios. */
const PRIMER_NIT = { A: 31, C: 41, B: 51 } as const;
const PRIMERA_PERSONA = { A: 80, C: 82, B: 84 } as const;

const NOMBRES_DE_CLIENTES = {
  A: ['Hotel Guayabal', 'Condominio Barranco'],
  C: ['Colegio Platanar'],
  B: ['Comercial Cedral'],
} as const;

const CONCEPTOS_DE_BANCOS = {
  A: ['Cobro a clientes', 'IVA por pagar', 'ISR por pagar', 'Retenciones de ISR por pagar'],
  C: ['Ventas de contado', 'Cuota de pequeño contribuyente'],
  B: ['Cobro a clientes', 'IVA por pagar'],
} as const;

const CONCEPTOS_DE_CREDITO = ['Cobro a clientes', 'Ventas de contado'];

const concepto = (nombre: string) => ({
  ...{ nombre, aplicaA: CONCEPTOS_DE_CREDITO.includes(nombre) ? 'credito' : 'debito' },
  ...{ actividadDeFlujo: 'operacion', grupoDeFlujo: null, esCargoBancario: false },
  ...{ pideDatosDeIntereses: false, admiteFactura: false, activo: true },
});

const gasto = (nombre: string) => ({
  ...{ nombre, tipoPorOmision: 'servicio', esProductoAgropecuario: false },
  ...{ esActivoFijo: false, esInventario: false, activo: true },
});

async function cuentaBancaria(dueno: ClienteDeDemo, { clave }: EmpresaDeLaOficina): Promise<string> {
  const bancoId = await crear(dueno, '/api/bancos/bancos', { nombre: BANCO_DE_DEMO, observaciones: null });
  return crear(dueno, '/api/bancos/cuentas-bancarias', {
    ...{ nombre: `Cuenta de la empresa ${clave}`, bancoId, tipo: 'monetaria' },
    numero: cuentaBancariaDeDemo(PRIMER_NIT[clave]),
  });
}

interface Alta {
  n: number;
  nombre: object;
  opcionalSimplificado?: boolean;
}

async function proveedor(dueno: ClienteDeDemo, { n, nombre, opcionalSimplificado }: Alta): Promise<Proveedor> {
  const nit = nitDeDemo(n);
  const regimenIsr = opcionalSimplificado ? 'opcional_simplificado' : 'utilidades';
  const fiscal = { regimenIva: 'general', regimenIsr, esAgenteDeRetencionIva: false };
  const tercero = await crear(dueno, '/api/terceros', {
    ...{ ...nombre, nit, direccion: DIRECCION, telefono: telefonoDeDemo(n), confirmarDuplicado: true },
    ...{ papel: { tipo: 'proveedor' }, secciones: { 'libro-de-compras': fiscal } },
  });
  const ficha = await dueno.get<{ proveedor: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: ficha.proveedor.id, nit };
}

async function cliente(dueno: ClienteDeDemo, n: number, nombre: string): Promise<Cliente> {
  const razonSocial = `${nombre} (ejemplo)`;
  const tercero = await crear(dueno, '/api/terceros', {
    ...{ tipo: 'juridica', razonSocial, nit: nitDeDemo(n), direccion: DIRECCION, telefono: telefonoDeDemo(n) },
    confirmarDuplicado: true,
    papel: { tipo: 'cliente', clase: 'directo' },
    secciones: { 'libro-de-ventas': { agenteDeRetencionIva: 'ninguno', retieneIsr: false } },
  });
  const ficha = await dueno.get<{ cliente: { id: string } }>(`/api/terceros/${tercero}`);
  return { id: ficha.cliente.id, terceroId: tercero, nombre: razonSocial };
}

const juridica = (razonSocial: string) => ({ tipo: 'juridica', razonSocial: `${razonSocial} (ejemplo)` });

async function terceros(dueno: ClienteDeDemo, { clave }: EmpresaDeLaOficina) {
  const n = PRIMER_NIT[clave];
  const persona = { tipo: 'individual', ...personaDeDemo(PRIMERA_PERSONA[clave]) };
  const proveedores = {
    arrendante: await proveedor(dueno, { n, nombre: persona, opcionalSimplificado: true }),
    suministros: await proveedor(dueno, { n: n + 1, nombre: juridica(`Suministros Vereda ${clave}`) }),
    servicios: await proveedor(dueno, { n: n + 2, nombre: juridica(`Servicios Quebrada ${clave}`) }),
  };
  const clientes: Cliente[] = [];
  for (const [i, nombre] of NOMBRES_DE_CLIENTES[clave].entries()) {
    clientes.push(await cliente(dueno, n + 3 + i, nombre));
  }
  return { proveedores, clientes };
}

async function conceptos(dueno: ClienteDeDemo, { clave, compras }: EmpresaDeLaOficina) {
  const deGasto = new Map<string, string>();
  for (const { concepto: nombre } of compras) {
    deGasto.set(nombre, await crear(dueno, '/api/libro-de-compras/conceptos-de-gasto', gasto(nombre)));
  }
  const bancos = new Map<string, string>();
  for (const nombre of CONCEPTOS_DE_BANCOS[clave]) {
    bancos.set(nombre, await crear(dueno, '/api/bancos/conceptos', concepto(nombre)));
  }
  const conceptoDeIngresoId = await crear(dueno, '/api/libro-de-ventas/conceptos-de-ingreso', {
    ...{ nombre: 'Servicios prestados', tipo: 'servicio', activo: true },
  });
  return { gasto: deGasto, bancos, conceptoDeIngresoId };
}

export async function crearCatalogos(dueno: ClienteDeDemo, empresa: EmpresaDeLaOficina): Promise<CatalogosDeLaOficina> {
  return {
    cuentaBancariaId: await cuentaBancaria(dueno, empresa),
    ...(await conceptos(dueno, empresa)),
    ...(await terceros(dueno, empresa)),
  };
}
