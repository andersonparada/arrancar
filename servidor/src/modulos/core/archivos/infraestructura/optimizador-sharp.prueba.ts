import sharp from 'sharp';
import { crc32, deflateSync } from 'node:zlib';
import { describe, expect, it } from 'vitest';
import { PreparadorDeDocumentos } from '../aplicacion/preparador-de-documentos.js';
import { DocumentoNoAceptado } from '../dominio/documento.js';
import { InspectorDePdfFalso } from '../pruebas/dobles-de-archivos.js';
import {
  FormatoDeImagenNoAceptado,
  FotoHeicNoAceptada,
  ImagenDemasiadoGrande,
  ImagenIlegible,
} from '../dominio/imagen.js';
import { OptimizadorSharp } from './optimizador-sharp.js';

const MEDIDAS = { original: { ladoMaximo: 1600, calidad: 80 }, miniatura: { ladoMaximo: 400, calidad: 70 } };
const optimizador = new OptimizadorSharp();
const fondo = { create: { width: 64, height: 48, channels: 3 as const, background: '#1f4d2c' } };

const optimizar = (contenido: Buffer) => optimizador.optimizar(contenido, MEDIDAS);

const svgDeLado = (lado: number) =>
  Buffer.from(
    `<svg xmlns="http://www.w3.org/2000/svg" width="${lado}" height="${lado}"><rect width="${lado}" height="${lado}"/></svg>`,
  );

function trozoDePng(tipo: string, datos: Buffer): Buffer {
  const cuerpo = Buffer.concat([Buffer.from(tipo), datos]);
  const trozo = Buffer.alloc(cuerpo.length + 8);
  trozo.writeUInt32BE(datos.length, 0);
  cuerpo.copy(trozo, 4);
  trozo.writeUInt32BE(crc32(cuerpo), cuerpo.length + 4);
  return trozo;
}

/** Un PNG de pocos bytes cuya cabecera declara las medidas pedidas: no hay píxeles que decodificar. */
function pngQueDeclara(ancho: number, alto: number): Buffer {
  const cabecera = Buffer.from([0, 0, 0, 0, 0, 0, 0, 0, 8, 2, 0, 0, 0]);
  cabecera.writeUInt32BE(ancho, 0);
  cabecera.writeUInt32BE(alto, 4);
  const firma = Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]);
  const datos = trozoDePng('IDAT', deflateSync(Buffer.alloc(16)));
  return Buffer.concat([firma, trozoDePng('IHDR', cabecera), datos, trozoDePng('IEND', Buffer.alloc(0))]);
}

describe('optimizador de fotos', () => {
  it('saca la foto y la miniatura de una sola lectura', async () => {
    const png = await sharp({ create: { ...fondo.create, width: 2000, height: 1000 } })
      .png()
      .toBuffer();

    const { original, miniatura } = await optimizar(png);

    expect([original.ancho, original.alto]).toEqual([1600, 800]);
    expect([miniatura.ancho, miniatura.alto]).toEqual([400, 200]);
    expect((await sharp(original.contenido).metadata()).format).toBe('webp');
  });

  it.each(['jpeg', 'png', 'webp'] as const)('acepta el formato %s', async (formato) => {
    const contenido = await sharp(fondo).toFormat(formato).toBuffer();

    const { original } = await optimizar(contenido);

    expect([original.ancho, original.alto]).toEqual([64, 48]);
  });

  /* Si el SVG llegara a sharp, el enorme daría otro error (demasiado grande) y el roto, ilegible. */
  it.each([
    ['pequeño', svgDeLado(10)],
    ['enorme', svgDeLado(100_000)],
    ['roto', Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"')],
    ['con declaración XML', Buffer.concat([Buffer.from('<?xml version="1.0"?>'), svgDeLado(100_000)])],
  ])('rechaza por sus primeros bytes un SVG %s', async (_caso, svg) => {
    await expect(optimizar(svg)).rejects.toThrow(FormatoDeImagenNoAceptado);
  });

  it('rechaza un RIFF que no es WebP', async () => {
    const audio = Buffer.concat([Buffer.from('RIFF'), Buffer.alloc(4), Buffer.from('WAVE'), Buffer.alloc(16)]);

    await expect(optimizar(audio)).rejects.toThrow(FormatoDeImagenNoAceptado);
  });

  it('un documento que es un SVG tampoco llega a sharp', async () => {
    const preparador = new PreparadorDeDocumentos(new InspectorDePdfFalso(), optimizador);

    await expect(preparador.preparar(svgDeLado(100_000), { cuentaId: 'cuenta', origen: 'usuario' })).rejects.toThrow(
      DocumentoNoAceptado,
    );
  });

  it('rechaza por su cabecera un PNG de dimensiones enormes y pocos bytes', async () => {
    await expect(optimizar(pngQueDeclara(100_000, 100_000))).rejects.toThrow(ImagenDemasiadoGrande);
  });

  it.each(['gif', 'tiff', 'avif'] as const)('rechaza el formato %s', async (formato) => {
    const contenido = await sharp(fondo).toFormat(formato).toBuffer();

    await expect(optimizar(contenido)).rejects.toThrow(FormatoDeImagenNoAceptado);
  });

  it('rechaza una foto HEIC con la ayuda para convertirla', async () => {
    const cabecera = Buffer.concat([Buffer.from([0, 0, 0, 24]), Buffer.from('ftypheic'), Buffer.alloc(16)]);

    await expect(optimizar(cabecera)).rejects.toThrow(FotoHeicNoAceptada);
    await expect(optimizar(cabecera)).rejects.toThrow(/Más compatible/);
  });

  it('rechaza una imagen de más de 100 megapíxeles sin decodificarla', async () => {
    const enorme = await sharp({
      create: { width: 20000, height: 20000, channels: 3, background: '#808080' },
      limitInputPixels: false,
    })
      .png({ compressionLevel: 9 })
      .toBuffer();
    const antes = process.memoryUsage().rss;

    await expect(optimizar(enorme)).rejects.toThrow(ImagenDemasiadoGrande);
    expect(process.memoryUsage().rss - antes).toBeLessThan(500 * 1024 * 1024);
  });

  it('rechaza un archivo dañado', async () => {
    const dañado = (await sharp(fondo).png().toBuffer()).subarray(0, 60);

    await expect(optimizar(dañado)).rejects.toThrow(ImagenIlegible);
  });

  it('la salida no trae el EXIF ni el GPS de la foto original', async () => {
    const conGps = await sharp(fondo)
      .jpeg()
      .withExif({ IFD0: { Copyright: 'Rancho' }, IFD3: { GPSLatitudeRef: 'N', GPSLatitude: '14/1 38/1 0/1' } })
      .toBuffer();
    expect((await sharp(conGps).metadata()).exif).toBeDefined();

    const { original, miniatura } = await optimizar(conGps);

    expect((await sharp(original.contenido).metadata()).exif).toBeUndefined();
    expect((await sharp(miniatura.contenido).metadata()).exif).toBeUndefined();
  });

  it('la salida no arrastra un zip pegado al final del PNG', async () => {
    const zip = Buffer.concat([Buffer.from('PK\x03\x04'), Buffer.from('contenido escondido '.repeat(20))]);
    const png = Buffer.concat([await sharp(fondo).png().toBuffer(), zip]);

    const { original } = await optimizar(png);

    expect(original.contenido.includes(Buffer.from('PK\x03\x04'))).toBe(false);
    expect(original.contenido.includes(Buffer.from('contenido escondido'))).toBe(false);
  });
});
