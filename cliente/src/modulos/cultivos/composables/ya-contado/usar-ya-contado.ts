import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { LineaPorAsignar } from '../../servicios/asignaciones.api';
import { apiComprasYaContadas as api } from '../../servicios/compras-ya-contadas.api';
import {
  AVISO_PASA_DE_LO_GASTADO,
  datosDeYaContado,
  edicionDeYaContado,
  faltaParaMarcar,
  pasaDeLoGastado,
  textoDeGuardado,
  YA_CONTADO_CERRADO,
  type EdicionDeYaContado,
} from './edicion-de-ya-contado';

/** Al pasar de lo gastado se pregunta antes; si la empresa lo bloquea, contesta el servidor. */
async function confirmaElExceso(edicion: EdicionDeYaContado): Promise<boolean | null> {
  if (!pasaDeLoGastado(edicion) || edicion.opciones!.alPasarDelSaldo === 'bloquear') return false;
  const acepta = await usarAvisos().confirmar({
    titulo: 'Pasa de lo ya gastado',
    mensaje: AVISO_PASA_DE_LO_GASTADO,
    textoConfirmar: 'Sí, marcarlo',
  });
  return acepta ? true : null;
}

async function marcar(edicion: EdicionDeYaContado, confirmado: boolean): Promise<void> {
  const marca = await api.marcar(datosDeYaContado(edicion, confirmado));
  usarAvisos().exito(textoDeGuardado(marca, usarSesion().moduloActivo('contabilidad')));
}

/** La ventana «Este gasto ya está contado»; al salir bien recarga la bandeja. */
export function usarYaContado(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeYaContado>({ ...YA_CONTADO_CERRADO });

  async function abrir(linea: LineaPorAsignar): Promise<void> {
    errores.value = {};
    await api
      .opciones(linea.lineaId)
      .then((opciones) => {
        const conContabilidad = usarSesion().moduloActivo('contabilidad');
        edicion.value = edicionDeYaContado(linea, opciones, conContabilidad);
      })
      .catch((error: Error) => avisos.error(error.message));
  }

  async function guardar(): Promise<void> {
    if (faltaParaMarcar(edicion.value)) return;
    const confirmado = await confirmaElExceso(edicion.value);
    if (confirmado === null) return;
    if (!(await enviar(() => marcar(edicion.value, confirmado)))) return;
    edicion.value = { ...YA_CONTADO_CERRADO };
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, abrir, guardar, cerrar };
}
