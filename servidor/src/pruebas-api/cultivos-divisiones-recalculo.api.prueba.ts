/**
 * CU-6e: un recálculo de insumos de una aplicación anterior a la división se reparte con el ciclo nuevo, y si ese ciclo
 * ya cerró su parte va a variación de producción agrícola (`diseno-cultivos.md` §22.3). El recálculo lo causa quien
 * registra una compra con fecha anterior, que puede no ver la localidad del ciclo (S-1).
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { busEventos } from '../modulos/core/eventos/bus-eventos.js';
import { crearArticuloDe, crearReferencias } from './cultivos.soporte.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  RUTA_DE_CICLOS,
  armarEscenarioDeSiembras,
  crearParcelaSembrable,
  cuerpoDeCiclo,
  type EscenarioDeSiembras,
} from './soporte/escenario-de-ciclos.js';
import { crearBodega, entrada } from './soporte/escenario-de-kardex.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

const RUTA = '/api/cultivos/aplicaciones';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let comprador: ClienteApi;
let bodegaId = '';
let rubroId = '';
let referencias: Awaited<ReturnType<typeof crearReferencias>>;
let contador = 0;
const eventos: Array<Record<string, unknown>> = [];

beforeAll(async () => {
  busEventos.suscribir('cultivos.ajuste_de_division_a_variacion', (datos) => {
    eventos.push({ ...datos });
  });
  escenario = await armarEscenarioDeSiembras(entorno, 'divrecalculo');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  rubroId = (await propietario.post('/api/cultivos/rubros', { nombre: 'Fitosanitario', orden: 1, activo: true })).cuerpo
    .id as string;
  comprador = await crearUsuarioConPermisos(entorno, escenario.cuenta, {
    nombres: 'Comprador',
    apellidos: 'Deinsumosdos',
    permisos: ['inventarios.entradas.crear', 'inventarios.articulos.ver'],
  });
  const usuarioId = (await comprador.get('/api/sesion')).cuerpo.usuario.id as string;
  await propietario.put(`/api/inventarios/bodegas/accesos/${usuarioId}`, { bodegaIds: [bodegaId] });
});

afterAll(() => {
  eventos.length = 0;
});

/** Un insumo con 100 unidades compradas a Q2.00: cada prueba tiene el suyo, porque el recálculo cambia su promedio. */
async function nuevoInsumo(): Promise<string> {
  const articuloId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const compra = await entrada(propietario, {
    bodegaId,
    fecha: '2026-03-01',
    renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  expect(compra.estado).toBe(201);
  return articuloId;
}

/** Un ciclo de 4,000 m² con una aplicación de 10 unidades (Q20.00) y su división de 1,000 m². */
async function cicloAplicadoYDividido() {
  contador += 1;
  const articuloId = await nuevoInsumo();
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `RC-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `RC-C${contador}`,
      fechaDeSiembraPlaneada: '2026-02-01',
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    }),
  );
  expect(ciclo.estado, JSON.stringify(ciclo.cuerpo)).toBe(201);
  const cicloId = ciclo.cuerpo.id as string;
  const aplicada = await propietario.post(RUTA, {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const division = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
    fecha: '2026-07-01',
    codigo: `RC-N${contador}`,
    nombre: 'Milpa para silo',
    parcelas: [{ parcelaId, cantidad: '1000', unidad: 'm2' }],
  });
  expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
  return { cicloId, articuloId, nuevoId: division.cuerpo.cicloNuevoId as string };
}

const costoReal = async (cicloId: string) =>
  Math.round(Number((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal) * 100);

/** Una compra con fecha anterior a la salida: Inventarios recostea la aplicación (flujo real). */
async function comprarConFechaAnterior(articuloId: string, fecha: string, costoTotal: string) {
  const compra = await entrada(comprador, {
    bodegaId,
    fecha,
    renglones: [{ articuloId, cantidad: '100', costoTotal }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
}

describe('el recálculo de una aplicación anterior a la división', () => {
  it('se reparte con el ciclo nuevo aunque quien compra no vea la localidad', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    expect([await costoReal(cicloId), await costoReal(nuevoId)]).toEqual([1500, 500]);

    await comprarConFechaAnterior(articuloId, '2026-04-01', '400.00');

    expect([await costoReal(cicloId), await costoReal(nuevoId)]).toEqual([2250, 750]);
    const ajustes = await comoPropietario<{ tratamiento: string; monto: string }>(
      `select a.tratamiento, a.monto::text from cultivos.ajustes_de_division a
         join cultivos.divisiones_de_ciclo d on d.id = a.division_id where d.ciclo_nuevo_id = $1`,
      [nuevoId],
    );
    expect(ajustes).toEqual([{ tratamiento: 'al_ciclo', monto: '2.50' }]);
  });

  it('con el ciclo nuevo cerrado, su parte va a variación de producción y se anuncia', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    await comoPropietario(
      "update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-12-01' where id = $1",
      [nuevoId],
    );
    eventos.length = 0;

    await comprarConFechaAnterior(articuloId, '2026-04-02', '600.00');

    // El recálculo sube Q20.00 el costo del origen; del Q10.00 que le tocaría al nuevo, Q5.00 ya estaban trasladados.
    expect(await costoReal(nuevoId)).toBe(500);
    expect(await costoReal(cicloId)).toBe(3000);
    const ajustes = await comoPropietario<{ tratamiento: string; monto: string }>(
      `select a.tratamiento, a.monto::text from cultivos.ajustes_de_division a
         join cultivos.divisiones_de_ciclo d on d.id = a.division_id where d.ciclo_nuevo_id = $1`,
      [nuevoId],
    );
    expect(ajustes).toEqual([{ tratamiento: 'a_variacion', monto: '5.00' }]);
    expect(eventos).toMatchObject([{ cicloId, cicloNuevoId: nuevoId, montoCentavos: 500 }]);
  });
});
