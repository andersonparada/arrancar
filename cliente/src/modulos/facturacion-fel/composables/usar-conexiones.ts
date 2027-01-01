import { computed } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiConexiones, type Certificador, type Conexion } from '../servicios/conexiones.api';
import { confirmacionDe, type CambioDeEstado } from './edicion-de-conexion';
import { usarAsistente } from './usar-asistente';
import { usarReanudacion } from './usar-reanudacion';

const HECHO = { activar: 'Conexión activada.', retirar: 'Conexión retirada.', cerrar: 'Conexión cerrada.' };

const traer = async () => {
  const [certificadores, conexiones] = await Promise.all([apiConexiones.certificadores(), apiConexiones.listar()]);
  return { certificadores, conexiones };
};

export function usarConexiones() {
  const avisos = usarAvisos();
  const inicial = { certificadores: [] as Certificador[], conexiones: [] as Conexion[] };
  const { datos, cargando, cargar } = usarCarga(traer, inicial, 'No se pudieron cargar las conexiones.');
  const conexiones = computed(() => datos.value.conexiones);
  const certificadores = computed(() => datos.value.certificadores);
  const asistente = usarAsistente({ certificadores: () => certificadores.value, alCambiar: cargar });

  async function cambiarEstado(conexion: Conexion, accion: CambioDeEstado): Promise<void> {
    if (!(await avisos.confirmar(confirmacionDe(conexion, accion)))) return;
    try {
      await apiConexiones.cambiarEstado(conexion.id, accion);
      avisos.exito(HECHO[accion]);
      await cargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cambiar la conexión.');
    }
  }

  const reanudacion = usarReanudacion(cargar);
  return { conexiones, certificadores, cargando, cambiarEstado, asistente, reanudacion, cargar };
}
