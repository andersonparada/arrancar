/**
 * IC-14: las bases de cheque de la instalación que administra soporte (`docs/modulos/diseno-impresion-de-cheques.md`
 * §13.3 y §13.8): rutas con `proteger({ soloSuperacceso: true })` sin empresa, creación y publicación con `basadaEn`.
 */
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  escenarioDePlantillas,
  formatoBase,
  formatoMovido,
  RUTA,
} from './soporte/escenario-de-plantillas-de-cheque.js';
import { darDeAltaCuenta, type CuentaDePrueba } from './soporte/escenarios.js';

const entorno = usarEntornoApi();
const { sufijo, clave, nueva, publicacion, crearBase, limpiar, idDeSoporte } = escenarioDePlantillas(entorno);
let cuenta: CuentaDePrueba;
let soporteId = '';

beforeAll(async () => {
  await limpiar();
  cuenta = await darDeAltaCuenta(entorno, { nombre: 'Soporte IC14', usuario: 'duenosoporteicaa', modulos: ['bancos'] });
  soporteId = await idDeSoporte();
});

afterAll(limpiar);

describe('quién puede', () => {
  it('un usuario de cuenta, aun con acceso total, recibe 403 en cada ruta; sin sesión, 401', async () => {
    const base = await crearBase('permisos');
    const propietario = cuenta.propietario;
    const lecturas = [
      RUTA,
      `${RUTA}/${base}/versiones`,
      `${RUTA}/${base}/versiones/1`,
      `${RUTA}/${base}/versiones/1/prueba`,
    ];
    for (const url of lecturas) expect((await propietario.get(url)).estado, url).toBe(403);
    expect((await propietario.post(RUTA, nueva('permisos2'))).estado).toBe(403);
    expect((await propietario.post(`${RUTA}/${base}/versiones`, publicacion(1, 30))).estado).toBe(403);
    for (const accion of ['inactivar', 'reactivar', 'de-fabrica']) {
      expect((await propietario.post(`${RUTA}/${base}/${accion}`, { motivo: 'Prueba' })).estado, accion).toBe(403);
    }
    expect((await entorno.nuevoCliente().get(RUTA)).estado).toBe(401);
    expect((await propietario.get(RUTA)).cuerpo.error.codigo).toBe('sin_permiso');
  });

  it('soporte funciona sin empresa activa y ve las cuatro bases de fábrica con su uso', async () => {
    const soporte = entorno.nuevoCliente();
    await soporte.iniciarSesion('supergod', 'contrasena-de-soporte');

    const lista = await soporte.get(RUTA);

    expect(lista.estado).toBe(200);
    const claves = lista.cuerpo.map((p: { clave: string }) => p.clave);
    expect(claves).toEqual(expect.arrayContaining(['cheque_suelto', 'cheque_suelto_casillas', 'voucher_carta_arriba']));
    expect(lista.cuerpo[0]).toMatchObject({
      ultima: { numero: 1, activa: true },
      uso: { cuentas: expect.any(Number) },
    });
  });
});

