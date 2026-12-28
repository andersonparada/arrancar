import { describe, expect, it } from 'vitest';
import { ajustesDeLaNube } from './infraestructura/ajustes-de-la-nube.js';
import { AlmacenS3 } from './infraestructura/s3/almacen-s3.js';
import { falloDeRespuesta, type ClienteS3 } from './infraestructura/s3/cliente-s3.js';
import { codificar, firmar } from './infraestructura/s3/firma-s3.js';

/** Las llaves y el resultado son los del ejemplo público de la documentación de AWS («GET Object»). */
const EJEMPLO = {
  id: 'AKIAIOSFODNN7EXAMPLE',
  secreta: 'wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY',
  region: 'us-east-1',
};
const ENTORNO = {
  RESPALDO_NUBE_URL: 'https://s3.ejemplo.test',
  RESPALDO_NUBE_BUCKET: 'copias-finca',
  RESPALDO_NUBE_CLAVE_ID: 'id-de-prueba',
  RESPALDO_NUBE_CLAVE_SECRETA: 'secreta-de-prueba',
};

describe('firma de las peticiones S3', () => {
  it('coincide con el ejemplo publicado por AWS', () => {
    const cabeceras = firmar(
      {
        metodo: 'GET',
        url: new URL('https://examplebucket.s3.amazonaws.com/test.txt'),
        cabeceras: { range: 'bytes=0-9' },
        cuerpo: Buffer.alloc(0),
        fecha: new Date('2013-05-24T00:00:00Z'),
      },
      EJEMPLO,
    );

    expect(cabeceras.authorization).toContain('SignedHeaders=host;range;x-amz-content-sha256;x-amz-date');
    expect(cabeceras.authorization).toContain(
      'Signature=f0e8bdb87c964420e857bd35b5d6ed310bd44f0170aba48dd91039c6036bdb41',
    );
    expect(codificar("a b+c/d'(e)")).toBe('a%20b%2Bc%2Fd%27%28e%29');
  });

  it.each([
    [403, '<Error><Code>AccessDenied</Code></Error>', 'credencial'],
    [403, '<Error><Code>RequestTimeTooSkewed</Code></Error>', 'reloj'],
    [404, '<Error><Code>NoSuchUpload</Code></Error>', 'vencida'],
    [404, '<Error><Code>NoSuchBucket</Code></Error>', 'configuracion'],
    [400, '<Error><Code>BadDigest</Code></Error>', 'comprobacion'],
    [503, '', 'red'],
    [409, '', 'rechazo'],
  ])('la respuesta %s %s es «%s»', (estado, cuerpo, motivo) => {
    expect(falloDeRespuesta(estado, cuerpo).motivo).toBe(motivo);
  });
});

const quienResponde = (xml: string) => new AlmacenS3({ pedir: async () => new Response(xml) } as unknown as ClienteS3);

describe('respuestas XML del almacenamiento', () => {
  it.each(['"', '&quot;', '&#34;', '&#x22;'])('quita las comillas escritas como %s de la etiqueta final', async (c) => {
    const almacen = quienResponde(`<R><ETag>${c}abc-2${c}</ETag></R>`);

    expect(await almacen.completar({ clave: 'a', id: '1' }, ['x', 'y'])).toBe('abc-2');
  });

  it('un 200 con un error dentro no da la subida por hecha', async () => {
    const almacen = quienResponde('<Error><Code>InternalError</Code></Error>');

    await expect(almacen.completar({ clave: 'a', id: '1' }, ['x'])).rejects.toThrow('InternalError');
  });
});

describe('ajustes de la copia en la nube', () => {
  it('con lo mínimo, lo demás toma su valor, también si llega vacío', () => {
    const ajustes = ajustesDeLaNube({ ...ENTORNO, RESPALDO_NUBE_HORAS: '', RESPALDO_NUBE_REGION: '' });

    expect(ajustes).toMatchObject({ prefijo: '', horasPermitidas: 26 });
    expect(ajustes.destino).toMatchObject({ estilo: 'ruta', credencial: { region: 'us-east-1' } });
  });

  it.each([
    [{ RESPALDO_NUBE_URL: 'http://s3.ejemplo.test' }, 'RESPALDO_NUBE_URL'],
    [{ RESPALDO_NUBE_CLAVE_SECRETA: '' }, 'RESPALDO_NUBE_CLAVE_SECRETA'],
    [{ RESPALDO_NUBE_HORAS: '2' }, 'RESPALDO_NUBE_HORAS'],
    [{ RESPALDO_NUBE_PREFIJO: '../otra' }, 'RESPALDO_NUBE_PREFIJO'],
  ])('rechaza %o y nombra la variable, no su valor', (cambios, variable) => {
    expect(() => ajustesDeLaNube({ ...ENTORNO, ...cambios })).toThrow(`Revise en .env: ${variable}.`);
  });

  it('al recuperar, nombra la credencial que lee y no la de .env', () => {
    const entorno = { ...ENTORNO, RESPALDO_NUBE_CLAVE_ID: '', RESPALDO_NUBE_CLAVE_SECRETA: '' };

    expect(() => ajustesDeLaNube(entorno, 'lee')).toThrow(
      /^Escriba en la terminal, no en \.env: RESPALDO_NUBE_LECTURA_CLAVE_ID, RESPALDO_NUBE_LECTURA_CLAVE_SECRETA\.$/,
    );
    expect(() => ajustesDeLaNube({ ...entorno, RESPALDO_NUBE_BUCKET: '' }, 'lee')).toThrow(
      'Revise en .env: RESPALDO_NUBE_BUCKET. Escriba en la terminal',
    );
  });

  it('sin cifrado en el camino solo si se pide', () => {
    const entorno = { ...ENTORNO, RESPALDO_NUBE_URL: 'http://minio:9000', RESPALDO_NUBE_PERMITIR_HTTP: 'si' };

    expect(ajustesDeLaNube(entorno).destino.url).toBe('http://minio:9000');
  });
});
