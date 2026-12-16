import type { Ref } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiConfiguracion, type NivelEditable, type VariableConfiguracion } from '../../servicios/configuracion.api';
import { usarFormulario } from '../usar-formulario';
import { llaveDelBorrador, motivoParaEnviar, valorParaGuardar } from './valores-de-configuracion';

/** Guardar o quitar el valor de una variable; las auditadas llevan el motivo escrito en su borrador. */
export function usarCambiosDeConfiguracion(borradores: Ref<Record<string, unknown>>, recargar: () => Promise<unknown>) {
  const sesion = usarSesion();
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();

  /** La sesión también se recarga: el formato regional y otros ajustes salen de ahí. */
  async function aplicar(accion: () => Promise<unknown>, aviso: string): Promise<void> {
    if (!(await enviar(accion))) return;
    avisos.exito(aviso);
    await Promise.all([recargar(), sesion.cargar()]);
  }

  const guardar = (variable: VariableConfiguracion, nivel: NivelEditable) => {
    const valor = valorParaGuardar(variable, borradores.value[llaveDelBorrador(variable, nivel)]);
    const motivo = motivoParaEnviar(variable, borradores.value);
    return aplicar(
      () => apiConfiguracion.establecer(variable.clave, nivel, { valor, motivo }),
      'Configuración guardada.',
    );
  };

  const restablecer = (variable: VariableConfiguracion, nivel: NivelEditable) => {
    const motivo = motivoParaEnviar(variable, borradores.value);
    return aplicar(() => apiConfiguracion.restablecer(variable.clave, nivel, motivo), 'Se usará el valor heredado.');
  };

  return { guardar, restablecer };
}
