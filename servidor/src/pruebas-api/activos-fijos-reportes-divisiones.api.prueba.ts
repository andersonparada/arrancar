/** Movimientos del período (AF-10): lo que nace de una división no es un alta del mes de la compra del origen. */
import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { claseDe } from './soporte/escenario-de-activos.js';
import { dividir, grupoEnUso } from './soporte/escenario-de-divisiones.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'activos-fijos'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Reporte divisiones', usuario: 'propietarioreportediv', modulos });
  const claseId = await claseDe(cuenta, 'Instalaciones y mobiliario');
  const sillas = await grupoEnUso(cuenta, claseId, { cantidad: 50, monto: '15000.00' });
  expect((await dividir(cuenta, sillas)).estado).toBe(201);
});

describe('altas del período después de dividir', () => {
  it('el mes de la compra muestra solo el activo original, no el que nació de la división', async () => {
    const respuesta = await cuenta.propietario.get(
      '/api/activos-fijos/reportes/movimientos-del-periodo?desde=2026-09-01&hasta=2026-09-30&tipo=alta',
    );

    expect(respuesta.estado, JSON.stringify(respuesta.cuerpo)).toBe(200);
    expect(respuesta.cuerpo.filas).toHaveLength(1);
  });
});
