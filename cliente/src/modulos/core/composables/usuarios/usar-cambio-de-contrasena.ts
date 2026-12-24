import { computed, reactive } from 'vue';
import { usarSesion } from '../../almacenes/sesion';
import { usarAvisos } from '../../almacenes/avisos';
import { apiUsuarios, type Usuario } from '../../servicios/usuarios.api';
import { usarFormulario } from '../usar-formulario';
import { recargandoSiTerminoElAlta } from './alta-para-soporte';

const sinCambio = () => ({
  abierta: false,
  usuario: null as Usuario | null,
  contrasena: '',
  contrasenaActual: '',
  motivo: '',
});

interface CambioEscrito {
  contrasena: string;
  contrasenaActual: string;
  motivo: string;
}

/** La actual solo viaja si cambia la suya; el motivo, solo si restablece la de otro. */
function datosDelCambio({ contrasena, contrasenaActual, motivo }: CambioEscrito, esLaPropia: boolean) {
  if (esLaPropia) return { contrasena, contrasenaActual };
  return { contrasena, ...(motivo.trim() ? { motivo: motivo.trim() } : {}) };
}

/** La ventana para darle una contraseña nueva a un usuario (quien cambia la suya escribe la actual); cierra sus sesiones abiertas. */
export function usarCambioDeContrasena(recargar: () => Promise<void> = async () => {}) {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const { enviando, errores, enviar } = usarFormulario();
  const cambio = reactive(sinCambio());
  const esLaPropia = computed(() => cambio.usuario !== null && cambio.usuario.id === sesion.usuario?.id);

  function abrir(usuario: Usuario): void {
    Object.assign(cambio, sinCambio(), { abierta: true, usuario });
    errores.value = {};
  }

  const cerrarYRecargar = async () => {
    cambio.abierta = false;
    await recargar();
  };

  async function guardar(): Promise<void> {
    const usuario = cambio.usuario;
    if (!usuario) return;
    const cambiar = () => apiUsuarios.cambiarContrasena(usuario.id, datosDelCambio(cambio, esLaPropia.value));
    if (!(await enviar(recargandoSiTerminoElAlta(cambiar, cerrarYRecargar)))) return;
    avisos.exito('Contraseña cambiada. El usuario deberá volver a iniciar sesión.');
    cambio.abierta = false;
  }

  const pideMotivo = computed(() => sesion.esSuperacceso && !esLaPropia.value);

  return { cambio, esLaPropia, pideMotivo, enviando, errores, abrir, guardar };
}
