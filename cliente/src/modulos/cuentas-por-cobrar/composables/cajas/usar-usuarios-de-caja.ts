import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiAccesosACajas, type UsuarioConAcceso } from '../../servicios/accesos-a-cajas.api';

/** Los usuarios con acceso a una caja; solo se piden si quien mira puede asignar. */
export function usarUsuariosDeCaja(cajaId: string) {
  const sesion = usarSesion();
  return usarCarga(
    async () => (sesion.puede('cuentas-por-cobrar.cajas.asignar') ? apiAccesosACajas.usuariosDeCaja(cajaId) : []),
    [] as UsuarioConAcceso[],
    'No se pudieron cargar los usuarios con acceso.',
  );
}
