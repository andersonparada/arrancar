import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { motivoDelCierre } from '../embargos/avisos-de-la-orden';
import type { ResolucionQueTermina } from '../embargos/usar-resoluciones';
import {
  ENLACE_A_LA_BANDEJA,
  QUEDA_POR_AUTORIZAR,
  mensajeDelCierre,
  quedaPorAutorizar,
} from '../embargos/resultado-por-autorizar';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
import { usarResolucionesDelCierre } from './usar-resoluciones-del-cierre';
import {
  TEXTOS_DE_CIERRE,
  cierreAbierto,
  cierreCerrado,
  confirmacionDelCierre,
  erroresDelCierre,
  datosDeAnulacion,
  type AccionDeCierre,
  type EdicionDeCierre,
} from './cierre-de-descuento';

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
  bancosActivo: boolean;
}

/** Envía el cierre. */
function llamarAlServidor(actual: EdicionDeCierre, id: string): Promise<DescuentoConAdvertencias> {
  if (actual.accion === 'anular') return apiDescuentos.anular(id, datosDeAnulacion(actual));
  const respaldo = actual.porErrorDeRegistro
    ? { porErrorDeRegistro: true }
    : { resolucionId: actual.resolucionId ?? undefined };
  return apiDescuentos.terminar(id, actual.motivo.trim(), respaldo);
}

/** Dice lo que de verdad pasó: solicitado no es terminado ni anulado. */
function avisarDelCierre(
  avisos: ReturnType<typeof usarAvisos>,
  accion: AccionDeCierre,
  advertencias: DescuentoConAdvertencias['advertencias'],
): void {
  const enlace = quedaPorAutorizar(advertencias) ? ENLACE_A_LA_BANDEJA : undefined;
  avisos.exito(mensajeDelCierre(accion, TEXTOS_DE_CIERRE[accion].exito, advertencias), enlace);
  // Lo de «queda por autorizar» ya lo dice el mensaje.
  mostrarAdvertencias(
    avisos,
    advertencias?.filter(({ codigo }) => codigo !== QUEDA_POR_AUTORIZAR),
  );
}

/** Al anular por error con un monto menor se confirma antes. */
async function confirmarMontoMenor(avisos: ReturnType<typeof usarAvisos>, edicion: EdicionDeCierre): Promise<boolean> {
  const mensaje = confirmacionDelCierre(edicion);
  return !mensaje || avisos.confirmar({ titulo: 'El monto es menor', mensaje });
}

/** La lista no dice si un anticipo en efectivo salió del dinero guardado: se pide la ficha al ir a anularlo. */
async function averiguarDeDondeSalio(edicion: Ref<EdicionDeCierre>, accion: AccionDeCierre, descuento: Descuento) {
  if (accion !== 'anular' || descuento.formaDePago !== 'efectivo_sin_banco') return;
  edicion.value.procedencia = 'averiguando';
  const ficha = await apiDescuentos.obtener(descuento.id).catch(() => null);
  if (edicion.value.descuento?.id !== descuento.id) return;
  edicion.value.delDineroGuardado = ficha?.salioDelDineroGuardado ?? false;
  edicion.value.procedencia = ficha ? 'sabida' : 'no_se_sabe';
}

/** Las formas de abrir la ventana: desde la tarjeta, o para terminar por lo que mandó el juzgado. */
function usarAperturas(edicion: Ref<EdicionDeCierre>, { nombreDe, bancosActivo }: Contexto, alAbrir: () => void) {
  let averiguacion = Promise.resolve();
  const abrir = (accion: AccionDeCierre, descuento: Descuento): void => {
    const persona = nombreDe(descuento.trabajadorId);
    edicion.value = cierreAbierto(accion, descuento, { persona, bancosActivo });
    averiguacion = averiguarDeDondeSalio(edicion, accion, descuento);
    alAbrir();
  };
  /** Deja elegida la resolución y el motivo escrito; si la ventana ya está en esa orden, no pierde lo escrito. */
  const terminarPor = (descuento: Descuento, resolucion: ResolucionQueTermina): void => {
    const { abierta, accion } = edicion.value;
    const yaEsta = abierta && accion === 'terminar' && edicion.value.descuento?.id === descuento.id;
    if (!yaEsta) abrir('terminar', descuento);
    edicion.value.resolucionId = resolucion.id;
    edicion.value.motivo ||= motivoDelCierre(resolucion);
  };
  /** Nada se confirma antes de saber de dónde salió el dinero. */
  const esperar = () => averiguacion.then(() => edicion.value);
  return { abrir, terminarPor, esperar };
}

/** Terminar o anular un descuento con su motivo; el servidor decide si procede (permisos, condonación, planillas). */
export function usarCierreDeDescuento(contexto: Contexto) {
  const { recargar } = contexto;
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCierre>(cierreCerrado());
  const { tratamientos } = usarConfiguracionDeDescuentos();
  const cargarResoluciones = usarResolucionesDelCierre(edicion);
  const aperturas = usarAperturas(edicion, contexto, () => {
    errores.value = {};
    void cargarResoluciones();
  });

  async function guardar(): Promise<void> {
    const { descuento, accion } = await aperturas.esperar();
    errores.value = erroresDelCierre(edicion.value);
    if (Object.keys(errores.value).length || !descuento) return;
    if (!(await confirmarMontoMenor(avisos, edicion.value))) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    if (!(await enviar(async () => (respuesta = await llamarAlServidor(edicion.value, descuento.id))))) return;
    avisarDelCierre(avisos, accion, respuesta?.advertencias);
    edicion.value.abierta = false;
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, tratamientos, ...aperturas, guardar, cargarResoluciones, cerrar };
}
