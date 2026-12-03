import { reactive } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiUsuarios } from '../../servicios/usuarios.api';
import { usarFormulario } from '../usar-formulario';

/**
 * La ventana para que cualquier usuario cambie su propia contraseña (la actual y la nueva), sin permisos especiales.
 * Cierra todas sus sesiones: al terminar vuelve a iniciar sesión.
 */
export function usarMiContrasena(alTerminar: () => Promise<unknown> | unknown) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const cambio = reactive({ abierta: false, contrasena: '', contrasenaActual: '' });

  function abrir(): void {
    Object.assign(cambio, { abierta: true, contrasena: '', contrasenaActual: '' });
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    if (!(await enviar(() => apiUsuarios.cambiarMiContrasena(cambio.contrasena, cambio.contrasenaActual)))) return;
    cambio.abierta = false;
    avisos.exito('Contraseña cambiada. Inicie sesión con la nueva.');
    sesion.limpiar();
    await alTerminar();
  }

  return { cambio, enviando, errores, abrir, guardar };
}
