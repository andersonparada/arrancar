import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAplicaciones } from '../../servicios/aplicaciones.api';
import { aplicadaDeLaAplicacion, type AplicadaCapturada } from './aplicaciones-de-la-manga';

/** Lo ya aplicado en la manga: lo más reciente arriba, con «Deshacer» para lo anotado por error. */
export function usarAplicacionesDeLaManga() {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const aplicadas = ref<AplicadaCapturada[]>([]);

  const agregar = (nuevas: AplicadaCapturada[]): void => {
    aplicadas.value = [...nuevas.reverse(), ...aplicadas.value];
  };

  /** Recupera lo que ya se aplicó en la jornada (al volver a abrir la pantalla a medio camino). */
  async function recuperar(jornadaId: string): Promise<void> {
    try {
      const guardadas = await apiAplicaciones.listarDeLaJornada(jornadaId);
      aplicadas.value = guardadas
        .filter((aplicacion) => aplicacion.estado === 'vigente')
        .map((aplicacion) => aplicadaDeLaAplicacion(aplicacion));
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo recuperar lo aplicado en esta manga.');
    }
  }

  async function deshacer(aplicada: AplicadaCapturada): Promise<void> {
    if (!(await enviar(() => apiAplicaciones.eliminar(aplicada.aplicacionId)))) return;
    aplicadas.value = aplicadas.value.filter((candidata) => candidata.aplicacionId !== aplicada.aplicacionId);
    avisos.exito(`Se deshizo la aplicación a ${aplicada.rotulo}.`);
  }

  return { aplicadas, agregar, recuperar, deshacer };
}
