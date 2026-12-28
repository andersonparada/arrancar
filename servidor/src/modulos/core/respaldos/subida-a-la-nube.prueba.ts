import { mkdir, mkdtemp, readFile, rm, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DescargarCopia } from './aplicacion/casos-uso/descargar-copia.js';
import { SubirCopia } from './aplicacion/casos-uso/subir-copia.js';
import { SubirCopiasPendientes } from './aplicacion/casos-uso/subir-copias-pendientes.js';
import { claveEnDestino, esCopiaCifrada, ordenDeSubida } from './dominio/copia-cifrada.js';
import { FalloDeSubida } from './dominio/fallo-de-subida.js';
import { tamanoDeParte } from './dominio/partes.js';
import { DescargasEnCarpeta } from './infraestructura/descargas-en-carpeta.js';
import { OrigenEnCarpeta } from './infraestructura/origen-en-carpeta.js';
import { RegistroEnCarpeta } from './infraestructura/registro-en-carpeta.js';
import { AlmacenEnMemoria } from './pruebas/almacen-en-memoria.js';

const AHORA = new Date('2027-01-10T12:00:00Z');
const AYER = new Date('2027-01-09T03:00:00Z');
const DIARIA = 'arrancar_2027-01-09_030000.tar.age';
let carpeta: string;
let origen: OrigenEnCarpeta;
let registro: RegistroEnCarpeta;
let almacen: AlmacenEnMemoria;

const externo = (ruta = '') => join(carpeta, 'externo', ruta);

async function dejar(ruta: string, contenido: string, fecha = AYER): Promise<void> {
  await writeFile(externo(ruta), contenido);
  await utimes(externo(ruta), fecha, fecha);
}

function subida(): SubirCopiasPendientes {
  const subirCopia = new SubirCopia({ origen, almacen, registro, prefijo: 'finca', parteMinima: 4 });
  const fijas = { horasPermitidas: 26, ahora: () => AHORA, avisar: () => undefined };
  return new SubirCopiasPendientes({ origen, registro, subirCopia, ...fijas });
}

beforeEach(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'nube-'));
  await mkdir(externo('mensuales'), { recursive: true });
  await writeFile(externo('.destino-arrancar'), '');
  origen = new OrigenEnCarpeta(externo());
  registro = new RegistroEnCarpeta(join(carpeta, 'nube'));
  await registro.prepararPara('destino');
  almacen = new AlmacenEnMemoria();
});

afterEach(() => rm(carpeta, { recursive: true, force: true }));

describe('qué se sube y con qué nombre', () => {
  it('solo las copias terminadas, con las diarias antes que las mensuales y la más nueva primero', () => {
    const copia = (ruta: string) => ({ ruta, bytes: 1, fecha: AYER });
    const rutas = ['mensuales/arrancar_2027-02.tar.age', 'arrancar_2027-01-01.tar.age', 'arrancar_2027-01-02.tar.age'];

    expect(ordenDeSubida(rutas.map(copia)).map((c) => c.ruta)).toEqual([rutas[2], rutas[1], rutas[0]]);
    expect(esCopiaCifrada(`${DIARIA}.firma`)).toBe(false);
    expect(esCopiaCifrada(`${DIARIA}.parcial.AbC123`)).toBe(false);
    expect(esCopiaCifrada('arrancar_2027-01-09_030000.tar')).toBe(false);
    expect(claveEnDestino('', DIARIA)).toBe(`diarios/${DIARIA}`);
    expect(claveEnDestino('finca', `mensuales/${DIARIA}`)).toBe(`finca/mensuales/${DIARIA}`);
  });

  it('las partes crecen para no pasar de 10,000', () => {
    expect(tamanoDeParte(100, 16)).toBe(16);
    expect(tamanoDeParte(1_000_000, 16)).toBe(100);
  });
});

