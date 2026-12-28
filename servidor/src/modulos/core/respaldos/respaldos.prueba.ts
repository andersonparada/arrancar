import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsultarRespaldoParaLaEmpresa } from './aplicacion/casos-uso/consultar-respaldo-para-la-empresa.js';
import { ConsultarRespaldoParaSoporte } from './aplicacion/casos-uso/consultar-respaldo-para-soporte.js';
import { problemasDelRespaldo, type EstadoDelRespaldo } from './dominio/estado-del-respaldo.js';
import { EstadoDelRespaldoEnArchivo } from './infraestructura/estado-del-respaldo-en-archivo.js';

const AHORA = new Date('2027-01-10T12:00:00Z');
const hace = (horas: number) => new Date(AHORA.getTime() - horas * 3_600_000);
const buena = { configurada: true, ultima: hace(2), fallo: null };
const BIEN: EstadoDelRespaldo = { local: buena, externa: buena };
const ESCRITO = {
  ultimo_local: '2027-01-10T03:00:00Z',
  ultimo_externo: '2027-01-10T03:05:00Z',
  externo_configurado: true,
  error_local: null,
  error_externo: null,
};
let carpeta: string;

beforeAll(async () => void (carpeta = await mkdtemp(join(tmpdir(), 'respaldo-'))));
afterAll(() => rm(carpeta, { recursive: true, force: true }));

const consultaDe = async (contenido: string) => {
  const ruta = join(carpeta, 'respaldo.json');
  await writeFile(ruta, contenido);
  return new ConsultarRespaldoParaSoporte({
    lector: new EstadoDelRespaldoEnArchivo({ respaldo: ruta }),
    ahora: () => AHORA,
  });
};

describe('problemas del respaldo', () => {
  it('con las dos copias recientes no hay nada que avisar, ni al cumplir justo las 26 horas', () => {
    const alLimite = { ...buena, ultima: hace(26) };

    expect(problemasDelRespaldo(BIEN, AHORA)).toEqual([]);
    expect(problemasDelRespaldo({ local: alLimite, externa: alLimite }, AHORA)).toEqual([]);
  });

  it('una fecha futura es un problema, salvo la pequeña diferencia entre relojes', () => {
    const adelantada = { ...buena, ultima: hace(-1) };

    expect(problemasDelRespaldo({ local: { ...buena, ultima: hace(-0.05) }, externa: buena }, AHORA)).toEqual([]);
    expect(problemasDelRespaldo({ local: adelantada, externa: buena }, AHORA)).toEqual([
      { copia: 'local', problema: 'fecha_futura', motivo: null },
    ]);
  });

  it.each([
    ['atrasado', { ...buena, ultima: hace(27) }, null],
    ['nunca', { ...buena, ultima: null }, null],
    ['fallo', { ...buena, fallo: { en: hace(1), motivo: 'destino' } }, 'destino'],
    ['sin_configurar', { ...buena, configurada: false }, null],
  ])('avisa «%s» de la copia que lo tiene', (problema, externa, motivo) => {
    const horas = problema === 'atrasado' ? { horas: 26 } : {};

    expect(problemasDelRespaldo({ local: buena, externa }, AHORA)).toEqual([
      { copia: 'externa', problema, motivo, ...horas },
    ]);
  });
});

describe('estado del respaldo en el archivo', () => {
  it('lee lo que dejó el servicio de respaldo', async () => {
    const consulta = await consultaDe(JSON.stringify(ESCRITO));

    expect(await consulta.ejecutar()).toEqual({
      vigilado: true,
      alDia: true,
      legible: true,
      ultimoLocal: new Date(ESCRITO.ultimo_local),
      ultimoExterno: new Date(ESCRITO.ultimo_externo),
      problemas: [],
    });
  });

  it('un fallo anotado deja de estar al día, y la empresa solo sabe eso', async () => {
    const error_local = { en: '2027-01-10T11:00:00Z', motivo: 'base' };
    const soporte = await consultaDe(JSON.stringify({ ...ESCRITO, error_local }));

    expect((await soporte.ejecutar()).problemas).toEqual([{ copia: 'local', problema: 'fallo', motivo: 'base' }]);
    expect(await new ConsultarRespaldoParaLaEmpresa(soporte).ejecutar()).toEqual({
      vigilado: true,
      alDia: false,
      avisar: true,
    });
  });

  it.each(['', 'no es json', '{"ultimo_local":"ayer"}'])('lo ilegible («%s») no está al día', async (contenido) => {
    const consulta = await consultaDe(contenido);

    expect(await consulta.ejecutar()).toMatchObject({ vigilado: true, alDia: false, legible: false });
  });

  it.each([
    ['solo falta configurar la externa', { externo_configurado: false }, false],
    [
      'además falla la local',
      { externo_configurado: false, error_local: { en: AHORA.toISOString(), motivo: 'base' } },
      true,
    ],
    ['la externa configurada nunca salió', { ultimo_externo: null }, true],
  ])('a la empresa, si %s: avisar es %s', async (_caso, cambios, avisar) => {
    const soporte = await consultaDe(JSON.stringify({ ...ESCRITO, ...cambios }));

    const paraLaEmpresa = await new ConsultarRespaldoParaLaEmpresa(soporte).ejecutar();

    expect(paraLaEmpresa).toEqual({ vigilado: true, alDia: false, avisar });
  });

  it('lo que no es un archivo normal o pasa del tope no se lee', async () => {
    const enorme = await consultaDe(JSON.stringify({ ...ESCRITO, relleno: 'x'.repeat(5000) }));
    const carpetaEnSuLugar = new ConsultarRespaldoParaSoporte({
      lector: new EstadoDelRespaldoEnArchivo({ respaldo: carpeta }),
      ahora: () => AHORA,
    });

    expect(await enorme.ejecutar()).toMatchObject({ alDia: false, legible: false });
    expect(await carpetaEnSuLugar.ejecutar()).toMatchObject({ alDia: false, legible: false });
  });

  it('sin archivo todavía no se ha respaldado nunca', async () => {
    const lector = new EstadoDelRespaldoEnArchivo({ respaldo: join(carpeta, 'no-esta.json') });
    const consulta = new ConsultarRespaldoParaSoporte({ lector, ahora: () => AHORA });

    const { problemas } = await consulta.ejecutar();

    expect(problemas.map((p) => p.problema)).toEqual(['nunca', 'nunca']);
  });

  it('sin ruta configurada no se vigila nada', async () => {
    const lector = new EstadoDelRespaldoEnArchivo({ respaldo: undefined });
    const consulta = new ConsultarRespaldoParaSoporte({ lector, ahora: () => AHORA });

    expect(await consulta.ejecutar()).toMatchObject({ vigilado: false, alDia: true });
  });
});