describe('crear una base', () => {
  it('crea con su formato, la deja en la versión 1 con la huella y la autoría de soporte', async () => {
    const creada = await entorno.soporte.post(RUTA, nueva('crear'));

    expect(creada.estado, JSON.stringify(creada.cuerpo)).toBe(201);
    expect(creada.cuerpo).toMatchObject({
      numero: 1,
      accion: 'publicar',
      activa: true,
      motivo: null,
      creadaPor: soporteId,
    });
    expect(creada.cuerpo.huella).toMatch(/^v1:[0-9a-f]{64}$/);
    const [base] = await comoPropietario<{ creada_por: string }>(
      'select creada_por from bancos.plantillas_de_cheque where clave = $1',
      [clave('crear')],
    );
    expect(base!.creada_por).toBe(soporteId);
  });

  it('copia el formato de otra base y rechaza clave repetida, claves mal escritas y formato más copia', async () => {
    const origen = await crearBase('origen');
    await entorno.soporte.post(`${RUTA}/${origen}/versiones`, publicacion(1, 33.5));

    const copia = await entorno.soporte.post(RUTA, {
      clave: clave('copia'),
      nombre: 'Copia',
      descripcion: 'Copia de otra',
      copiaDe: origen,
    });

    expect(copia.estado, JSON.stringify(copia.cuerpo)).toBe(201);
    expect(copia.cuerpo.formato.beneficiario.xMm).toBe(33.5);
    expect((await entorno.soporte.post(RUTA, nueva('origen'))).estado).toBe(409);
    expect((await entorno.soporte.post(RUTA, nueva('Mal Escrita!', { clave: 'Mal Escrita' }))).estado).toBe(400);
    const dosFormas = await entorno.soporte.post(RUTA, nueva('dos', { copiaDe: origen }));
    expect(dosFormas.cuerpo.error.codigo).toBe('plantilla_nueva_incompleta');
    const ninguna = await entorno.soporte.post(RUTA, { clave: clave('ninguna'), nombre: 'N', descripcion: 'D' });
    expect(ninguna.cuerpo.error.codigo).toBe('plantilla_nueva_incompleta');
    const inexistente = await entorno.soporte.post(RUTA, {
      ...nueva('x'),
      formato: undefined,
      copiaDe: 'no_existe_xx',
    });
    expect(inexistente.estado).toBe(404);
  });

  it('revisa el formato completo: esquema estricto, un decimal y dentro del papel; no guarda lo rechazado', async () => {
    const conCampoLibre = await entorno.soporte.post(RUTA, nueva('libre', { formato: { ...formatoBase(), extra: 1 } }));
    const conDosDecimales = await entorno.soporte.post(RUTA, nueva('decimales', { formato: formatoMovido(30.25) }));
    const fuera = await entorno.soporte.post(RUTA, nueva('fuera', { formato: formatoMovido(500) }));

    expect(conCampoLibre.cuerpo.error.codigo).toBe('formato_de_cheque_invalido');
    expect(conDosDecimales.cuerpo.error.codigo).toBe('formato_de_cheque_invalido');
    expect(fuera.estado).toBe(400);
    const guardadas = await comoPropietario('select clave from bancos.plantillas_de_cheque where clave like $1', [
      `ic14\\_%\\_${sufijo}`,
    ]);
    const claves = guardadas.map((fila) => fila.clave);
    expect(claves).not.toContain(clave('libre'));
    expect(claves).not.toContain(clave('fuera'));
  });

  it('rechaza un cuerpo de más de 32 KB', async () => {
    const enorme = nueva('enorme', { formato: { ...formatoBase(), relleno: 'x'.repeat(40 * 1024) } });

    const respuesta = await entorno.soporte.post(RUTA, enorme);

    expect(respuesta.estado).toBe(413);
    const publicada = await entorno.soporte.post(`${RUTA}/${await crearBase('pesada')}/versiones`, {
      ...publicacion(1, 30),
      formato: { ...formatoBase(), relleno: 'x'.repeat(40 * 1024) },
    });
    expect(publicada.estado).toBe(413);
  });
});

describe('publicar', () => {
  it('publica la versión siguiente con su motivo, su autor y la huella del formato nuevo', async () => {
    const base = await crearBase('publicar');

    const v2 = await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 31));
    const historia = await entorno.soporte.get(`${RUTA}/${base}/versiones`);

    expect(v2.estado, JSON.stringify(v2.cuerpo)).toBe(201);
    expect(v2.cuerpo).toMatchObject({ numero: 2, motivo: 'Se corrió el beneficiario.', creadaPor: soporteId });
    expect(v2.cuerpo.huella).not.toBe((await entorno.soporte.get(`${RUTA}/${base}/versiones/1`)).cuerpo.huella);
    expect(historia.cuerpo.map((v: { numero: number }) => v.numero)).toEqual([2, 1]);
    expect(historia.cuerpo[0].formato).toBeUndefined();
    expect((await entorno.soporte.get(`${RUTA}/${base}/versiones/2`)).cuerpo.formato.beneficiario.xMm).toBe(31);
  });

  it('409 si basadaEn ya no es la última, y el motivo es obligatorio', async () => {
    const base = await crearBase('vieja');
    await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 31));

    const vieja = await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 32));
    const sinMotivo = await entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(2, 32, { motivo: '  ' }));

    expect(vieja.estado).toBe(409);
    expect(vieja.cuerpo.error.codigo).toBe('version_de_plantilla_desactualizada');
    expect(sinMotivo.estado).toBe(400);
  });

  it('dos publicaciones simultáneas de la misma versión: una gana y la otra recibe 409', async () => {
    const base = await crearBase('simultanea');

    const [a, b] = await Promise.all([
      entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 31)),
      entorno.soporte.post(`${RUTA}/${base}/versiones`, publicacion(1, 32)),
    ]);

    expect([a.estado, b.estado].sort()).toEqual([201, 409]);
    const perdedora = a.estado === 409 ? a : b;
    expect(perdedora.cuerpo.error.codigo).toBe('version_de_plantilla_desactualizada');
    expect((await entorno.soporte.get(`${RUTA}/${base}/versiones`)).cuerpo).toHaveLength(2);
  });

  it('una versión que no existe o una clave inventada responden 404', async () => {
    const base = await crearBase('inexistente');

    expect((await entorno.soporte.get(`${RUTA}/${base}/versiones/9`)).estado).toBe(404);
    expect((await entorno.soporte.get(`${RUTA}/${base}/versiones/9/prueba`)).estado).toBe(404);
    expect((await entorno.soporte.get(`${RUTA}/no_existe_xx/versiones`)).estado).toBe(404);
    expect((await entorno.soporte.post(`${RUTA}/no_existe_xx/versiones`, publicacion(1, 30))).estado).toBe(404);
  });
});
