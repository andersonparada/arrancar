import { ref, type Ref } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiConfiguracion, type NivelEditable, type VariableConfiguracion } from '../../servicios/configuracion.api';
import { usarFormulario } from '../usar-formulario';
import { llaveDelBorrador, motivoParaEnviar, valorParaGuardar } from './valores-de-configuracion';

/** La parte de la API que cambia valores. */
type ApiDeCambios = Pick<typeof apiConfiguracion, 'establecer' | 'restablecer'>;

/** Envía un cambio a la vez y vuelve a traer lo que se ve en pantalla. */
function usarEnvioDeCambios(recargar: () => Promise<unknown>) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  /** Desde el clic hasta que la pantalla muestra el valor nuevo: un doble clic no guarda dos veces. */
  const guardando = ref(false);

  /** La sesión también se recarga: el formato regional y otros ajustes salen de ahí. */
  async function aplicar(accion: () => Promise<unknown>, aviso: string): Promise<void> {
    if (guardando.value) return;
    guardando.value = true;
    try {
      if (!(await enviar(accion))) return;
      avisos.exito(aviso);
      await Promise.all([recargar(), sesion.cargar()]);
    } finally {
      guardando.value = false;
    }
  }

  return { guardando, aplicar };
}

/** Guardar o quitar el valor de una variable; las auditadas llevan el motivo escrito en su borrador. */
export function usarCambiosDeConfiguracion(
  borradores: Ref<Record<string, unknown>>,
  recargar: () => Promise<unknown>,
  api: ApiDeCambios = apiConfiguracion,
) {
  const { guardando, aplicar } = usarEnvioDeCambios(recargar);

  const guardar = (variable: VariableConfiguracion, nivel: NivelEditable) => {
    const valor = valorParaGuardar(variable, borradores.value[llaveDelBorrador(variable, nivel)]);
    const motivo = motivoParaEnviar(variable, borradores.value);
    return aplicar(() => api.establecer(variable.clave, nivel, { valor, motivo }), 'Configuración guardada.');
  };

  const restablecer = (variable: VariableConfiguracion, nivel: NivelEditable) => {
    const motivo = motivoParaEnviar(variable, borradores.value);
    return aplicar(() => api.restablecer(variable.clave, nivel, motivo), 'Se usará el valor heredado.');
  };

  return { guardando, guardar, restablecer };
}
