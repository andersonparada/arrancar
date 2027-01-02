/**
 * LC-DP: cada ruta pide su permiso, y en una cuenta con dos empresas (una con Cuentas por pagar y otra que anota aquí
 * sus pagos) ninguna ve ni toca lo de la otra.
 */
import { beforeAll, describe, expect, it } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { MODULOS_DE_CUENTAS_POR_PAGAR } from './soporte/cuentas-por-pagar.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  documentoDePrueba,
  prepararEscenario,
  RUTA_DOCUMENTOS,
  type EscenarioDeDocumentos,
} from './soporte/escenario-de-documentos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let e: EscenarioDeDocumentos;
let empresaConPagos: string;
let pagada: { documentoId: string; pagoId: string };
const usuarios: Record<string, ClienteApi> = {};

const VARIABLE = '/api/configuracion/libro-de-compras.compras_pagadas.activas';
const NADA = '00000000-0000-4000-8000-000000000000';
const EFECTIVO = { forma: 'efectivo' };

async function exito(peticion: Promise<{ estado: number; cuerpo: any }>) {
  const { estado, cuerpo } = await peticion;
  expect(estado, JSON.stringify(cuerpo)).toBeLessThan(300);
  return cuerpo;
}

const activar = (empresaId: string) => exito(e.cuenta.propietario.put('/api/sesion/empresa-activa', { empresaId }));

beforeAll(async () => {
  e = await prepararEscenario(entorno, 'pagadaspermisos', MODULOS_DE_CUENTAS_POR_PAGAR);
  for (const [nombres, permisos] of [
    ['Ver', ['libro-de-compras.documentos.ver']],
    ['Crear', ['libro-de-compras.documentos.crear']],
    ['Aclarar', ['libro-de-compras.pagos.aclarar']],
    ['Corregir', ['libro-de-compras.pagos.corregir']],
    ['Anular', ['libro-de-compras.documentos.anular']],
    ['Reporte', ['libro-de-compras.compras-pagadas.ver']],
    ['Exportar', ['libro-de-compras.compras-pagadas.exportar']],
  ] as const) {
    usuarios[nombres] = await crearUsuarioConPermisos(entorno, e.cuenta, {
      ...{ nombres, apellidos: 'Pagadas' },
      permisos: [...permisos],
    });
  }
  const segunda = await exito(e.cuenta.propietario.post('/api/empresas', { nombre: 'Quesería', nit: '2345678-7' }));
  empresaConPagos = segunda.id;
  await activar(empresaConPagos);
  await exito(
    e.cuenta.propietario.put(`/api/empresas/${empresaConPagos}`, {
      ...{ nombre: 'Quesería', nit: '2345678-7' },
      secciones: { 'libro-de-compras': { tipoDePersona: 'juridica', regimenIva: 'general' } },
    }),
  );
  await entorno.soporte.put('/api/sesion/empresa-activa', { empresaId: empresaConPagos });
  await exito(entorno.soporte.put(VARIABLE, { nivel: 'empresa', valor: true, motivo: 'Prueba' }));
  pagada = await comprarPagada();
  await activar(e.cuenta.empresaId);
});

async function comprarPagada() {
  const concepto = await exito(
    e.cuenta.propietario.post('/api/libro-de-compras/conceptos-de-gasto', {
      ...{ nombre: 'Leche', tipoPorOmision: 'bien', activo: true },
      ...{ esProductoAgropecuario: false, esActivoFijo: false },
    }),
  );
  const documento = documentoDePrueba(e, {
    ...{ destino: 'libro-de-compras', pago: { situacion: 'pagada', ...EFECTIVO }, nitReceptor: '23456787' },
    lineas: [{ conceptoId: concepto.id, total: '1120.00' }],
  });
  const creado = await exito(e.cuenta.propietario.post(RUTA_DOCUMENTOS, documento));
  const documentoId = creado.documento.id as string;
  const pagos = await exito(e.cuenta.propietario.get(`${RUTA_DOCUMENTOS}/${documentoId}/pagos`));
  return { documentoId, pagoId: pagos.pagos[0].id as string };
}

