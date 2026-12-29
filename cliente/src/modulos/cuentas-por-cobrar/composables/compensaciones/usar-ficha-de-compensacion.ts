import { watch } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCompensaciones, type CompensacionConDetalle } from '../../servicios/compensaciones.api';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import {
  anulacionNueva,
  erroresDeAnulacion,
  solicitudDeAnulacion,
  type EdicionDeAnulacion,
} from './fichas-de-compensacion';
import { usarPermisosDeCompensaciones } from './usar-permisos-de-compensaciones';

function usarAnular(id: () => string, alTerminar: () => Promise<unknown>) {
  return usarVentanaDeAccion<EdicionDeAnulacion, CompensacionConDetalle>({
    inicial: anulacionNueva,
    validar: erroresDeAnulacion,
    enviar: async (edicion) => {
      const anulada = await apiCompensaciones.anular(id(), solicitudDeAnulacion(edicion));
      anulada.avisos.forEach((aviso) => usarAvisos().info(aviso));
      return anulada;
    },
    exito: ({ numero }) => `Compensación ${numero} anulada.`,
    alTerminar,
  });
}

/** La ficha de una compensación y su anulación. */
export function usarFichaDeCompensacion(id: () => string) {
  const carga = usarCarga<CompensacionConDetalle | null>(
    () => apiCompensaciones.obtener(id()),
    null,
    'No se pudo traer la compensación.',
  );
  watch(id, carga.cargar);
  return {
    ...carga,
    permisos: usarPermisosDeCompensaciones(),
    anular: usarAnular(id, carga.cargar),
    imprimir: () => window.print(),
  };
}
