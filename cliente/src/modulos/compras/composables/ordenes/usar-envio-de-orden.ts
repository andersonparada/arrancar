import { ref, watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { abrirArchivo, compartirArchivo } from '@/modulos/core/utilidades/archivos';
import { apiOrdenes, type EnvioDeOrden } from '../../servicios/ordenes.api';

/** Ver o compartir la orden en PDF. */
export function usarPdfDeOrden(ordenId: string) {
  const { enviar: intentar, enviando: trayendoPdf } = usarFormulario();
  const verPdf = () => intentar(async () => abrirArchivo(await apiOrdenes.pdf(ordenId)));
  const compartirPdf = () => intentar(async () => compartirArchivo(await apiOrdenes.pdf(ordenId)));
  return { trayendoPdf, verPdf, compartirPdf };
}

function usarCorreoDeOrden(ordenId: string, envio: { value: EnvioDeOrden | null }) {
  const avisos = usarAvisos();
  const { enviar, enviando: enviandoCorreo } = usarFormulario();
  const elegidos = ref<string[]>([]);

  async function enviarCorreo(): Promise<void> {
    const destinatarios = (envio.value?.destinatarios ?? [])
      .filter((d) => elegidos.value.includes(d.origenId))
      .map(({ origen, origenId }) => ({ origen, origenId }));
    if (!(await enviar(() => apiOrdenes.enviarCorreo(ordenId, destinatarios)))) return;
    elegidos.value = [];
    avisos.exito('El correo quedó en la bandeja de salida.');
  }

  return { elegidos, enviandoCorreo, enviarCorreo };
}

/** Lo que hace la ventana «Enviar al proveedor»; los datos se piden cada vez que se abre. */
export function usarEnvioDeOrden(ordenId: string, abierta: () => boolean) {
  const avisos = usarAvisos();
  const envio = ref<EnvioDeOrden | null>(null);
  const { enviar: cargar } = usarFormulario();

  watch(
    abierta,
    async (ver) => {
      if (!ver) return;
      envio.value = null;
      await cargar(async () => (envio.value = await apiOrdenes.envio(ordenId)));
    },
    { immediate: true },
  );

  async function copiar(): Promise<void> {
    try {
      await navigator.clipboard.writeText(envio.value?.texto ?? '');
      avisos.exito('Mensaje copiado.');
    } catch {
      avisos.error('No se pudo copiar: seleccione el texto y cópielo a mano.');
    }
  }

  return { envio, copiar, ...usarPdfDeOrden(ordenId), ...usarCorreoDeOrden(ordenId, envio) };
}