describe('subir las copias pendientes', () => {
  it('sube la firma antes que la copia, por partes, y no repite lo ya subido', async () => {
    await dejar(DIARIA, 'contenido cifrado');
    await dejar(`${DIARIA}.firma`, 'abc');

    expect(await subida().ejecutar()).toBe(true);
    expect(await subida().ejecutar()).toBe(true);

    expect([...almacen.objetos.keys()]).toEqual([`finca/diarios/${DIARIA}.firma`, `finca/diarios/${DIARIA}`]);
    expect(almacen.contenidoDe(`finca/diarios/${DIARIA}`)).toBe('contenido cifrado');
    expect(almacen.partesRecibidas).toBe(5);
    expect(await registro.leerEstado()).toEqual({ horasPermitidas: 26, ultimaCopiaSubida: AYER, error: null });
  });

  it('si se corta, sigue donde iba', async () => {
    await dejar(DIARIA, 'contenido cifrado');
    almacen.cortarDespuesDe = 2;

    expect(await subida().ejecutar()).toBe(false);
    expect((await registro.leerEstado())?.error).toEqual({ en: AHORA, motivo: 'red' });
    almacen.cortarDespuesDe = null;
    expect(await subida().ejecutar()).toBe(true);

    expect(almacen.partesRecibidas).toBe(5);
    expect(almacen.subidasEmpezadas).toBe(1);
    expect(almacen.contenidoDe(`finca/diarios/${DIARIA}`)).toBe('contenido cifrado');
  });

  it('si la copia se cifró de nuevo, empieza otra vez y no mezcla', async () => {
    await dejar(DIARIA, 'contenido cifrado');
    almacen.cortarDespuesDe = 2;
    await subida().ejecutar();
    almacen.cortarDespuesDe = null;
    await dejar(DIARIA, 'CONTENIDO CIFRADO');

    await subida().ejecutar();

    expect(almacen.subidasEmpezadas).toBe(2);
    expect(almacen.contenidoDe(`finca/diarios/${DIARIA}`)).toBe('CONTENIDO CIFRADO');
  });

  it('lo que el destino recibe dañado no se da por subido y queda avisado', async () => {
    await dejar(DIARIA, 'abc');
    almacen.danar = true;

    expect(await subida().ejecutar()).toBe(false);

    expect(await registro.estaSubida(DIARIA)).toBe(false);
    expect((await registro.leerEstado())?.error?.motivo).toBe('comprobacion');
    expect((await registro.leerEstado())?.ultimaCopiaSubida).toBeNull();
  });

  it('una copia rechazada no detiene a las demás; sin red, no se insiste', async () => {
    const otra = 'arrancar_2027-01-08_030000.tar.age';
    await dejar(DIARIA, 'abc');
    await dejar(otra, 'def');
    almacen.fallos.set(`finca/diarios/${DIARIA}`, new FalloDeSubida('rechazo', 'no'));

    expect(await subida().ejecutar()).toBe(false);
    expect(await registro.estaSubida(otra)).toBe(true);

    await rm(join(carpeta, 'nube', 'recibos', otra));
    almacen.fallos.set(`finca/diarios/${DIARIA}`, new FalloDeSubida('red', 'sin señal'));
    almacen.objetos.clear();
    await subida().ejecutar();
    expect(almacen.objetos.size).toBe(0);
  });

  it('sin la carpeta de lo cifrado no dice «nada pendiente»', async () => {
    await rm(externo('.destino-arrancar'));

    expect(await subida().ejecutar()).toBe(false);
    expect((await registro.leerEstado())?.error?.motivo).toBe('origen');
  });

  it('con otro destino, todo vuelve a estar pendiente', async () => {
    await dejar(DIARIA, 'abc');
    await subida().ejecutar();

    await registro.prepararPara('destino');
    expect(await registro.estaSubida(DIARIA)).toBe(true);
    await registro.prepararPara('otro destino');
    expect(await registro.estaSubida(DIARIA)).toBe(false);
    expect(await registro.leerEstado()).toBeNull();
  });
});

describe('recuperar desde el destino', () => {
  const descarga = () =>
    new DescargarCopia({ almacen, carpeta: new DescargasEnCarpeta(join(carpeta, 'recuperado')), prefijo: 'finca' });

  beforeEach(async () => {
    await almacen.subir(`finca/diarios/${DIARIA}`, Buffer.from('contenido cifrado'));
    await almacen.subir(`finca/diarios/${DIARIA}.firma`, Buffer.from('abc'));
  });

  it('lista sin el prefijo y baja la copia con su firma, siguiendo lo que quedó a medias', async () => {
    await mkdir(join(carpeta, 'recuperado'));
    await writeFile(join(carpeta, 'recuperado', `${DIARIA}.a-medias`), 'contenido ');

    const rutas = await descarga().ejecutar(`diarios/${DIARIA}`);

    expect((await descarga().listar()).map((o) => o.clave)).toContain(`diarios/${DIARIA}`);
    expect(rutas).toHaveLength(2);
    expect(await readFile(join(carpeta, 'recuperado', DIARIA), 'utf8')).toBe('contenido cifrado');
    expect(almacen.leidoDesde).toEqual([10, 0]);
  });

  it('dice si la copia pedida no existe', async () => {
    await expect(descarga().ejecutar('diarios/otra.tar.age')).rejects.toThrow('No existe');
  });
});
