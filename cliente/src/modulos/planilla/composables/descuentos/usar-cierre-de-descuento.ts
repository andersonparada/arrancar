import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiDescuentos, type Descuento, type DescuentoConAdvertencias } from '../../servicios/descuentos.api';
import { mostrarAdvertencias } from './avisos-de-descuentos';
import { usarConfiguracionDeDescuentos } from './configuracion-de-descuentos';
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

function llamarAlServidor(edicion: EdicionDeCierre, id: string): Promise<DescuentoConAdvertencias> {
  if (edicion.accion === 'terminar') return apiDescuentos.terminar(id, edicion.motivo.trim());
  return apiDescuentos.anular(id, datosDeAnulacion(edicion));
}

/** Terminar o anular un descuento con su motivo; el servidor decide si procede (permisos, condonación, planillas). */
export function usarCierreDeDescuento({ nombreDe, recargar, bancosActivo }: Contexto) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeCierre>(cierreCerrado());
  const { tratamientos } = usarConfiguracionDeDescuentos();

  function abrir(accion: AccionDeCierre, descuento: Descuento): void {
    errores.value = {};
    edicion.value = cierreAbierto(accion, descuento, { persona: nombreDe(descuento.trabajadorId), bancosActivo });
  }

  async function guardar(): Promise<void> {
    const { descuento, accion } = edicion.value;
    errores.value = erroresDelCierre(edicion.value);
    if (Object.keys(errores.value).length || !descuento) return;
    const mensaje = confirmacionDelCierre(edicion.value);
    if (mensaje && !(await avisos.confirmar({ titulo: 'El monto es menor', mensaje }))) return;
    let respuesta: DescuentoConAdvertencias | undefined;
    const llamada = async () => (respuesta = await llamarAlServidor(edicion.value, descuento.id));
    if (!(await enviar(llamada))) return;
    avisos.exito(TEXTOS_DE_CIERRE[accion].exito);
    mostrarAdvertencias(avisos, respuesta?.advertencias);
    edicion.value.abierta = false;
    await recargar();
  }

  return { edicion, enviando, errores, tratamientos, abrir, guardar, cerrar: () => (edicion.value.abierta = false) };
}
