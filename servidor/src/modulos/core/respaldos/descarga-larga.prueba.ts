import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { createServer, type Server, type ServerResponse } from 'node:http';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { setTimeout as esperar } from 'node:timers/promises';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { DescargarCopia } from './aplicacion/casos-uso/descargar-copia.js';
import { DescargasEnCarpeta } from './infraestructura/descargas-en-carpeta.js';
import { AlmacenS3 } from './infraestructura/s3/almacen-s3.js';
import { ClienteS3 } from './infraestructura/s3/cliente-s3.js';

const CONTENIDO = 'abcdefghijklmnop';
const COPIA = 'diarios/arrancar_2027-01-09_030000.tar.age';
const LISTA = `<R><Contents><Key>${COPIA}</Key><Size>${CONTENIDO.length}</Size></Contents></R>`;
const PLAZOS = { peticion: 1_000, inactividad: 1_000 };

let servidor: Server;
let carpeta: string;
/** Pausa entre letra y letra, y cuántas manda la primera vez antes de callarse. */
let pausa: number;
let seCallaEn: number | null;

async function mandar(respuesta: ServerResponse, desde: number): Promise<void> {
  const hasta = seCallaEn ?? CONTENIDO.length;
  seCallaEn = null;
  respuesta.writeHead(desde > 0 ? 206 : 200, { 'content-length': CONTENIDO.length - desde });
  for (const letra of CONTENIDO.slice(desde, hasta)) {
    respuesta.write(letra);
    await esperar(pausa);
  }
  if (hasta === CONTENIDO.length) respuesta.end();
}

beforeEach(async () => {
  carpeta = await mkdtemp(join(tmpdir(), 'descarga-'));
  pausa = 0;
  seCallaEn = null;
  servidor = createServer((peticion, respuesta) => {
    if (peticion.url?.includes('list-type')) return respuesta.end(LISTA);
    void mandar(respuesta, Number(/bytes=(\d+)-/.exec(peticion.headers.range ?? '')?.[1] ?? 0));
  });
  await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
});

afterEach(async () => {
  servidor.closeAllConnections();
  servidor.close();
  await rm(carpeta, { recursive: true, force: true });
});

function descarga(plazos = PLAZOS): DescargarCopia {
  const url = `http://127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  const credencial = { id: 'id', secreta: 'secreta', region: 'us-east-1' };
  const almacen = new AlmacenS3(new ClienteS3({ url, bucket: 'copias', estilo: 'ruta', credencial }, plazos));
  return new DescargarCopia({ almacen, carpeta: new DescargasEnCarpeta(carpeta), prefijo: '' });
}

const bajada = (ruta: string): Promise<string> => readFile(join(carpeta, ruta), 'utf8');
const NOMBRE = 'arrancar_2027-01-09_030000.tar.age';

describe('bajar una copia grande', () => {
  it('termina aunque tarde más que el límite de una petición, si no deja de llegar', async () => {
    pausa = 100;

    await descarga().ejecutar(COPIA);

    expect(await bajada(NOMBRE)).toBe(CONTENIDO);
  });

  it('si deja de llegar, corta; al repetir sigue donde iba', async () => {
    seCallaEn = 5;
    const corta = descarga({ ...PLAZOS, inactividad: 200 });

    await expect(corta.ejecutar(COPIA)).rejects.toMatchObject({ motivo: 'red' });
    expect(await bajada(`${NOMBRE}.a-medias`)).toBe(CONTENIDO.slice(0, 5));
    await corta.ejecutar(COPIA);

    expect(await bajada(NOMBRE)).toBe(CONTENIDO);
  });
});
