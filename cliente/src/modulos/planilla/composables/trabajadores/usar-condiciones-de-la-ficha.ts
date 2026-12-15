import type { Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Puesto } from '../../servicios/puestos.api';
import { apiTrabajadores, type Condicion, type FichaDeTrabajador } from '../../servicios/trabajadores.api';
import {
  condicionVacia,
  datosDeCondicion,
  edicionDeLaCondicion,
  type EdicionDeCondicion,
} from './edicion-de-condicion';
import { avisarDeLaCondicion, campoDeLaVentana, usarCambioConVentana } from './usar-cambio-con-ventana';
import { usarCondicionEnEdicion } from './usar-condicion-en-edicion';
import { puestoElegido } from './usar-reingreso';
import type { usarReferenciasDeTrabajadores } from './usar-referencias-de-trabajadores';

/** La ventana de condición: nueva (sin id) o la corrección de una existente. */
export interface EdicionDeLaVentanaDeCondicion {
  abierta: boolean;
  condicionId: string | null;
  condicion: EdicionDeCondicion;
}

const cerrada = (): EdicionDeLaVentanaDeCondicion => ({
  abierta: false,
  condicionId: null,
  condicion: condicionVacia(),
});

/** Eliminar la última condición: confirma diciendo qué pasa con la anterior. @returns Si se eliminó. */
async function eliminarLaCondicion(condicion: Condicion, anterior: Condicion | null): Promise<boolean> {
  const avisos = usarAvisos();
  const aviso = anterior
    ? 'La condición anterior vuelve a regir hasta el fin de la relación.'
    : 'Es la única condición de la relación: la persona quedará sin condición.';
  const confirmado = await avisos.confirmar({
    titulo: 'Eliminar condición',
    mensaje: `¿Eliminar la condición de «${condicion.nombreDelPuesto}» vigente desde el ${formatearFecha(condicion.vigenteDesde)}? ${aviso} Si ya hay recibos con ella, el sistema no lo permite.`,
    textoConfirmar: 'Eliminar',
    peligroso: true,
  });
  if (!confirmado) return false;
  try {
    await apiTrabajadores.eliminarCondicion(condicion.id);
    avisos.exito('Condición eliminada.');
    return true;
  } catch (error) {
    avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar la condición.');
    return false;
  }
}

/** Las ventanas abiertas de la condición: una nueva parte de la que rige hoy; la corrección, de la elegida. */
const aperturaNueva = (vigente: Condicion): EdicionDeLaVentanaDeCondicion => ({
  abierta: true,
  condicionId: null,
  condicion: { ...edicionDeLaCondicion(vigente), vigenteDesde: '' },
});
const aperturaDeCorreccion = (condicion: Condicion): EdicionDeLaVentanaDeCondicion => ({
  abierta: true,
  condicionId: condicion.id,
  condicion: edicionDeLaCondicion(condicion),
});

/** Elimina la condición (con confirmación) y vuelve a traer la ficha si se eliminó. */
const eliminarYRecargar =
  (recargar: () => Promise<void>) =>
  async (condicion: Condicion, anterior: Condicion | null): Promise<void> => {
    if (await eliminarLaCondicion(condicion, anterior)) await recargar();
  };

/** Manda la condición nueva (con su fecha) o la corrección de una existente. */
async function guardarLaCondicion(
  edicion: EdicionDeLaVentanaDeCondicion,
  contexto: { trabajadorId: string; puesto: Puesto; verMontos: boolean },
): Promise<void> {
  const datos = datosDeCondicion(edicion.condicion, contexto.puesto, contexto.verMontos);
  const guardada = edicion.condicionId
    ? await apiTrabajadores.corregirCondicion(edicion.condicionId, datos)
    : await apiTrabajadores.crearCondicion(contexto.trabajadorId, {
        ...datos,
        vigenteDesde: edicion.condicion.vigenteDesde,
      });
  avisarDeLaCondicion(guardada);
}

/**
 * Agregar una condición nueva (desde una fecha), corregir la última o eliminarla. La ventana empieza con lo que la
 * persona tiene hoy; el puesto vuelve a llenar la condición si se cambia.
 */
export function usarCondicionesDeLaFicha(
  ficha: Ref<FichaDeTrabajador | null>,
  referencias: ReturnType<typeof usarReferenciasDeTrabajadores>,
  recargar: () => Promise<void>,
) {
  const verMontos = usarSesion().puede('planilla.montos.ver');
  const ventana = usarCambioConVentana(
    cerrada,
    (edicion) => {
      const puesto = puestoElegido(referencias.puestos.value, edicion.condicion);
      return guardarLaCondicion(edicion, { trabajadorId: ficha.value?.trabajador.id as string, puesto, verMontos });
    },
    { exito: 'Condición guardada.', recargar },
  );
  const condicion = campoDeLaVentana(ventana.edicion, 'condicion');

  return {
    ...ventana,
    condicion,
    verMontos,
    enCondicion: usarCondicionEnEdicion(condicion, referencias, verMontos),
    abrirNueva: (vigente: Condicion) => ventana.abrir(aperturaNueva(vigente)),
    abrirCorreccion: (existente: Condicion) => ventana.abrir(aperturaDeCorreccion(existente)),
    eliminar: eliminarYRecargar(recargar),
  };
}
