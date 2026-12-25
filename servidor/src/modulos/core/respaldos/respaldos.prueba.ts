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
  return new ConsultarRespaldoParaSoporte({ lector: new EstadoDelRespaldoEnArchivo(ruta), ahora: () => AHORA });
};

describe('problemas del respaldo', () => {
  it('con las dos copias recientes no hay nada que avisar, ni al cumplir justo las 26 horas', () => {
    const alLimite = { ...buena, ultima: hace(26) };

    expect(problemasDelRespaldo(BIEN, AHORA)).toEqual([]);
    expect(problemasDelRespaldo({ local: alLimite, externa: alLimite }, AHORA)).toEqual([]);
  });

  it.each([
    ['atrasado', { ...buena, ultima: hace(27) }, null],
    ['nunca', { ...buena, ultima: null }, null],
    ['fallo', { ...buena, fallo: { en: hace(1), motivo: 'destino' } }, 'destino'],
    ['sin_configurar', { ...buena, configurada: false }, null],
  ])('avisa «%s» de la copia que lo tiene', (problema, externa, motivo) => {
    expect(problemasDelRespaldo({ local: buena, externa }, AHORA)).toEqual([{ copia: 'externa', problema, motivo }]);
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
    expect(await new ConsultarRespaldoParaLaEmpresa(soporte).ejecutar()).toEqual({ vigilado: true, alDia: false });
  });

  it.each(['', 'no es json', '{"ultimo_local":"ayer"}'])('lo ilegible («%s») no está al día', async (contenido) => {
    const consulta = await consultaDe(contenido);

    expect(await consulta.ejecutar()).toMatchObject({ vigilado: true, alDia: false, legible: false });
  });

  it('sin archivo todavía no se ha respaldado nunca', async () => {
    const lector = new EstadoDelRespaldoEnArchivo(join(carpeta, 'no-esta.json'));
    const consulta = new ConsultarRespaldoParaSoporte({ lector, ahora: () => AHORA });

    const { problemas } = await consulta.ejecutar();

    expect(problemas.map((p) => p.problema)).toEqual(['nunca', 'nunca']);
  });

  it('sin ruta configurada no se vigila nada', async () => {
    const lector = new EstadoDelRespaldoEnArchivo(undefined);
    const consulta = new ConsultarRespaldoParaSoporte({ lector, ahora: () => AHORA });

    expect(await consulta.ejecutar()).toMatchObject({ vigilado: false, alDia: true });
  });
});
