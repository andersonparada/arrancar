import { computed } from 'vue';
import { usarAvisos } from '../../almacenes/avisos';
import { usarSesion } from '../../almacenes/sesion';
import { apiRoles, type Rol } from '../../servicios/roles.api';
import { usarCarga } from '../usar-carga';
import { usarFormulario } from '../usar-formulario';
import { recargandoSiTerminoElAlta, traerAltaParaSoporte } from '../usuarios/alta-para-soporte';

const rolesYPermisos = (esSoporte: boolean) =>
  Promise.all([apiRoles.listar(), apiRoles.catalogoPermisos(), traerAltaParaSoporte(esSoporte)]);

/** Pide confirmación antes de borrar: un rol eliminado no se recupera. */
const confirmarEliminacion = (avisos: ReturnType<typeof usarAvisos>, rol: Rol) =>
  avisos.confirmar({
    titulo: 'Eliminar rol',
    mensaje: `¿Eliminar el rol "${rol.nombre}"? Esta acción no se puede deshacer.`,
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });

/** Los roles y el catálogo; a soporte, además, si ya no puede cambiarlos. */
function usarCargaDeRoles() {
  const sesion = usarSesion();
  return usarCarga(
    () => rolesYPermisos(sesion.esSuperacceso),
    [[], [], null] as Awaited<ReturnType<typeof rolesYPermisos>>,
    'No se pudieron cargar los roles.',
  );
}

/** Los roles de la cuenta, el catálogo de permisos que pueden llevar y su eliminación. */
export function usarRoles() {
  const avisos = usarAvisos();
  const { enviar } = usarFormulario();
  const { datos, cargando, cargar } = usarCargaDeRoles();

  async function eliminar(rol: Rol): Promise<void> {
    if (!(await confirmarEliminacion(avisos, rol))) return;
    if (!(await enviar(recargandoSiTerminoElAlta(() => apiRoles.eliminar(rol.id), cargar)))) return;
    avisos.exito('Rol eliminado.');
    await cargar();
  }

  return {
    roles: computed(() => datos.value[0]),
    catalogo: computed(() => datos.value[1]),
    alta: computed(() => datos.value[2]),
    cargando,
    cargar,
    eliminar,
  };
}
