import { ref, watch, type WatchSource } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiEnlaces, type PropuestaDeEnlace } from '../servicios/enlaces.api';

const confirmacion = ({ llaveNombre, cuentaCodigo, cuentaNombre }: PropuestaDeEnlace) => ({
  titulo: 'Enlazar lo propuesto',
  mensaje: `«${llaveNombre}» usará ${cuentaCodigo} ${cuentaNombre}. Es para una empresa de una persona: si es sociedad, no la acepte y elija la cuenta con su contador. Lo ya contabilizado no cambia: se corrige con una partida manual.`,
  textoConfirmar: 'Enlazar',
});

/**
 * Los enlaces de fábrica que a la empresa le faltan; se vuelven a preguntar cuando cambian sus enlaces. `alEnlazar`
 * trae de nuevo la pantalla. Solo se piden a quien puede enlazar.
 */
export function usarPropuestasDeEnlace(enlaces: WatchSource<unknown>, alEnlazar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const propuestas = ref<PropuestaDeEnlace[]>([]);
  const enviando = ref(false);
  if (!usarSesion().puede('contabilidad.enlaces.editar')) return { propuestas, enviando, aceptar: async () => {} };

  /** Sin propuestas la pantalla sirve igual. */
  const buscar = async (): Promise<void> => {
    propuestas.value = await apiEnlaces.propuestas().catch(() => []);
  };
  watch(enlaces, () => void buscar(), { immediate: true });

  async function aceptar(propuesta: PropuestaDeEnlace): Promise<void> {
    if (!(await avisos.confirmar(confirmacion(propuesta)))) return;
    enviando.value = true;
    try {
      await apiEnlaces.guardar(propuesta.rol, { llave: propuesta.llave, cuentaId: propuesta.cuentaId });
      avisos.exito(`Enlazado con ${propuesta.cuentaCodigo} ${propuesta.cuentaNombre}.`);
      await alEnlazar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo guardar el enlace.');
    } finally {
      enviando.value = false;
    }
  }

  return { propuestas, enviando, aceptar };
}
