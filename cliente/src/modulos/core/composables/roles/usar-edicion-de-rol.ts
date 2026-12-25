import { ref } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { apiRoles, type GrupoPermisos, type Rol } from '../../servicios/roles.api';
import { usarFormulario } from '../usar-formulario';
import { recargandoSiTerminoElAlta } from '../usuarios/alta-para-soporte';
import { datosDelRol, edicionDe, type EdicionDeRol } from './edicion-de-rol';
import { copiaDeRol } from './seleccion-de-permisos';

const guardarRol = (edicion: EdicionDeRol) =>
  edicion.rolId ? apiRoles.actualizar(edicion.rolId, datosDelRol(edicion)) : apiRoles.crear(datosDelRol(edicion));

/** La ventana de alta y edición de roles con sus permisos. */
export function usarEdicionDeRol(alGuardar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeRol>({ ...edicionDe(), abierta: false });

  function mostrar(nueva: EdicionDeRol): void {
    edicion.value = nueva;
    errores.value = {};
  }
  const abrir = (rol?: Rol) => mostrar(edicionDe(rol));
  const copiar = (rol: Rol, catalogo: GrupoPermisos[]) => mostrar(copiaDeRol(rol, catalogo));

  /** Si el alta terminó con la ventana abierta, se cierra y la lista queda como la puede ver. */
  const recargar = async () => {
    edicion.value.abierta = false;
    await alGuardar();
  };

  async function guardar(): Promise<void> {
    if (!(await enviar(recargandoSiTerminoElAlta(() => guardarRol(edicion.value), recargar)))) return;
    avisos.exito('Rol guardado.');
    edicion.value.abierta = false;
    await alGuardar();
  }

  return { edicion, enviando, errores, abrir, copiar, guardar };
}
