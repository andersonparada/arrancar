import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiPerdidas, type Perdida } from '../../servicios/perdidas.api';
import { numeroDePerdida } from './detalles-de-perdida';
import { actaNueva, declaracionDelActa, problemaDelActa, type EdicionDeActa } from './edicion-de-acta';

/** Desde donde se abre el acta de una pérdida en otra pestaña. */
export const direccionDelActa = (perdidaId: string): string => apiPerdidas.direccionDelActa(perdidaId);

/** Por la ruta de quien anula pérdidas o, si solo las registra, la del primer documento. */
function enviarDocumento(edicion: EdicionDeActa, archivo: File): Promise<Perdida> {
  const { id } = edicion.perdida!;
  const declaracion = declaracionDelActa(edicion);
  return edicion.puedeAnular
    ? apiPerdidas.subirActa(id, archivo, declaracion)
    : apiPerdidas.adjuntarPrimeraActa(id, archivo, declaracion);
}

function avisarDeLoGuardado(guardada: Perdida): void {
  const avisos = usarAvisos();
  avisos.exito(`Documento de la pérdida ${numeroDePerdida(guardada)} guardado.`);
  for (const aviso of guardada.avisos) if (aviso.codigo === 'soporte_de_ejercicio_anterior') avisos.info(aviso.mensaje);
}

/** Adjuntar o reemplazar el acta (PDF o foto) de una pérdida; al salir bien avisa con la pérdida actualizada. */
export function usarActaDePerdida(alGuardar: (perdida: Perdida) => unknown) {
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeActa>(actaNueva());

  const abrir = (perdida: Perdida) => {
    errores.value = {};
    edicion.value = actaNueva(perdida, sesion.puede('cultivos.perdidas.anular'));
  };

  async function guardar(): Promise<void> {
    const { perdida, archivo } = edicion.value;
    const problema = problemaDelActa(archivo);
    if (problema) errores.value = { archivo: problema };
    if (problema || !perdida || !archivo) return;
    let guardada = perdida;
    const subida = async () => {
      guardada = await enviarDocumento(edicion.value, archivo);
    };
    if (!(await enviar(subida))) return;
    avisarDeLoGuardado(guardada);
    edicion.value = actaNueva();
    await alGuardar(guardada);
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, abrir, guardar, cerrar };
}
