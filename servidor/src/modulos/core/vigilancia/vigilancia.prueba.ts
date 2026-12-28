import { execFile } from 'node:child_process';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import type { AddressInfo } from 'node:net';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { createServer, type Server } from 'node:tls';
import { promisify } from 'node:util';
import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import { ConsultarServidorParaLaEmpresa } from './aplicacion/casos-uso/consultar-servidor-para-la-empresa.js';
import {
  ConsultarServidorParaSoporte,
  type DependenciasDeVigilancia,
} from './aplicacion/casos-uso/consultar-servidor-para-soporte.js';
import { avisosDelServidor, type Mediciones } from './dominio/avisos-del-servidor.js';
import { CertificadoPorTls } from './infraestructura/certificado-por-tls.js';
import { DiscoDelSistema } from './infraestructura/disco-del-sistema.js';

const AHORA = new Date('2026-12-28T12:00:00Z');
const UMBRALES = { discoAvisoPorcentaje: 80, discoUrgentePorcentaje: 90, certificadoDias: 14, relojMinutos: 5 };
const BIEN: Mediciones = { disco: null, certificado: { vigilado: false }, horaDelAparato: null };

const avisos = (mediciones: Partial<Mediciones>) => avisosDelServidor({ ...BIEN, ...mediciones }, UMBRALES, AHORA);
const enDias = (dias: number) => new Date(AHORA.getTime() + dias * 86_400_000);
const enMinutos = (minutos: number) => new Date(AHORA.getTime() + minutos * 60_000);

describe('avisos del servidor', () => {
  it('el disco avisa desde el 80 % y es urgente desde el 90 %', () => {
    const disco = (porcentaje: number) => avisos({ disco: { porcentaje, bytesLibres: 3 * 1024 ** 3 } });

    expect(disco(79)).toEqual([]);
    expect(disco(80)).toEqual([{ tipo: 'disco', urgente: false, porcentaje: 80, gigasLibres: 3 }]);
    expect(disco(90)).toEqual([{ tipo: 'disco', urgente: true, porcentaje: 90, gigasLibres: 3 }]);
  });

  it('el certificado avisa cuando faltan 14 días o menos, y también vencido o ilegible', () => {
    const certificado = (vence: Date | null) => avisos({ certificado: { vigilado: true, vence } });

    expect(certificado(enDias(15))).toEqual([]);
    expect(certificado(enDias(14))).toEqual([{ tipo: 'certificado', vence: enDias(14), dias: 14 }]);
    expect(certificado(enDias(-0.5))).toEqual([expect.objectContaining({ dias: -1 })]);
    expect(certificado(null)).toEqual([{ tipo: 'certificado_ilegible' }]);
  });

  it('el reloj avisa si difiere más de la tolerancia, adelantado o atrasado', () => {
    expect(avisos({ horaDelAparato: enMinutos(5) })).toEqual([]);
    expect(avisos({ horaDelAparato: enMinutos(-30) })).toEqual([{ tipo: 'reloj', minutos: 30 }]);
    expect(avisos({ horaDelAparato: enMinutos(6) })).toEqual([{ tipo: 'reloj', minutos: 6 }]);
  });
});

const dependencias: DependenciasDeVigilancia = {
  vigilado: true,
  version: '2027-01-15',
  disco: { medir: async () => ({ porcentaje: 95, bytesLibres: 0 }) },
  certificado: { leer: async () => ({ vigilado: true, vence: null }) },
  ajustes: { umbrales: async () => UMBRALES },
  ahora: () => AHORA,
};