describe('copia en la nube', () => {
  const NUBE = { horas_permitidas: 48, ultima_copia_subida: '2027-01-09T03:00:00Z', error: null };
  const SOLO_NUBE = { ...ESCRITO, ultimo_externo: null, externo_configurado: false, nube_configurada: true };

  const consultar = async (respaldo: object, nube: string | null) => {
    const rutas = { respaldo: join(carpeta, 'respaldo.json'), nube: join(carpeta, 'nube.json') };
    await writeFile(rutas.respaldo, JSON.stringify(respaldo));
    await rm(rutas.nube, { force: true });
    if (nube !== null) await writeFile(rutas.nube, nube);
    const lector = new EstadoDelRespaldoEnArchivo(rutas);
    return new ConsultarRespaldoParaSoporte({ lector, ahora: () => AHORA }).ejecutar();
  };

  it('como única copia de fuera, no se pide además la carpeta externa', async () => {
    const respuesta = await consultar(SOLO_NUBE, JSON.stringify(NUBE));

    expect(respuesta).toMatchObject({ alDia: true, ultimoNube: new Date(NUBE.ultima_copia_subida) });
    expect(respuesta).not.toHaveProperty('ultimoExterno');
  });

  it('con carpeta externa además, se vigilan las dos', async () => {
    const respuesta = await consultar({ ...ESCRITO, nube_configurada: true }, JSON.stringify(NUBE));

    expect(respuesta).toHaveProperty('ultimoExterno');
    expect(respuesta).toHaveProperty('ultimoNube');
  });

  it('avisa cuando pasa el plazo de la instalación sin subirse', async () => {
    const vieja = { ...NUBE, ultima_copia_subida: hace(49).toISOString() };

    const { problemas } = await consultar(SOLO_NUBE, JSON.stringify(vieja));

    expect(problemas).toEqual([{ copia: 'nube', problema: 'atrasado', motivo: null, horas: 48 }]);
  });

  it.each([
    { caso: 'nunca se subió (sin archivo)', nube: null, problema: 'nunca', motivo: null },
    { caso: 'nunca se subió', nube: { ...NUBE, ultima_copia_subida: null }, problema: 'nunca', motivo: null },
    {
      caso: 'falló',
      nube: { ...NUBE, error: { en: AHORA, motivo: 'credencial' } },
      problema: 'fallo',
      motivo: 'credencial',
    },
    { caso: 'no se entiende', nube: 'x', problema: 'fallo', motivo: 'ilegible' },
  ])('avisa si $caso', async ({ nube, problema, motivo }) => {
    const { problemas } = await consultar(SOLO_NUBE, nube === null ? null : JSON.stringify(nube));

    expect(problemas).toEqual([{ copia: 'nube', problema, motivo }]);
  });

  it('si no se pudo cifrar, el fallo se ve en la nube', async () => {
    const error_externo = { en: AHORA.toISOString(), motivo: 'llave' };

    const { problemas } = await consultar({ ...SOLO_NUBE, error_externo }, null);

    expect(problemas).toEqual([{ copia: 'nube', problema: 'fallo', motivo: 'llave' }]);
  });

  it('sin nube configurada no se mira ni se nombra, aunque haya un estado suyo', async () => {
    const respuesta = await consultar(ESCRITO, 'x');

    expect(respuesta).toMatchObject({ alDia: true, problemas: [] });
    expect(respuesta).not.toHaveProperty('ultimoNube');
  });
});
