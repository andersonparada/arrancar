/** Lo que el navegador entrega al leer una imagen: el texto de cada código encontrado. */
export interface CodigoDetectado {
  rawValue: string;
}

/** El lector de códigos del navegador (`BarcodeDetector`), solo lo que se usa. */
export interface DetectorDeCodigos {
  detect(origen: HTMLVideoElement): Promise<CodigoDetectado[]>;
}

export type ConstructorDeDetector = new (opciones?: { formats?: string[] }) => DetectorDeCodigos;

/** Códigos de barras de productos y QR: lo que llevan los artículos y las etiquetas de los activos. */
export const FORMATOS_DE_LECTURA = [
  'qr_code',
  'ean_13',
  'ean_8',
  'upc_a',
  'upc_e',
  'code_128',
  'code_39',
  'itf',
  'codabar',
];

/** Cuánto tiempo (ms) se ignora la misma lectura repetida: la cámara ve el mismo código muchas veces por segundo. */
export const ESPERA_ENTRE_LECTURAS_IGUALES = 2500;

export type DisponibilidadDelLector = 'listo' | 'sin_camara' | 'sin_detector';

export interface EntornoDelLector {
  BarcodeDetector?: ConstructorDeDetector;
  navigator?: { mediaDevices?: { getUserMedia?: unknown } };
}

/** ¿Este navegador puede leer códigos con la cámara? Si no, la pantalla ofrece escribir el código. */
export function disponibilidadDelLector(entorno: EntornoDelLector): DisponibilidadDelLector {
  if (!entorno.navigator?.mediaDevices?.getUserMedia) return 'sin_camara';
  return entorno.BarcodeDetector ? 'listo' : 'sin_detector';
}

/** Lo que se avisa cuando el lector no está disponible, con la salida a mano. */
export const AVISO_DEL_LECTOR: Record<Exclude<DisponibilidadDelLector, 'listo'>, string> = {
  sin_camara:
    'Este navegador no deja usar la cámara (hace falta abrir la aplicación con https). Escriba el código o use un lector de mano.',
  sin_detector: 'Este navegador todavía no lee códigos con la cámara. Escriba el código o use un lector de mano.',
};

/** El código tal como se escribió o se leyó: sin espacios ni saltos de línea de los lectores de mano. */
export const normalizarCodigo = (texto: string): string =>
  Array.from(texto)
    .filter((letra) => letra.charCodeAt(0) > 31 && letra.charCodeAt(0) !== 127)
    .join('')
    .trim();

export interface UltimaLectura {
  codigo: string;
  instante: number;
}

/** ¿Es la misma lectura de hace un momento? Así un código que sigue frente a la cámara no se toma muchas veces. */
export function esLecturaRepetida(
  ultima: UltimaLectura | null,
  actual: UltimaLectura,
  espera: number = ESPERA_ENTRE_LECTURAS_IGUALES,
): boolean {
  return ultima !== null && ultima.codigo === actual.codigo && actual.instante - ultima.instante < espera;
}

/** El primer código con texto de lo que la cámara encontró, ya limpio; `null` si no hay ninguno. */
export function primerCodigoLeido(detectados: CodigoDetectado[]): string | null {
  for (const detectado of detectados) {
    const codigo = normalizarCodigo(detectado.rawValue ?? '');
    if (codigo) return codigo;
  }
  return null;
}

/** Qué hacer cuando la cámara no abre, según el motivo que da el navegador. */
export function mensajeDeErrorDeCamara(error: unknown): string {
  const nombre = error instanceof Error ? error.name : '';
  if (nombre === 'NotAllowedError' || nombre === 'SecurityError') {
    return 'No hay permiso para usar la cámara. Permítala en los ajustes del navegador para este sitio y vuelva a intentar.';
  }
  if (nombre === 'NotFoundError' || nombre === 'OverconstrainedError') {
    return 'No se encontró una cámara en este dispositivo. Escriba el código o use un lector de mano.';
  }
  if (nombre === 'NotReadableError') {
    return 'La cámara la está usando otra aplicación. Ciérrela y vuelva a intentar.';
  }
  return 'No se pudo abrir la cámara. Vuelva a intentar o escriba el código.';
}
