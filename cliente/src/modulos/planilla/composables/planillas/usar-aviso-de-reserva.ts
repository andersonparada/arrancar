import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDatosPatronales, type AvisoDeEmpresa } from '../../servicios/datos-patronales.api';
import { soloElDeLaReserva } from './aviso-de-reserva';

/** El aviso de la reserva para indemnizaciones donde se hace la planilla; solo para quien ve los datos patronales. */
export function usarAvisoDeReserva() {
  const sesion = usarSesion();
  const { datos } = usarCarga<AvisoDeEmpresa[]>(
    async () =>
      sesion.puede('planilla.datos-patronales.ver')
        ? soloElDeLaReserva((await apiDatosPatronales.obtener()).avisos)
        : [],
    [],
    'No se pudieron cargar los avisos de la empresa.',
  );
  return datos;
}
