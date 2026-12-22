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
  errorDelMotivo,
  type AccionDeCierre,
  type EdicionDeCierre,
} from './cierre-de-descuento';

interface Contexto {
  nombreDe: (trabajadorId: string) => string;
  recargar: () => Promise<void>;
}

const llamarAlServidor = (datos: {
  accion: AccionDeCierre;
  descuento: Descuento;
  motivo: string;
}): Promise<DescuentoConAdvertencias> =>
  datos.accion === 'terminar'
    ? apiDescuentos.terminar(datos.descuento.id, datos.motivo)
    : apiDescuentos.anular(datos.descuento.id, datos.motivo);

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
    const { descuento, accion, motivo } = edicion.value;
    const problema = errorDelMotivo(motivo);
    errores.value = problema ? { motivo: problema } : {};
    if (problema || !descuento) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    const llamada = async () => (respuesta = await llamarAlServidor({ accion, descuento, motivo: motivo.trim() }));
    if (!(await enviar(llamada))) return;
    avisos.exito(TEXTOS_DE_CIERRE[accion].exito);
    const tratamiento = tratamientoDe(descuento, tratamientos);
    mostrarAdvertencias(avisos, advertenciasDeCondonacion(respuesta?.advertencias, tratamiento));
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, tratamientos, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}
