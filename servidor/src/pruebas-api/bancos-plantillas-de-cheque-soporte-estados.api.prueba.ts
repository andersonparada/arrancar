/** IC-14: inactivar, reactivar, «de fábrica», uso, hoja de prueba y lo que ve la cuenta de las bases de soporte. */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { plantillaDeFabrica } from '../modulos/bancos/dominio/formatos-de-cheque/semilla-de-plantillas.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { escenarioDePlantillas, RUTA, RUTA_DE_CUENTA } from './soporte/escenario-de-plantillas-de-cheque.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const { publicacion, crearBase, limpiar, idDeSoporte } = escenarioDePlantillas(entorno);
let cuenta: CuentaDePrueba;
let otra: CuentaDePrueba;
let soporteId = '';

beforeAll(async () => {
  await limpiar();
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Estados IC14', usuario: 'duenoestadoicaa', modulos: ['bancos'] });
  otra = await darDeAltaCuenta(entorno, { nombre: 'Otra IC14', usuario: 'duenoestadoicbb', modulos: ['bancos'] });
  soporteId = await idDeSoporte();
});

afterAll(limpiar);

describe('inactivar, reactivar y volver a la de fábrica', () => {
  it('una base inactiva no se ofrece a la cuenta; reactivarla la devuelve; cada paso es una versión con autor', async () => {
    const base = await crearBase('estado');
    const ofrecidas = async () =>
      (await cuenta.propietario.get(`${RUTA_DE_CUENTA}/plantillas`)).cuerpo.map((p: { clave: string }) => p.clave);
    expect(await ofrecidas()).toContain(base);

    const inactiva = await entorno.soporte.post(`${RUTA}/${base}/inactivar`, { motivo: 'Se retira' });
    expect(inactiva.cuerpo).toMatchObject({ numero: 2, accion: 'inactivar', activa: false, creadaPor: soporteId });
    expect(await ofrecidas()).not.toContain(base);
    expect((await cuenta.propietario.get(`${RUTA_DE_CUENTA}/plantillas/${base}/prueba`)).estado).toBe(404);
    expect((await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(2, 30))).cuerpo.error.codigo).toBe(
      'plantilla_de_cheque_inactiva',
    );
    expect((await entorno.soporte.post(`${RUTA}/${base}/inactivar`, { motivo: 'Otra vez' })).estado).toBe(422);

    const reactivada = await entorno.soporte.post(`${RUTA}/${base}/reactivar`, { motivo: 'Vuelve' });
    expect(reactivada.cuerpo).toMatchObject({ numero: 3, accion: 'reactivar', activa: true });
    expect(reactivada.cuerpo.huella).toBe((await entorno.soporte.get(`${RUTA}/${base}/versiones/1`)).cuerpo.huella);
    expect(await ofrecidas()).toContain(base);
    expect((await entorno.soporte.post(`${RUTA}/${base}/reactivar`, { motivo: 'Otra vez' })).estado).toBe(422);
    expect((await entorno.soporte.post(`${RUTA}/${base}/inactivar`, {})).estado).toBe(400);
  });

  it('«de fábrica» publica una versión nueva con la semilla; no vale para una base propia', async () => {
    const semilla = plantillaDeFabrica('cheque_suelto_casillas');
    const ultima = (await entorno.soporte.get(`${RUTA}/cheque_suelto_casillas/versiones`)).cuerpo[0].numero;
    const movida = { ...semilla.formato, desplazamiento: { xMm: 2, yMm: 1 } };
    await entorno.soporte.post(`${RUTA}/cheque_suelto_casillas/versiones`, {
      ...publicacion(ultima, 30),
      nombre: 'Cambiada',
      formato: movida,
    });

    const devuelta = await entorno.soporte.post(`${RUTA}/cheque_suelto_casillas/de-fabrica`, { motivo: 'Se devuelve' });

    expect(devuelta.estado, JSON.stringify(devuelta.cuerpo)).toBe(200);
    expect(devuelta.cuerpo).toMatchObject({ numero: ultima + 2, nombre: semilla.nombre, motivo: 'Se devuelve' });
    expect(devuelta.cuerpo.formato).toEqual(semilla.formato);
    const propia = await crearBase('sinfabrica');
    const rechazo = await entorno.soporte.post(`${RUTA}/${propia}/de-fabrica`, { motivo: 'No hay' });
    expect(rechazo.cuerpo.error.codigo).toBe('plantilla_sin_version_de_fabrica');
  });
});

describe('uso, prueba y lo que ve la cuenta', () => {
  it('el uso de una versión cuenta cuentas y formatos con solo números, sin nombres', async () => {
    const uso = async () => (await entorno.soporte.get(`${RUTA}/cheque_suelto/versiones/1`)).cuerpo.uso;
    const antes = await uso();
    for (const [i, c] of [cuenta, otra].entries()) {
      const creado = await c.propietario.post(RUTA_DE_CUENTA, {
        nombre: `Uso ${i}`,
        base: 'cheque_suelto',
        ajustes: {},
      });
      expect(creado.estado, JSON.stringify(creado.cuerpo)).toBe(201);
    }

    const despues = await uso();

    expect(despues.cuentas).toBe(antes.cuentas + 2);
    expect(despues.formatos).toBe(antes.formatos + 2);
    expect(Object.keys(despues).sort()).toEqual(
      ['chequeras', 'chequerasProbadas', 'cuentas', 'formatos', 'formatosProbados'].sort(),
    );
    const lista = (await entorno.soporte.get(RUTA)).cuerpo.find((p: { clave: string }) => p.clave === 'cheque_suelto');
    expect(lista.uso.formatos).toBe(despues.formatos);
  });

  it('la hoja de prueba de una versión se arma, también la de una inactiva', async () => {
    const base = await crearBase('hoja');
    await entorno.soporte.post(`${RUTA}/${base}/inactivar`, { motivo: 'Se retira' });

    const hoja = await entorno.soporte.get(`${RUTA}/${base}/versiones/1/prueba`);

    expect(hoja.estado, JSON.stringify(hoja.cuerpo)).toBe(200);
    expect(hoja.cuerpo.probado).toBe(false);
    expect(hoja.cuerpo.cheque.campos.map((c: { clave: string }) => c.clave)).toContain('beneficiario');
    expect(hoja.cuerpo.cheque.campos.find((c: { clave: string }) => c.clave === 'fecha').texto).toMatch(
      /^Guatemala, \d{1,2} de \w+ de \d{4}$/,
    );
  });

  it('la cuenta ve la última versión activa de cada base sin autor ni uso, y arma la prueba de una base nueva', async () => {
    const base = await crearBase('cuenta');
    await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 36, { nombre: 'Segunda' }));

    const lista = await cuenta.propietario.get(`${RUTA_DE_CUENTA}/plantillas`);
    const vista = lista.cuerpo.find((p: { clave: string }) => p.clave === base);

    expect(Object.keys(vista).sort()).toEqual(
      ['clave', 'descripcion', 'formato', 'huella', 'motivo', 'nombre', 'version'].sort(),
    );
    expect(vista).toMatchObject({ version: 2, nombre: 'Segunda', motivo: 'Se corrió el beneficiario.' });
    expect(JSON.stringify(lista.cuerpo)).not.toContain(soporteId);
    expect(JSON.stringify(lista.cuerpo)).not.toContain('creada');
    const hoja = await cuenta.propietario.get(`${RUTA_DE_CUENTA}/plantillas/${base}/prueba`);
    expect(hoja.estado, JSON.stringify(hoja.cuerpo)).toBe(200);
    expect(hoja.cuerpo.nombre).toBe('Segunda');
  });
});
