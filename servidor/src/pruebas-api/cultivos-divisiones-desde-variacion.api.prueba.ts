/**
 * CU-6e-P3 (respuesta del 2026-12-14): con el origen cerrado y el ciclo nuevo abierto, un recálculo de insumos le da al
 * ciclo nuevo su parte desde la variación de producción (`desde_variacion`); con `al_origen` o con los dos ciclos
 * cerrados, todo queda en variación. CU-6e-P6: los eventos llevan el ciclo que cede y el que recibe, también en cadena.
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

const RUTA = '/api/cultivos/aplicaciones';
const entorno = usarEntornoApi();
let escenario: EscenarioDeSiembras;
let propietario: ClienteApi;
let bodegaId = '';
let rubroId = '';
let referencias: Awaited<ReturnType<typeof crearReferencias>>;
let contador = 0;
const eventos: Array<Record<string, unknown>> = [];

beforeAll(async () => {
  for (const nombre of [
    'cultivos.ajuste_de_division_a_variacion',
    'cultivos.ajuste_de_division_desde_variacion',
  ] as const)
    busEventos.suscribir(nombre, (datos) => {
      eventos.push({ nombre, ...datos });
    });
  escenario = await armarEscenarioDeSiembras(entorno, 'divdesdevar');
  propietario = escenario.cuenta.propietario;
  referencias = await crearReferencias(propietario);
  bodegaId = await crearBodega(propietario);
  rubroId = (await propietario.post('/api/cultivos/rubros', { nombre: 'Fitosanitario', orden: 1, activo: true })).cuerpo
    .id as string;
});

afterAll(() => {
  eventos.length = 0;
});

const cerrar = (cicloId: string) =>
  comoPropietario("update cultivos.ciclos set estado = 'cerrado', fecha_de_cierre = '2026-12-01' where id = $1", [
    cicloId,
  ]);

async function dividir(
  cicloId: string,
  fecha: string,
  parcela: { parcelaId: string; cantidad: string },
): Promise<string> {
  const { parcelaId, cantidad } = parcela;
  contador += 1;
  const division = await propietario.post(`${RUTA_DE_CICLOS}/${cicloId}/dividir`, {
    fecha,
    codigo: `DV-N${contador}`,
    nombre: 'Milpa para silo',
    parcelas: [{ parcelaId, cantidad, unidad: 'm2' }],
  });
  expect(division.estado, JSON.stringify(division.cuerpo)).toBe(201);
  return division.cuerpo.cicloNuevoId as string;
}

/** Un ciclo de 4,000 m² con una aplicación de 10 unidades (Q20.00) y su división de 1,000 m² (Q5.00 para el nuevo). */
async function cicloAplicadoYDividido() {
  contador += 1;
  const articuloId = await crearArticuloDe(escenario.cuenta, referencias, { tipoDeInventario: 'materia_prima' });
  const compra = await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-03-01' },
    renglones: [{ articuloId, cantidad: '100', costoTotal: '200.00' }],
  });
  expect(compra.estado).toBe(201);
  const parcelaId = await crearParcelaSembrable(escenario, { codigo: `DV-${contador}`, uso: 'cultivo_anual' });
  const ciclo = await propietario.post(
    RUTA_DE_CICLOS,
    cuerpoDeCiclo(escenario, parcelaId, {
      codigo: `DV-C${contador}`,
      fechaDeSiembraPlaneada: '2026-02-01',
      parcelas: [{ parcelaId, cantidad: '4000', unidad: 'm2' }],
    }),
  );
  const cicloId = ciclo.cuerpo.id as string;
  const aplicada = await propietario.post(RUTA, {
    ...{ cicloId, fecha: '2026-05-10', bodegaId, rubroId },
    renglones: [{ articuloId, cantidad: '10' }],
  });
  expect(aplicada.estado, JSON.stringify(aplicada.cuerpo)).toBe(201);
  const nuevoId = await dividir(cicloId, '2026-07-01', { parcelaId, cantidad: '1000' });
  return { cicloId, articuloId, parcelaId, nuevoId };
}

const costoReal = async (cicloId: string) =>
  Math.round(Number((await propietario.get(`${RUTA_DE_CICLOS}/${cicloId}/costos`)).cuerpo.costoReal) * 100);

/** Una compra con fecha anterior a la salida: Inventarios recostea la aplicación, +Q10.00 con estos montos. */
async function recalcular(articuloId: string) {
  eventos.length = 0;
  const compra = await entrada(propietario, {
    ...{ bodegaId, fecha: '2026-04-01' },
    renglones: [{ articuloId, cantidad: '100', costoTotal: '400.00' }],
  });
  expect(compra.estado, JSON.stringify(compra.cuerpo)).toBe(201);
}

const ajustesDe = (cicloNuevoId: string) =>
  comoPropietario<{ tratamiento: string; monto: string; recalculo: boolean }>(
    `select a.tratamiento, a.monto::text, a.recalculo_id is not null as recalculo
       from cultivos.ajustes_de_division a join cultivos.divisiones_de_ciclo d on d.id = a.division_id
      where d.ciclo_nuevo_id = $1 order by a.fecha, a.creado_en`,
    [cicloNuevoId],
  );

