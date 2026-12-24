import { ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { ErrorApi } from '@/modulos/core/servicios/cliente-http';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import {
  ENLACE_A_LA_BANDEJA,
  QUEDA_POR_AUTORIZAR,
  RESOLUCION_REQUERIDA,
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

/** Envía el cierre; si el servidor pide la resolución, queda a la vista para elegirla. */
async function llamarAlServidor(edicion: Ref<EdicionDeCierre>, id: string): Promise<DescuentoConAdvertencias> {
  const actual = edicion.value;
  if (actual.accion === 'anular') return apiDescuentos.anular(id, datosDeAnulacion(actual));
  try {
    return await apiDescuentos.terminar(id, actual.motivo.trim(), actual.resolucionId);
  } catch (error) {
    if (error instanceof ErrorApi && error.codigo === RESOLUCION_REQUERIDA) actual.pideResolucion = true;
    throw error;
  }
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

/** Terminar o anular un descuento con su motivo; el servidor decide si procede (permisos, condonación, planillas). */
export function usarCierreDeDescuento({ nombreDe, recargar, bancosActivo }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCierre>(cierreCerrado());
  const { tratamientos } = usarConfiguracionDeDescuentos();
  const cargarResoluciones = usarResolucionesDelCierre(edicion);

  const abrir = (accion: AccionDeCierre, descuento: Descuento): void => {
    errores.value = {};
    edicion.value = cierreAbierto(accion, descuento, { persona: nombreDe(descuento.trabajadorId), bancosActivo });
    void cargarResoluciones();
  };

  async function guardar(): Promise<void> {
    const { descuento, accion } = edicion.value;
    errores.value = erroresDelCierre(edicion.value);
    if (Object.keys(errores.value).length || !descuento) return;
    if (!(await confirmarMontoMenor(avisos, edicion.value))) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    if (!(await enviar(async () => (respuesta = await llamarAlServidor(edicion, descuento.id))))) return;
    avisarDelCierre(avisos, accion, respuesta?.advertencias);
    edicion.value.abierta = false;
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, tratamientos, abrir, guardar, cargarResoluciones, cerrar };
}
