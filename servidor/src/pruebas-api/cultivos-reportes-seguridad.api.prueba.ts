/**
 * CU-10 (quinta revisión): el tope de consultas y exportaciones es común a todos los reportes, exportar pide también ver
 * y las ventas de control piden `cuentas-por-cobrar.ventas.ver`.
 */
import { afterAll, beforeAll, describe, expect, it, vi } from 'vitest';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { armarEscenarioDeLotes, type EscenarioDeLotes } from './soporte/escenario-de-lotes-vendidos.js';
import {
  PERIODO_DE_REPORTES as PERIODO,
  RUTA_DE_REPORTES as RUTA,
  leerReporte,
} from './soporte/escenario-de-reportes-de-cultivos.js';
import { crearUsuarioConPermisos } from './soporte/escenarios.js';

vi.useFakeTimers({ toFake: ['Date'], now: new Date('2026-12-10T18:00:00Z') });
afterAll(() => vi.useRealTimers());

const entorno = usarEntornoApi();
let x: EscenarioDeLotes;

const usuario = (nombres: string, permisos: string[]): Promise<ClienteApi> =>
  crearUsuarioConPermisos(entorno, x.ventas.cuenta, { nombres, apellidos: 'Seguridad', permisos });

/** Pide `cantidad` veces alternando dos reportes y devuelve los estados. */
async function pedirVarias(cliente: ClienteApi, cantidad: number, sufijo: string): Promise<number[]> {
  const estados: number[] = [];
  for (let i = 0; i < cantidad; i += 1) {
    const clave = i % 2 === 0 ? 'jornales' : 'rendimientos';
    estados.push((await cliente.get(`${RUTA}/${clave}${sufijo}?${PERIODO}`)).estado);
  }
  return estados;
}

beforeAll(async () => {
  x = await armarEscenarioDeLotes(entorno, 'Seguridad de reportes');
});

describe('tope común de reportes por usuario', () => {
  it('60 consultas entre dos reportes y la siguiente responde 429', async () => {
    const cliente = await usuario('Consultador', ['cultivos.reportes.ver']);

    const estados = await pedirVarias(cliente, 61, '');

    expect(estados.slice(0, 60)).toEqual(Array(60).fill(200));
    expect(estados[60]).toBe(429);
  });

  it('10 exportaciones entre dos reportes y la siguiente responde 429', async () => {
    const cliente = await usuario('Exportador', ['cultivos.reportes.ver', 'cultivos.reportes.exportar']);

    const estados = await pedirVarias(cliente, 11, '/exportar');

    expect(estados.slice(0, 10)).toEqual(Array(10).fill(200));
    expect(estados[10]).toBe(429);
  });
});

describe('quién exporta y quién ve las ventas de control', () => {
  it('con .exportar y sin .ver recibe 403', async () => {
    const cliente = await usuario('Soloexporta', ['cultivos.reportes.exportar', 'cultivos.costos.ver']);

    expect((await cliente.get(`${RUTA}/jornales/exportar?${PERIODO}`)).estado).toBe(403);
  });

  it('sin cuentas-por-cobrar.ventas.ver la sección sale vacía con su nota; con él trae sus filas', async () => {
    const sinVentas = await usuario('Sinventas', ['cultivos.reportes.ver']);
    const seccionDe = async (cliente: ClienteApi) =>
      (await leerReporte('salidas-de-cosecha-sin-documento', cliente)).secciones.find(
        (s) => s.clave === 'ventas-de-control',
      )!;

    const vacia = await seccionDe(sinVentas);
    const llena = await seccionDe(x.propietario);

    expect(vacia.filas).toEqual([]);
    expect(vacia.notas).toEqual(['No incluye Ventas y cobros: no está activo o usted no lo puede ver.']);
    expect(llena.filas).toHaveLength(1);
  });
});
