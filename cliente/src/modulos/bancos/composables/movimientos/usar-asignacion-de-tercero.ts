import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import type { Movimiento } from '../../servicios/movimientos.api';
import { apiTercerosDelMovimiento } from '../../servicios/terceros-del-movimiento.api';
import { asignacionesPorClase, sePuedeAsignar } from './asignacion-de-tercero';

/** Una ruta tras otra, cada una todo o nada. */
async function guardar(grupos: ReturnType<typeof asignacionesPorClase>): Promise<void> {
  for (const [clase, asignaciones] of grupos) await apiTercerosDelMovimiento.asignar(clase, asignaciones);
}

/** Si a este movimiento se le puede indicar de quién es: el servidor, los permisos y Terceros. */
function usarPermisoDeAsignar() {
  const sesion = usarSesion();
  return (movimiento: Movimiento): boolean =>
    sesion.moduloActivo('terceros') && sesion.puede('terceros.ver') && sePuedeAsignar(movimiento, sesion.puede);
}

/** A qué movimientos y de quién: lo que la ventana va marcando. */
function usarSeleccion() {
  const candidatos = ref<Movimiento[]>([]);
  const elegidos = ref<string[]>([]);
  const terceroId = ref<string | null>(null);

  /** Con uno solo llega marcado y con lo que ya dice. */
  function elegir(movimientos: Movimiento[]): void {
    const uno = movimientos.length === 1 ? movimientos[0]! : null;
    candidatos.value = movimientos;
    elegidos.value = uno ? [uno.id] : [];
    terceroId.value = uno?.terceroId ?? null;
  }

  return { candidatos, elegidos, terceroId, elegir };
}

/** La ventana de decir de quién es el dinero de uno o varios movimientos ya registrados. Al terminar recarga. */
export function usarAsignacionDeTercero(alTerminar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const { candidatos, elegidos, terceroId, elegir } = usarSeleccion();
  const cerrar = (): void => elegir([]);

  function abrir(movimientos: Movimiento[]): void {
    elegir(movimientos);
    errores.value = {};
  }

  async function confirmar(): Promise<void> {
    const grupos = asignacionesPorClase(candidatos.value, elegidos.value, terceroId.value);
    if (await enviar(() => guardar(grupos))) {
      avisos.exito('Guardado.');
      cerrar();
    }
    // Con notas y cheques a la vez, lo primero pudo quedar guardado: se recarga también si falla.
    await alTerminar();
  }

  const puede = usarPermisoDeAsignar();
  return { candidatos, elegidos, terceroId, enviando, errores, abrir, cerrar, confirmar, puede };
}
