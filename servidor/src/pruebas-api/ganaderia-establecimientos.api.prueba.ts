import { beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import type { ClienteApi } from './soporte/cliente-api.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import { crearLocalidadDePrueba } from './soporte/escenario-de-parcelas.js';
import { crearUsuarioConPermisos, darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const RUTA = '/api/ganaderia/establecimientos';
const entorno = usarEntornoApi();
let cuenta: CuentaDePrueba;
let otraCuenta: CuentaDePrueba;
let encargado: ClienteApi;
let localidadDelPropietario: string;
let localidadDelEncargado: string;
let contador = 0;

const datos = (localidadId: string, cambios: Record<string, unknown> = {}) => ({
  localidadId,
  cue: `${String(++contador).padStart(13, '0')}`,
  inscritoEnMaga: true,
  fechaDeInscripcion: '2026-01-15',
  georreferenciadoAnteSat: false,
  tenencia: 'propia',
  titularId: null,
  titular: null,
  especies: ['bovino'],
  observaciones: null,
  ...cambios,
});

/** Una finca nueva para el propietario: una localidad no admite dos establecimientos. */
const fincaNueva = () => crearLocalidadDePrueba(cuenta.propietario, `EST-${++contador}`);

beforeAll(async () => {
  const modulos = ['terceros', 'parcelas', 'ganaderia'];
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Establecimientos', usuario: 'propietarioestab', modulos });
  otraCuenta = await darDeAltaCuenta(entorno, { nombre: 'Ajena', usuario: 'propietarioajeno', modulos });
  encargado = await crearUsuarioConPermisos(entorno, cuenta, {
    nombres: 'Encargado',
    apellidos: 'Deestablecimiento',
    permisos: [
      ...['ver', 'crear', 'editar', 'eliminar'].map((accion) => `ganaderia.establecimientos.${accion}`),
      'empresas.localidades.ver',
      'empresas.localidades.crear',
      'empresas.tipos-de-localidad.ver',
    ],
  });
  localidadDelPropietario = await crearLocalidadDePrueba(cuenta.propietario, 'PROP-1');
  localidadDelEncargado = await crearLocalidadDePrueba(encargado, 'ENC-1');
});

describe('establecimientos por API', () => {
  it('se registran con el nombre de su finca, se listan y se cambian', async () => {
    const localidadId = await fincaNueva();
    const creado = await cuenta.propietario.post(RUTA, datos(localidadId));
    const id = creado.cuerpo.id;
    const cambiado = await cuenta.propietario.put(
      `${RUTA}/${id}`,
      datos(localidadId, { cue: '1111111111111', especies: ['bovino', 'bubalino'] }),
    );

    expect(creado.estado).toBe(201);
    expect(creado.cuerpo.localidadNombre).toMatch(/^Finca EST-/);
    expect((await cuenta.propietario.get(`${RUTA}/${id}`)).cuerpo).toEqual(cambiado.cuerpo);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).toContainEqual(cambiado.cuerpo);
    expect(cambiado.cuerpo).toMatchObject({ cue: '1111111111111', especies: ['bovino', 'bubalino'] });
  });

  it('una finca tiene un solo establecimiento y el CUE no se repite', async () => {
    const localidadId = await fincaNueva();
    await cuenta.propietario.post(RUTA, datos(localidadId, { cue: '2222222222222' }));

    const otraVezLaFinca = await cuenta.propietario.post(RUTA, datos(localidadId));
    const mismoCue = await cuenta.propietario.post(RUTA, datos(await fincaNueva(), { cue: '2222222222222' }));

    expect(otraVezLaFinca.estado).toBe(409);
    expect(mismoCue.estado).toBe(409);
  });

  it('valida el CUE, la inscripción, el titular, las especies y las fechas', async () => {
    const localidadId = await fincaNueva();
    const respuestas = await Promise.all(
      [
        { cue: '123' },
        { fechaDeInscripcion: null },
        { inscritoEnMaga: false },
        { tenencia: 'arrendada' },
        { especies: ['porcino'] },
        { especies: ['dragon'] },
        { fechaDeInscripcion: '2999-01-01' },
        { colorDeLaCerca: 'rojo' },
      ].map((cambio) => cuenta.propietario.post(RUTA, datos(localidadId, cambio))),
    );

    expect(respuestas.map(({ estado }) => estado)).toEqual([400, 400, 400, 400, 400, 400, 400, 400]);
    expect(respuestas.map(({ cuerpo }) => cuerpo.error.codigo).slice(0, 5)).toEqual([
      'cue_invalido',
      'establecimiento_invalido',
      'establecimiento_invalido',
      'establecimiento_invalido',
      'especie_no_habilitada',
    ]);
  });

  it('el titular sale del tercero, nunca de lo que escribe el cliente', async () => {
    const tercero = await cuenta.propietario.post('/api/terceros', {
      tipo: 'individual',
      nombres: 'Rosa',
      apellidos: 'Díaz',
    });

    const creado = await cuenta.propietario.post(
      RUTA,
      datos(await fincaNueva(), { tenencia: 'ajena', titularId: tercero.cuerpo.id, titular: 'Nombre inventado' }),
    );

    expect(creado.cuerpo).toMatchObject({ titularId: tercero.cuerpo.id, titular: 'Rosa Díaz' });
  });

  it('un tercero de otra cuenta se trata como inexistente', async () => {
    const ajeno = await otraCuenta.propietario.post('/api/terceros', {
      tipo: 'individual',
      nombres: 'Ana',
      apellidos: 'Gómez',
    });

    const respuesta = await cuenta.propietario.post(
      RUTA,
      datos(await fincaNueva(), { tenencia: 'ajena', titularId: ajeno.cuerpo.id }),
    );

    expect(respuesta.estado).toBe(404);
  });

  it('se eliminan y queda el rastro en la auditoría', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos(await fincaNueva()));
    const eliminado = await cuenta.propietario.delete(`${RUTA}/${creado.cuerpo.id}`);

    expect(eliminado.estado).toBe(204);
    const entradas = await comoPropietario(
      "select accion, anterior->>'cue' as cue from core.auditoria where recurso = 'ganaderia.establecimientos' and registro_id = $1",
      [creado.cuerpo.id],
    );
    expect(entradas).toEqual([{ accion: 'eliminar', cue: creado.cuerpo.cue }]);
  });

  it('otra cuenta no los ve', async () => {
    const localidadAjena = await crearLocalidadDePrueba(otraCuenta.propietario, 'AJENA-1');
    const ajeno = await otraCuenta.propietario.post(RUTA, datos(localidadAjena));

    expect((await cuenta.propietario.get(`${RUTA}/${ajeno.cuerpo.id}`)).estado).toBe(404);
    expect((await cuenta.propietario.get(RUTA)).cuerpo).not.toContainEqual(ajeno.cuerpo);
  });
});

