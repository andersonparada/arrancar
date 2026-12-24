import { CargaDemasiadoGrande, DatoInvalido, DemasiadasSolicitudes } from '../../compartido/dominio/errores.js';
import { LIMITE_DE_PIXELES } from '../../compartido/dominio/limites-de-imagen.js';

/** Formatos reales (no el que dice el cliente) que se saben optimizar. */
const FORMATOS_DE_FOTO_ACEPTADOS = ['jpeg', 'png', 'webp'];

/** Marcas de la cabecera `ftyp` de los archivos HEIC/HEIF de las cámaras de iPhone. */
const MARCAS_HEIC = ['heic', 'heix', 'hevc', 'hevx', 'heim', 'heis'];

/** Cada imagen se guarda en dos tamaños: el normal para verla y la miniatura para listados. */
export type VarianteDeImagen = 'original' | 'miniatura';

/** Primeros bytes de los únicos formatos que llegan al decodificador; WebP es un RIFF que dice `WEBP` en el byte 8. */
const FIRMAS_DE_FOTO = [
  [{ desde: 0, bytes: Buffer.from([0xff, 0xd8, 0xff]) }],
  [{ desde: 0, bytes: Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]) }],
  [
    { desde: 0, bytes: Buffer.from('RIFF') },
    { desde: 8, bytes: Buffer.from('WEBP') },
  ],
];

export class FormatoDeImagenNoAceptado extends DatoInvalido {
  readonly codigo = 'formato_de_imagen_no_aceptado';

  constructor() {
    super('Solo se permiten fotos JPG, PNG o WebP.');
  }
}

export class FotoHeicNoAceptada extends DatoInvalido {
  readonly codigo = 'foto_heic_no_aceptada';

  constructor() {
    super('Convierta la foto a JPEG: en el iPhone, Ajustes > Cámara > Formatos > Más compatible, y vuelva a tomarla.');
  }
}

export class ImagenDemasiadoGrande extends CargaDemasiadoGrande {
  readonly codigo = 'imagen_demasiado_grande';

  constructor() {
    super('La imagen tiene demasiados píxeles (máximo 100 megapíxeles). Redúzcala e inténtelo de nuevo.');
  }
}

export class ImagenIlegible extends DatoInvalido {
  readonly codigo = 'imagen_ilegible';

  constructor() {
    super('La imagen está dañada o no se puede leer.');
  }
}

export class DemasiadasSubidas extends DemasiadasSolicitudes {
  readonly codigo = 'demasiadas_subidas';

  constructor() {
    super('Subió demasiados archivos en poco tiempo. Espere un minuto e inténtelo de nuevo.');
  }
}

/** Una foto de iPhone en HEIC se reconoce por la marca de su cabecera, sin decodificarla. */
function esHeicPorCabecera(contenido: Buffer): boolean {
  if (contenido.length < 12 || contenido.toString('latin1', 4, 8) !== 'ftyp') return false;
  return MARCAS_HEIC.includes(contenido.toString('latin1', 8, 12));
}

/**
 * Se revisa antes de entregar el archivo al decodificador: un SVG (aunque diga ser PNG) puede
 * agotar la memoria con solo abrirlo.
 * @throws FotoHeicNoAceptada si es HEIC.
 * @throws FormatoDeImagenNoAceptado si no empieza como JPEG, PNG ni WebP.
 */
export function exigirFirmaDeFoto(contenido: Buffer): void {
  if (esHeicPorCabecera(contenido)) throw new FotoHeicNoAceptada();
  const coincide = ({ desde, bytes }: { desde: number; bytes: Buffer }) =>
    contenido.subarray(desde, desde + bytes.length).equals(bytes);
  if (!FIRMAS_DE_FOTO.some((partes) => partes.every(coincide))) throw new FormatoDeImagenNoAceptado();
}

/**
 * Revisa el formato real que detectó el decodificador. AVIF también se llama `heif`
 * pero comprime con `av1`; solo `hevc` es HEIC.
 * @throws FotoHeicNoAceptada si es HEIC.
 * @throws FormatoDeImagenNoAceptado si no es JPEG, PNG ni WebP.
 */
export function exigirFormatoDeFoto(formato: string | undefined, compresion?: string): void {
  if (formato === 'heif' && compresion === 'hevc') throw new FotoHeicNoAceptada();
  if (!formato || !FORMATOS_DE_FOTO_ACEPTADOS.includes(formato)) throw new FormatoDeImagenNoAceptado();
}

/** @throws ImagenDemasiadoGrande si ancho por alto pasa de 100 megapíxeles. */
export function exigirTamanoDeFoto(ancho: number, alto: number): void {
  if (ancho * alto > LIMITE_DE_PIXELES) throw new ImagenDemasiadoGrande();
}
