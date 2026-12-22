import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { advertenciasDeCondonacion, tratamientoDe } from './condonacion-de-descuento';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
import {
  TEXTOS_DE_CIERRE,
  cierreAbierto,
  cierreCerrado,
  erroresDelCierre,
  pideCausa,
  type AccionDeCierre,
  type EdicionDeCierre,
} from './cierre-de-descuento';

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

function llamarAlServidor(edicion: EdicionDeCierre, id: string): Promise<DescuentoConAdvertencias> {
  const motivo = edicion.motivo.trim();
  if (edicion.accion === 'terminar') return apiDescuentos.terminar(id, motivo);
  return apiDescuentos.anular(id, motivo, pideCausa(edicion) ? edicion.causa! : undefined);
}

/** Terminar o anular un descuento con su motivo; el servidor decide si procede (permisos, condonación, planillas). */
export function usarCierreDeDescuento({ nombreDe, recargar }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCierre>(cierreCerrado());
  const { tratamientos } = usarConfiguracionDeDescuentos();

  function abrir(accion: AccionDeCierre, descuento: Descuento): void {
    errores.value = {};
    edicion.value = cierreAbierto(accion, descuento, nombreDe(descuento.trabajadorId));
  }

  async function guardar(): Promise<void> {
    const { descuento, accion } = edicion.value;
    errores.value = erroresDelCierre(edicion.value);
    if (Object.keys(errores.value).length || !descuento) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    const llamada = async () => (respuesta = await llamarAlServidor(edicion.value, descuento.id));
    if (!(await enviar(llamada))) return;
    avisos.exito(TEXTOS_DE_CIERRE[accion].exito);
    const tratamiento = tratamientoDe(descuento, tratamientos);
    mostrarAdvertencias(avisos, advertenciasDeCondonacion(respuesta?.advertencias, tratamiento));
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, tratamientos, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}
