import { beforeAll, describe, expect, it } from 'vitest';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/inventarios/autorizaciones-del-libro';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;

let siguienteFolio = 1;

/** Cada autorización toma un folio propio: los rangos de una empresa no se traslapan. */
const datos = (cambios: Record<string, unknown> = {}) => {
  const folio = siguienteFolio++;
  return {
    numeroDeAutorizacion: 'Registro de prueba',
    fechaDeAutorizacion: '2026-01-15',
    folioDesde: folio,
    folioHasta: folio,
    ...cambios,
  };
};

beforeAll(async () => {
  const modulos = ['terceros', 'libro-de-compras', 'inventarios'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Generada', usuario: 'propietariogenerado', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
});

describe('autorizaciones del libro por API', () => {
  it('se registran, se listan y se cambian', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(
      `${RUTA}/${id}`,
      datos({ numeroDeAutorizacion: 'Registro cambiado' }),
    );

    expect(creado.estado).toBe(201);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toEqual([cambiado.cuerpo]);
    expect(cambiado.cuerpo.numeroDeAutorizacion).toBe('Registro cambiado');
  });

  it('se eliminan', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos());
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);

    expect(eliminado.estado).toBe(204);
    expect((await cuenta.propietario.get(`${RUTA}/${creado.cuerpo.id}`)).estado).toBe(404);
  });

  it('otra cuenta no los ve', async () => {
    const ajeno = await otraCuenta.propietario.post(RUTA, datos());

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await otraCuenta.propietario.get(RUTA)).cuerpo).toEqual([ajeno.cuerpo]);
  });

  it('rechaza folios que se traslapan con otra autorización de la empresa', async () => {
    await cuenta.propietario.post(RUTA, datos({ folioDesde: 1000, folioHasta: 1100 }));
    const traslapada = await cuenta.propietario.post(RUTA, datos({ folioDesde: 1100, folioHasta: 1200 }));
    const alReves = await cuenta.propietario.post(RUTA, datos({ folioDesde: 20, folioHasta: 10 }));

    expect(traslapada.estado).toBe(422);
    expect(traslapada.cuerpo.error.codigo).toBe('traslape');
    expect(alReves.estado).toBe(400);
  });

  it('otra empresa puede usar los mismos folios', async () => {
    const mismos = { folioDesde: 5000, folioHasta: 5010 };
    await cuenta.propietario.post(RUTA, datos(mismos));

    expect((await otraCuenta.propietario.post(RUTA, datos(mismos))).estado).toBe(201);
  });

  it('para registrar hace falta el permiso de crear', async () => {
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['inventarios.autorizaciones-del-libro.ver'],
    });

    expect((await lector.get(RUTA)).estado).toBe(200);
    expect((await lector.post(RUTA, datos())).estado).toBe(403);
  });
});
