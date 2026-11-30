import { computed, onBeforeUnmount, ref, type Ref } from 'vue';
import {
  AVISO_DEL_LECTOR,
  disponibilidadDelLector,
  esLecturaRepetida,
  FORMATOS_DE_LECTURA,
  mensajeDeErrorDeCamara,
  primerCodigoLeido,
  type ConstructorDeDetector,
  type DetectorDeCodigos,
  type UltimaLectura,
} from '../utilidades/lector-de-codigos';

const MILISEGUNDOS_ENTRE_IMAGENES = 250;

const constructorDelNavegador = (): ConstructorDeDetector | undefined =>
  (globalThis as { BarcodeDetector?: ConstructorDeDetector }).BarcodeDetector;

/** Abre la cámara trasera (la que se usa para escanear) y la muestra en el video. */
async function abrirCamara(video: HTMLVideoElement): Promise<MediaStream> {
  const corriente = await navigator.mediaDevices.getUserMedia({
    video: { facingMode: { ideal: 'environment' } },
    audio: false,
  });
  video.srcObject = corriente;
  await video.play().catch((error: unknown) => {
    corriente.getTracks().forEach((pista) => pista.stop());
    throw error;
  });
  return corriente;
}

/** Lee una imagen del video y avisa si trae un código nuevo; recuerda el último para no repetirlo. */
function crearLectorDeImagenes(
  video: Ref<HTMLVideoElement | null>,
  alLeer: (codigo: string) => void,
  pausado: () => boolean,
) {
  let ultima: UltimaLectura | null = null;
  return async (detector: DetectorDeCodigos): Promise<void> => {
    if (pausado() || !video.value || video.value.readyState < 2) return;
    const codigo = primerCodigoLeido(await detector.detect(video.value).catch(() => []));
    if (!codigo || esLecturaRepetida(ultima, { codigo, instante: Date.now() })) return;
    ultima = { codigo, instante: Date.now() };
    navigator.vibrate?.(60);
    alLeer(codigo);
  };
}

type LectorDeImagenes = (detector: DetectorDeCodigos) => Promise<void>;

/** Abre la cámara y empieza a leer una imagen cada cuarto de segundo. */
async function iniciarLectura(video: HTMLVideoElement, leerImagen: LectorDeImagenes) {
  const Detector = constructorDelNavegador()!;
  const corriente = await abrirCamara(video);
  const detector = new Detector({ formats: FORMATOS_DE_LECTURA });
  const temporizador = setInterval(() => void leerImagen(detector), MILISEGUNDOS_ENTRE_IMAGENES);
  return { corriente, temporizador };
}

type LecturaActiva = Awaited<ReturnType<typeof iniciarLectura>>;

/** Deja de leer y suelta la cámara (el aviso de «cámara en uso» del teléfono se apaga). */
function detenerLectura(activa: LecturaActiva | null): null {
  if (activa) clearInterval(activa.temporizador);
  activa?.corriente.getTracks().forEach((pista) => pista.stop());
  return null;
}

/** Abre la cámara; si la pantalla se desmontó mientras llegaba el permiso, la suelta y no queda lectura activa. */
async function abrirSiSigueMontada(video: HTMLVideoElement, leerImagen: LectorDeImagenes, montada: () => boolean) {
  const nueva = await iniciarLectura(video, leerImagen);
  return montada() ? nueva : detenerLectura(nueva);
}

type EntornoDeCamara = { alLeer: (codigo: string) => void; pausado: () => boolean; montada: () => boolean };

/** Prender y apagar la cámara con su lectura periódica; el motivo de un fallo queda en `problema`. */
function usarCamara(video: Ref<HTMLVideoElement | null>, entorno: EntornoDeCamara) {
  const encendido = ref(false);
  const iniciando = ref(false);
  const problema = ref('');
  const leerImagen = crearLectorDeImagenes(video, entorno.alLeer, entorno.pausado);
  let activa: LecturaActiva | null = null;

  function apagar(): void {
    activa = detenerLectura(activa);
    encendido.value = false;
  }

  async function encender(): Promise<void> {
    if (!constructorDelNavegador() || !video.value || iniciando.value) return;
    iniciando.value = true;
    problema.value = '';
    try {
      activa = await abrirSiSigueMontada(video.value, leerImagen, entorno.montada);
      encendido.value = activa !== null;
    } catch (error) {
      apagar();
      problema.value = mensajeDeErrorDeCamara(error);
    }
    iniciando.value = false;
  }

  return { encendido, iniciando, problema, encender, apagar };
}

/**
 * Lee códigos de barras y QR con la cámara del navegador (`BarcodeDetector`, sin dependencias), para el conteo de
 * Inventarios y el de Activos fijos. `alLeer` recibe cada código nuevo; el mismo código frente a la cámara no se repite. Mientras `pausado()` sea
 * verdadero la cámara sigue abierta pero no lee (así una lectura sin anotar no se pisa).
 * Si el navegador no puede, `aviso` dice cómo seguir a mano.
 */
export function usarLectorDeCodigos(alLeer: (codigo: string) => void, pausado: () => boolean = () => false) {
  const video = ref<HTMLVideoElement | null>(null);
  let montada = true;
  const camara = usarCamara(video, { alLeer, pausado, montada: () => montada });
  const disponibilidad = disponibilidadDelLector({
    BarcodeDetector: constructorDelNavegador(),
    navigator: globalThis.navigator,
  });
  const aviso = disponibilidad === 'listo' ? '' : AVISO_DEL_LECTOR[disponibilidad];
  onBeforeUnmount(() => {
    montada = false;
    camara.apagar();
  });

  return { video, ...camara, aviso, disponible: computed(() => aviso === '') };
}
