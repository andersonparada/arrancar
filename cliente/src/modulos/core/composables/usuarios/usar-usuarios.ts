import { computed } from 'vue';
import { usarSesion } from '../../almacenes/sesion';
import { apiRoles } from '../../servicios/roles.api';
import { apiUsuarios } from '../../servicios/usuarios.api';
import { usarCarga } from '../usar-carga';
import { traerAltaParaSoporte } from './alta-para-soporte';

/** Quien no puede ver roles igual ve a los usuarios: los roles y el catálogo llegan vacíos. */
const usuariosYRoles = (esSoporte: boolean) =>
  Promise.all([
    apiUsuarios.listar(),
    apiRoles.listar().catch(() => []),
    apiRoles.catalogoPermisos().catch(() => []),
    traerAltaParaSoporte(esSoporte),
  ]);

/** Los usuarios de la cuenta, los roles y el catálogo de permisos que se pueden dar al crear uno. */
export function usarUsuarios() {
  const sesion = usarSesion();
  const { datos, cargando, cargar } = usarCarga(
    () => usuariosYRoles(sesion.esSuperacceso),
    [[], [], [], null] as Awaited<ReturnType<typeof usuariosYRoles>>,
    'No se pudieron cargar los usuarios.',
  );
  return {
    usuarios: computed(() => datos.value[0]),
    roles: computed(() => datos.value[1]),
    catalogo: computed(() => datos.value[2]),
    alta: computed(() => datos.value[3]),
    cargando,
    cargar,
  };
}
