import { execFileSync } from 'node:child_process';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import type { IncomingMessage, ServerResponse } from 'node:http';
import { createServer, type Server } from 'node:https';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { inspect } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { Secreto } from '../../secretos/dominio/secreto.js';
import { destinoDeEnlace, FallaDeSalida, type PeticionSaliente } from '../aplicacion/cliente-http-saliente.js';
import { ClienteHttpsSaliente } from './cliente-http-saliente.https.js';

type Manejador = (solicitud: IncomingMessage, respuesta: ServerResponse) => void;

let carpeta: string;
let certificado: string;
let servidor: Server;
let puerto: number;
let manejar: Manejador;

beforeAll(async () => {
  carpeta = mkdtempSync(join(tmpdir(), 'tls-'));
  const [llave, publico] = [join(carpeta, 'llave.pem'), join(carpeta, 'certificado.pem')];
  execFileSync(
    'openssl',
    [
      ...['req', '-x509', '-newkey', 'rsa:2048', '-nodes', '-days', '2', '-subj', '/CN=localhost'],
      ...['-addext', 'subjectAltName=DNS:localhost', '-keyout', llave, '-out', publico],
    ],
    { stdio: 'ignore' },
  );
  certificado = readFileSync(publico, 'utf8');
  servidor = createServer({ key: readFileSync(llave), cert: certificado }, (s, r) => manejar(s, r));
  await new Promise<void>((listo) => servidor.listen(0, listo));
  puerto = (servidor.address() as AddressInfo).port;
});

afterAll(() => {
  servidor.closeAllConnections();
  servidor.close();
  rmSync(carpeta, { recursive: true, force: true });
});

const peticion = (cambios: Partial<PeticionSaliente> = {}): PeticionSaliente => ({
  destino: { host: 'localhost', puerto, ruta: '/certificar' },
  metodo: 'POST',
  cuerpo: Buffer.from('hola'),
  cabeceras: { 'X-Llave': new Secreto('llave-secreta') },
  tiempoMaximoMs: 3000,
  hostsPermitidos: ['localhost'],
  ...cambios,
});

const enviar = (cambios: Partial<PeticionSaliente> = {}) =>
  new ClienteHttpsSaliente({ autoridades: certificado }).enviar(peticion(cambios));

async function fallaDe(promesa: Promise<unknown>): Promise<FallaDeSalida> {
  const error = await promesa.then(
    () => null,
    (falla: unknown) => falla,
  );
  expect(error).toBeInstanceOf(FallaDeSalida);
  return error as FallaDeSalida;
}

describe('ClienteHttpsSaliente', () => {
  it('envía la credencial y devuelve la respuesta con su espera', async () => {
    let recibida = '';
    manejar = (solicitud, respuesta) => {
      recibida = String(solicitud.headers['x-llave']);
      respuesta.writeHead(429, { 'content-type': 'text/plain', 'retry-after': '7' }).end('despacio');
    };

    const respuesta = await enviar();

    expect(recibida).toBe('llave-secreta');
    expect(respuesta).toMatchObject({ estado: 429, tipo: 'text/plain', reintentarEnSegundos: 7 });
    expect(respuesta.cuerpo.toString()).toBe('despacio');
  });

  it('no sigue una redirección a la red interna', async () => {
    let llamadas = 0;
    manejar = (_s, respuesta) => {
      llamadas += 1;
      respuesta.writeHead(302, { location: 'https://127.0.0.1/interno' }).end();
    };

    const falla = await fallaDe(enviar());

    expect(falla).toMatchObject({ alcance: 'incierta', motivo: 'redireccion' });
    expect(llamadas).toBe(1);
  });

  it('corta un cuerpo sin fin al pasar de 5 MB', async () => {
    manejar = (_s, respuesta) => {
      const parte = Buffer.alloc(1024 * 1024, 'x');
      const seguir = () => {
        while (!respuesta.destroyed && respuesta.write(parte));
        if (!respuesta.destroyed) respuesta.once('drain', seguir);
      };
      respuesta.writeHead(200);
      seguir();
    };

    await expect(fallaDe(enviar())).resolves.toMatchObject({ motivo: 'respuesta_demasiado_grande' });
  });

  it('deja como incierto el tiempo vencido y la respuesta cortada', async () => {
    manejar = () => undefined;
    const vencida = await fallaDe(enviar({ tiempoMaximoMs: 200 }));
    manejar = (_s, respuesta) => {
      respuesta.writeHead(200, { 'content-length': '100' });
      respuesta.write('a medias', () => respuesta.destroy());
    };
    const cortada = await fallaDe(enviar());

    expect(vencida).toMatchObject({ alcance: 'incierta', motivo: 'tiempo_vencido' });
    expect(cortada.alcance).toBe('incierta');
  });

  it('sabe que no llegó si se rechaza la conexión o el certificado no sirve', async () => {
    const cerrado = await fallaDe(enviar({ destino: { host: 'localhost', puerto: 1, ruta: '/' } }));
    const sinConfianza = await fallaDe(new ClienteHttpsSaliente().enviar(peticion()));

    expect(cerrado).toMatchObject({ alcance: 'no_llego', motivo: 'ECONNREFUSED' });
    expect(sinConfianza.alcance).toBe('no_llego');
  });

  it('no sale a un host que no es de quien llama', async () => {
    const falla = await fallaDe(enviar({ hostsPermitidos: ['certificador.example'] }));

    expect(falla).toMatchObject({ alcance: 'no_llego', motivo: 'host_no_permitido' });
  });

  it('el error no repite la credencial', async () => {
    manejar = (solicitud) => solicitud.socket.destroy();

    const falla = await fallaDe(enviar());

    expect(inspect(falla, { depth: 5 })).not.toContain('llave-secreta');
    expect(inspect(peticion(), { depth: 5 })).not.toContain('llave-secreta');
  });
});

describe('destinoDeEnlace', () => {
  const hosts = ['certificador.example'];

  it('acepta solo HTTPS de un host permitido y sin credenciales', () => {
    expect(destinoDeEnlace('https://certificador.example/pdf?x=1', hosts)).toEqual({
      host: 'certificador.example',
      puerto: 443,
      ruta: '/pdf?x=1',
    });
    for (const enlace of [
      'http://certificador.example/pdf',
      'https://169.254.169.254/latest',
      'https://usuario:clave@certificador.example/pdf',
      'no es un enlace',
    ]) {
      expect(destinoDeEnlace(enlace, hosts)).toBeNull();
    }
  });
});