describe('alcance por finca', () => {
  it('quien no ve una finca no ve, crea, cambia ni elimina su establecimiento', async () => {
    const ajeno = await cuenta.propietario.post(RUTA, datos(localidadDelPropietario));
    const propio = await encargado.post(RUTA, datos(localidadDelEncargado));
    const id = ajeno.cuerpo.id;

    const visibles = ((await encargado.get(RUTA)).cuerpo as Array<{ id: string }>).map((fila) => fila.id);
    const respuestas = [
      await encargado.get(`${RUTA}/${id}`),
      await encargado.put(`${RUTA}/${id}`, datos(localidadDelPropietario)),
      await encargado.delete(`${RUTA}/${id}`),
      await encargado.post(RUTA, datos(await fincaNueva())),
    ];

    expect(propio.estado).toBe(201);
    expect(visibles).toContain(propio.cuerpo.id);
    expect(visibles).not.toContain(id);
    expect(respuestas.map(({ estado }) => estado)).toEqual([404, 404, 404, 404]);
  });

  it('el mensaje de un CUE repetido en una finca que no ve no revela de quién es', async () => {
    await cuenta.propietario.post(RUTA, datos(await fincaNueva(), { cue: '3333333333333' }));

    const repetido = await encargado.post(RUTA, datos(localidadDelEncargado, { cue: '3333333333333' }));

    expect(repetido.estado).toBe(409);
    expect(JSON.stringify(repetido.cuerpo)).not.toMatch(/EST-|Finca/);
  });
});

describe('permisos y Excel', () => {
  it('cada acción exige su permiso y el Excel solo se exporta', async () => {
    const creado = await cuenta.propietario.post(RUTA, datos(await fincaNueva()));
    const lector = await crearUsuarioConPermisos(entorno, cuenta, {
      nombres: 'Solo',
      apellidos: 'Lectura',
      permisos: ['ganaderia.establecimientos.ver'],
    });
    const id = creado.cuerpo.id;

    const estados = [
      (await lector.get(RUTA)).estado,
      (await lector.post(RUTA, datos(localidadDelPropietario))).estado,
      (await lector.put(`${RUTA}/${id}`, datos(localidadDelPropietario))).estado,
      (await lector.delete(`${RUTA}/${id}`)).estado,
      (await lector.get(`${RUTA}/exportar`)).estado,
    ];

    expect(estados).toEqual([200, 403, 403, 403, 403]);
    expect((await cuenta.propietario.get(`${RUTA}/exportar`)).estado).toBe(200);
    expect((await cuenta.propietario.get(`${RUTA}/plantilla`)).estado).not.toBe(200);
  });
});