describe('recálculo con el origen cerrado', () => {
  it('el ciclo nuevo abierto recibe su parte desde la variación y el origen no cambia', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    await cerrar(cicloId);

    await recalcular(articuloId);

    expect([await costoReal(cicloId), await costoReal(nuevoId)]).toEqual([1500, 750]);
    expect(await ajustesDe(nuevoId)).toEqual([{ tratamiento: 'desde_variacion', monto: '2.50', recalculo: true }]);
    expect(eventos).toMatchObject([
      { nombre: 'cultivos.ajuste_de_division_desde_variacion', cicloId, cicloNuevoId: nuevoId, montoCentavos: 250 },
    ]);
    expect(eventos[0]).toHaveProperty('cultivoNuevoId');
    expect(eventos[0]).toHaveProperty('claseDeCicloNuevo');
    expect(eventos[0]).toHaveProperty('destinoNuevoId');
  });

  it('con los dos ciclos cerrados todo queda en variación, sin ajuste', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    await cerrar(cicloId);
    await cerrar(nuevoId);

    await recalcular(articuloId);

    expect(await costoReal(nuevoId)).toBe(500);
    expect(await ajustesDe(nuevoId)).toEqual([]);
    expect(eventos).toEqual([]);
  });

  it('con la política al_origen el ciclo nuevo no recibe nada', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    await comoPropietario(
      "update cultivos.divisiones_de_ciclo set politica_de_costo_tardio = 'al_origen' where ciclo_nuevo_id = $1",
      [nuevoId],
    );
    await cerrar(cicloId);

    await recalcular(articuloId);

    expect(await costoReal(nuevoId)).toBe(500);
    expect(await ajustesDe(nuevoId)).toEqual([]);
  });

  it('una anulación no deshace una división con ajustes desde variación', async () => {
    const { cicloId, nuevoId, articuloId } = await cicloAplicadoYDividido();
    await cerrar(cicloId);
    await recalcular(articuloId);

    const anulada = await propietario.post(`/api/cultivos/divisiones/${await divisionDe(nuevoId)}/anular`, {
      motivo: 'prueba',
    });

    expect(anulada.estado).toBeGreaterThanOrEqual(400);
  });
});

async function divisionDe(cicloNuevoId: string): Promise<string> {
  const filas = await comoPropietario<{ id: string }>(
    'select id from cultivos.divisiones_de_ciclo where ciclo_nuevo_id = $1',
    [cicloNuevoId],
  );
  return filas[0]?.id ?? '';
}

describe('cadena X → Y → Z con X cerrado', () => {
  it('Y recibe desde variación y le pasa su parte a Z; el que cede en la segunda división es Y', async () => {
    const { cicloId: x, nuevoId: y, parcelaId, articuloId } = await cicloAplicadoYDividido();
    const z = await dividir(y, '2026-08-01', { parcelaId, cantidad: '500' });
    await cerrar(x);
    await cerrar(z);

    await recalcular(articuloId);

    // Y recibe Q2.50 de X y de lo que tiene (Q7.50) le corresponde a Z la mitad: Q3.75, de los que ya tenía Q2.50;
    // como Z está cerrado, lo que falta (Q1.25) va a variación.
    expect(await ajustesDe(y)).toEqual([{ tratamiento: 'desde_variacion', monto: '2.50', recalculo: true }]);
    expect(await ajustesDe(z)).toEqual([{ tratamiento: 'a_variacion', monto: '1.25', recalculo: true }]);
    expect(eventos).toHaveLength(2);
    expect(eventos).toContainEqual(
      expect.objectContaining({ nombre: 'cultivos.ajuste_de_division_desde_variacion', cicloId: x, cicloNuevoId: y }),
    );
    expect(eventos).toContainEqual(
      expect.objectContaining({
        nombre: 'cultivos.ajuste_de_division_a_variacion',
        cicloId: y,
        cicloNuevoId: z,
        montoCentavos: 125,
      }),
    );
  });
  it('X abierto, Y cerrado, Z abierto: Z recibe su parte desde variación por la división de Y', async () => {
    const { cicloId: x, nuevoId: y, parcelaId, articuloId } = await cicloAplicadoYDividido();
    const z = await dividir(y, '2026-08-01', { parcelaId, cantidad: '500' });
    await cerrar(y);

    await recalcular(articuloId);

    // X (abierto) lleva Q30; Y (cerrado) debía quedar con Q7.50, así que le faltan Q2.50 (a variación), y Z recibe la mitad.
    expect(await costoReal(x)).toBe(2250);
    expect(await ajustesDe(y)).toEqual([{ tratamiento: 'a_variacion', monto: '2.50', recalculo: false }]);
    expect(await ajustesDe(z)).toEqual([{ tratamiento: 'desde_variacion', monto: '1.25', recalculo: true }]);
    expect(await costoReal(z)).toBe(375);
    expect(eventos).toContainEqual(
      expect.objectContaining({
        nombre: 'cultivos.ajuste_de_division_desde_variacion',
        cicloId: y,
        cicloNuevoId: z,
        montoCentavos: 125,
      }),
    );
  });

  it('X cerrado, Y cerrado, Z abierto: Z recibe su parte desde variación y sale el evento de Y a Z', async () => {
    const { cicloId: x, nuevoId: y, parcelaId, articuloId } = await cicloAplicadoYDividido();
    const z = await dividir(y, '2026-08-01', { parcelaId, cantidad: '500' });
    await cerrar(x);
    await cerrar(y);

    await recalcular(articuloId);

    expect(await ajustesDe(y)).toEqual([]);
    expect(await ajustesDe(z)).toEqual([{ tratamiento: 'desde_variacion', monto: '1.25', recalculo: true }]);
    expect(await costoReal(z)).toBe(375);
    expect(eventos).toMatchObject([
      { nombre: 'cultivos.ajuste_de_division_desde_variacion', cicloId: y, cicloNuevoId: z, montoCentavos: 125 },
    ]);
  });
});
