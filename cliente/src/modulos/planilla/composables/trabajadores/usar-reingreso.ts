import type { Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import type { Puesto } from '../../servicios/puestos.api';
import { apiTrabajadores, type FichaDeTrabajador } from '../../servicios/trabajadores.api';
import {
  condicionVacia,
  datosDeCondicion,
  edicionDeLaCondicion,
  type EdicionDeCondicion,
} from './edicion-de-condicion';
import { datosDeRelacion, edicionDeLaRelacion, relacionNueva, type EdicionDeRelacion } from './edicion-de-relacion';
import { ordenarCondiciones, ordenarRelaciones } from './detalles-de-trabajador';
import { avisarDeLaCondicion, campoDeLaVentana, usarCambioConVentana } from './usar-cambio-con-ventana';
import { usarCondicionEnEdicion } from './usar-condicion-en-edicion';
import type { usarReferenciasDeTrabajadores } from './usar-referencias-de-trabajadores';

/** La ventana de reingreso: una relación nueva con su primera condición. */
export interface EdicionDeReingreso {
  abierta: boolean;
  relacion: EdicionDeRelacion;
  condicion: EdicionDeCondicion;
}

const cerrada = (): EdicionDeReingreso => ({ abierta: false, relacion: relacionNueva(), condicion: condicionVacia() });

/** Reingresar parte de lo último que tuvo la persona: su contrato y su condición, con las fechas vacías. */
function reingresoDesde(ficha: FichaDeTrabajador): EdicionDeReingreso {
  const ultimaRelacion = ordenarRelaciones(ficha.relaciones)[0];
  const ultimaCondicion = ordenarCondiciones(ficha.condiciones)[0];
  return {
    abierta: true,
    relacion: ultimaRelacion ? edicionDeLaRelacion(ultimaRelacion) : relacionNueva(),
    condicion: ultimaCondicion ? { ...edicionDeLaCondicion(ultimaCondicion), vigenteDesde: '' } : condicionVacia(),
  };
}

/** Lo que se manda: la relación nueva y su primera condición. */
const datosDelReingreso = (edicion: EdicionDeReingreso, puesto: Puesto, verMontos: boolean) => ({
  relacion: datosDeRelacion(edicion.relacion),
  condicion: datosDeCondicion(edicion.condicion, puesto, verMontos),
});

/** El puesto elegido en la condición, o un error que dice qué falta. */
export function puestoElegido(puestos: Puesto[], condicion: EdicionDeCondicion): Puesto {
  const puesto = puestos.find((p) => p.id === condicion.puestoId);
  if (!puesto) throw new Error('Elija el puesto de la persona.');
  return puesto;
}

/** Manda el reingreso y muestra los avisos de la condición nueva. */
async function reingresar(
  trabajadorId: string,
  edicion: EdicionDeReingreso,
  contexto: { puesto: Puesto; verMontos: boolean },
): Promise<void> {
  const datos = datosDelReingreso(edicion, contexto.puesto, contexto.verMontos);
  avisarDeLaCondicion(await apiTrabajadores.reingresar(trabajadorId, datos));
}

/** Volver a contratar a una persona que ya terminó: es una relación nueva, con su propia antigüedad. */
export function usarReingreso(
  ficha: Ref<FichaDeTrabajador | null>,
  referencias: ReturnType<typeof usarReferenciasDeTrabajadores>,
  recargar: () => Promise<void>,
) {
  const verMontos = usarSesion().puede('planilla.montos.ver');
  const ventana = usarCambioConVentana(
    cerrada,
    (edicion) =>
      reingresar(ficha.value?.trabajador.id as string, edicion, {
        puesto: puestoElegido(referencias.puestos.value, edicion.condicion),
        verMontos,
      }),
    { exito: 'Se registró el reingreso.', recargar },
  );
  const condicion = campoDeLaVentana(ventana.edicion, 'condicion');

  return {
    ...ventana,
    condicion,
    verMontos,
    abrir: (): void => ventana.abrir(reingresoDesde(ficha.value as FichaDeTrabajador)),
    relacion: campoDeLaVentana(ventana.edicion, 'relacion'),
    enCondicion: usarCondicionEnEdicion(condicion, referencias, verMontos),
  };
}