interface Ruta {
  /** Los únicos usuarios que la pueden usar. */
  con: string | string[];
  metodo: 'get' | 'post';
  url: string;
  cuerpo?: object;
}

const PAGO = `/api/libro-de-compras/pagos/${NADA}`;

const RUTAS: Ruta[] = [
  { con: 'Ver', metodo: 'get', url: `${RUTA_DOCUMENTOS}/${NADA}/pagos` },
  { con: 'Crear', metodo: 'post', url: `${RUTA_DOCUMENTOS}/${NADA}/pagos`, cuerpo: EFECTIVO },
  { con: 'Crear', metodo: 'post', url: `${RUTA_DOCUMENTOS}/${NADA}/devoluciones`, cuerpo: EFECTIVO },
  { con: 'Aclarar', metodo: 'post', url: `${PAGO}/aclarar`, cuerpo: EFECTIVO },
  { con: 'Corregir', metodo: 'post', url: `${PAGO}/corregir`, cuerpo: { datos: EFECTIVO, motivo: 'x' } },
  { con: 'Corregir', metodo: 'post', url: `${PAGO}/quitar`, cuerpo: { motivo: 'x' } },
  { con: 'Reporte', metodo: 'get', url: '/api/libro-de-compras/compras-pagadas' },
  { con: ['Crear', 'Aclarar', 'Corregir', 'Anular'], metodo: 'get', url: '/api/libro-de-compras/opciones-de-pago' },
  { con: 'Exportar', metodo: 'get', url: '/api/libro-de-compras/compras-pagadas/exportar' },
];

describe('permisos de las rutas de compras ya pagadas', () => {
  it.each(RUTAS)('solo el permiso de $con abre $metodo $url', async ({ con, metodo, url, cuerpo }) => {
    const llamar = (cliente: ClienteApi) => (metodo === 'get' ? cliente.get(url) : cliente.post(url, cuerpo));

    for (const [nombres, cliente] of Object.entries(usuarios)) {
      const { estado } = await llamar(cliente);
      if ([con].flat().includes(nombres)) expect(estado, nombres).not.toBe(403);
      else expect(estado, nombres).toBe(403);
    }
    expect((await llamar(entorno.nuevoCliente())).estado).toBe(401);
  });
});

describe('dos empresas de la misma cuenta', () => {
  it('cada una ofrece su destino y no los dos', async () => {
    const destinos = async () =>
      JSON.stringify(await exito(e.cuenta.propietario.get('/api/libro-de-compras/destinos')));

    expect(await destinos()).toContain('cuentas-por-pagar');
    expect(await destinos()).not.toContain('libro-de-compras');
    await activar(empresaConPagos);
    expect(await destinos()).toContain('libro-de-compras');
    expect(await destinos()).not.toContain('cuentas-por-pagar');
    await activar(e.cuenta.empresaId);
  });

  it('la de Cuentas por pagar no ve, no paga ni quita lo de la otra', async () => {
    const { propietario } = e.cuenta;
    const documento = `${RUTA_DOCUMENTOS}/${pagada.documentoId}`;
    const pago = `/api/libro-de-compras/pagos/${pagada.pagoId}`;

    const lista = await exito(propietario.get('/api/libro-de-compras/compras-pagadas'));
    const ajenas = [
      await propietario.get(`${documento}/pagos`),
      await propietario.post(`${documento}/pagos`, EFECTIVO),
      await propietario.post(`${documento}/devoluciones`, EFECTIVO),
      await propietario.post(`${pago}/quitar`, { motivo: 'Ajeno' }),
      await propietario.post(`${pago}/corregir`, { datos: EFECTIVO, motivo: 'Ajeno' }),
    ];

    expect(lista.filas).toEqual([]);
    for (const { estado, cuerpo } of ajenas) expect(estado, JSON.stringify(cuerpo)).toBeGreaterThanOrEqual(400);
    await activar(empresaConPagos);
    expect(await exito(propietario.get(`${documento}/pagos`))).toMatchObject({ saldo: '0.00', pagos: [{}] });
    await activar(e.cuenta.empresaId);
  });
});
