import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { apiTrabajadores } from '../../servicios/trabajadores.api';
import { usarAccionConVentana } from '../planillas/usar-accion-con-ventana';
import { datosDeInicio, inicioAbierto, inicioCerrado, problemasDeInicio } from './edicion-de-inicio';

/** Corregir la fecha de ingreso mal escrita: valida, envía y muestra lo que conviene hacer después. */
export function usarCorreccionDeInicio(trabajadorId: string, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const accion = usarAccionConVentana({
    cerrada: inicioCerrado,
    validar: problemasDeInicio,
    enviar: (edicion) => apiTrabajadores.corregirInicio(trabajadorId, edicion.relacionId, datosDeInicio(edicion)),
    exito: () => 'Fecha de ingreso corregida.',
    alTerminar: async ({ advertencias }) => {
      for (const { detalle } of advertencias) avisos.info(detalle);
      await recargar();
    },
  });
  return {
    ...accion,
    abrir: (relacion: Parameters<typeof inicioAbierto>[0]) => accion.abrir(inicioAbierto(relacion)),
  };
}
