import { reactive } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiUsuarios } from '../../servicios/usuarios.api';
import { usarFormulario } from '../usar-formulario';

/**
 * El cambio de la contraseña temporal. El cambio se hace dentro de una empresa: quien tiene varias y no ha elegido usa
 * la primera. Al terminar se cierran sus sesiones y vuelve a iniciar sesión.
 */
export function usarContrasenaObligatoria(alSalir: () => Promise<unknown> | unknown) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const cambio = reactive({ contrasena: '', contrasenaActual: '' });

  async function cambiar(): Promise<void> {
    const [primera] = sesion.empresasDisponibles;
    if (!sesion.empresa && primera) await sesion.cambiarEmpresa(primera.id);
    await apiUsuarios.cambiarMiContrasena(cambio.contrasena, cambio.contrasenaActual);
  }

  async function guardar(): Promise<void> {
    if (!(await enviar(cambiar))) return;
    avisos.exito('Contraseña cambiada. Inicie sesión con la nueva.');
    sesion.limpiar();
    await alSalir();
  }

  async function salir(): Promise<void> {
    await sesion.cerrarSesion();
    await alSalir();
  }

  return { cambio, enviando, errores, guardar, salir };
}
