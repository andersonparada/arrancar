import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiLabores } from '../../servicios/labores.api';
import { resultadoDeTraer } from './traer-de-cultivos';

const PREGUNTA = {
  titulo: 'Traer las labores de Cultivos',
  mensaje:
    'Se crean las labores de Cultivos que aquí falten, por día o por destajo, y quedan enlazadas para anotarlas en sus siembras. Entran sin precio: después se los pone. Nada se duplica.',
  textoConfirmar: 'Traer labores',
};

/** Solo con Cultivos activo: crea en Planilla las labores que Cultivos ya tiene. */
export function usarTraerDeCultivos(recargar: () => Promise<unknown>) {
  const avisos = usarAvisos();
  const trayendo = ref(false);

  async function traer(): Promise<void> {
    if (!(await avisos.confirmar(PREGUNTA))) return;
    trayendo.value = true;
    try {
      avisos.exito(resultadoDeTraer(await apiLabores.traerDeCultivos()));
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudieron traer las labores.');
    } finally {
      trayendo.value = false;
    }
  }

  return { ofrecido: usarSesion().moduloActivo('cultivos'), trayendo, traer };
}