describe('quién ve qué', () => {
  const consultar = async (cambios: Partial<DependenciasDeVigilancia>, hora: Date | null = null) => {
    const paraSoporte = new ConsultarServidorParaSoporte({ ...dependencias, ...cambios });
    const empresa = await new ConsultarServidorParaLaEmpresa(paraSoporte).ejecutar(hora);
    return { soporte: await paraSoporte.ejecutar(hora), empresa };
  };
  const porVencer = { leer: async () => ({ vigilado: true as const, vence: enDias(3) }) };
  const sinDisco = { medir: async () => null };

  it('la empresa solo sabe que hay que atender el servidor: sin cifras, fechas ni versión', async () => {
    const { soporte, empresa } = await consultar({ certificado: porVencer });

    expect(soporte.avisos.map((aviso) => aviso.tipo)).toEqual(['disco', 'certificado']);
    expect(soporte.version).toBe('2027-01-15');
    expect(empresa).toEqual({ vigilado: true, version: null, avisos: [{ tipo: 'atencion' }] });
  });

  it('el desvío de la hora sí se le dice, porque habla de su propio aparato', async () => {
    const { empresa } = await consultar({}, enMinutos(30));

    expect(empresa.avisos).toEqual([{ tipo: 'atencion' }, { tipo: 'reloj', minutos: 30 }]);
  });

  it('el certificado que solo soporte puede revisar no se le menciona', async () => {
    const { soporte, empresa } = await consultar({ disco: sinDisco });

    expect(soporte.avisos).toEqual([{ tipo: 'certificado_ilegible' }]);
    expect(empresa.avisos).toEqual([]);
  });

  it('sin vigilancia no mide nada ni avisa', async () => {
    const falla = () => Promise.reject(new Error('no debe medir'));
    const consulta = new ConsultarServidorParaSoporte({ ...dependencias, vigilado: false, disco: { medir: falla } });

    expect((await consulta.ejecutar(enMinutos(500))).avisos).toEqual([]);
  });
});

describe('lectura del disco y del certificado', () => {
  let carpeta: string;
  let servidor: Server;
  let destino: string;

  beforeAll(async () => {
    carpeta = await mkdtemp(join(tmpdir(), 'vigilancia-'));
    const [llave, certificado] = [join(carpeta, 'llave.pem'), join(carpeta, 'certificado.pem')];
    const opciones = 'req -x509 -newkey rsa:2048 -nodes -days 10 -subj /CN=prueba.invalid'.split(' ');
    await promisify(execFile)('openssl', [...opciones, '-keyout', llave, '-out', certificado]);
    servidor = createServer({ key: await readFile(llave), cert: await readFile(certificado) });
    await new Promise<void>((listo) => servidor.listen(0, '127.0.0.1', listo));
    destino = `127.0.0.1:${(servidor.address() as AddressInfo).port}`;
  });

  afterAll(async () => {
    servidor.close();
    await rm(carpeta, { recursive: true, force: true });
  });

  const leer = (opciones: { destino?: string; urlPublica?: string }) =>
    new CertificadoPorTls({ destino, urlPublica: 'https://prueba.invalid', ...opciones }).leer();

  it('lee la fecha en que vence, aunque nadie confíe en quien lo firmó', async () => {
    const lectura = await leer({});

    const faltan = lectura.vigilado && lectura.vence ? (lectura.vence.getTime() - Date.now()) / 86_400_000 : 0;
    expect(Math.round(faltan)).toBe(10);
  });

  it('sin destino o sin https no se revisa; si nadie contesta, es ilegible', async () => {
    expect(await leer({ destino: undefined })).toEqual({ vigilado: false });
    expect(await leer({ urlPublica: 'http://prueba.invalid' })).toEqual({ vigilado: false });
    expect(await leer({ destino: '127.0.0.1:1' })).toEqual({ vigilado: true, vence: null });
  });

  it('mide el disco de una carpeta y no falla si no existe', async () => {
    const disco = await new DiscoDelSistema(carpeta).medir();

    expect(disco?.porcentaje).toBeGreaterThanOrEqual(0);
    expect(disco?.porcentaje).toBeLessThanOrEqual(100);
    expect(await new DiscoDelSistema(join(carpeta, 'no-esta')).medir()).toBeNull();
  });
});
