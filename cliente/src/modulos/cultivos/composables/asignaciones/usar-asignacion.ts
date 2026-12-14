import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiAsignaciones, type Asignacion } from '../../servicios/asignaciones.api';
import { opcionesDeCiclosParaLabor } from '../labores/opciones-de-labor';
import { opcionesDeLocalidades } from '../siembra/opciones-de-siembra';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { numeroDeAsignacion, resumenAntesDeAsignar } from './detalles-de-asignacion';
import {
  ASIGNACION_CERRADA,
  SIN_DESTINO,
  asignacionNueva,
  datosDeAsignacion,
  destinoDe,
  faltaParaAsignar,
  type DestinoRecordado,
  type EdicionDeAsignacion,
  type OrigenElegido,
} from './edicion-de-asignacion';
import { opcionesDeRubros, textoDeOpcion } from './opciones-de-asignacion';

/** Lo que se puede elegir en la ventana y el resumen de lo elegido; por nombre. */
function usarOpcionesDeAsignacion(edicion: Ref<EdicionDeAsignacion>) {
  const catalogos = usarCatalogosDeCultivos();
  const opcionesDeCiclo = computed(() => opcionesDeCiclosParaLabor(catalogos.value.ciclosParaLabor, []));
  const opcionesDeLocalidad = computed(() => opcionesDeLocalidades(catalogos.value.localidades));
  const opcionesDeRubro = computed(() => opcionesDeRubros(catalogos.value.rubros));
  const falta = computed(() => faltaParaAsignar(edicion.value));
  const resumen = computed(() =>
    falta.value
      ? ''
      : resumenAntesDeAsignar(edicion.value, {
          ciclo: textoDeOpcion(opcionesDeCiclo.value, edicion.value.cicloId),
          localidad: textoDeOpcion(opcionesDeLocalidad.value, edicion.value.localidadId),
          rubro: textoDeOpcion(opcionesDeRubro.value, edicion.value.rubroId),
        }),
  );
  return { opcionesDeCiclo, opcionesDeLocalidad, opcionesDeRubro, falta, resumen };
}

/** Dice que se asignó y repite los avisos del servidor (p. ej. la fecha que pasó a un período abierto). */
function avisarAsignacion(avisos: ReturnType<typeof usarAvisos>, asignacion: Asignacion): void {
  avisos.exito(`Asignación ${numeroDeAsignacion(asignacion)} guardada: ${formatearMonto(asignacion.monto)}.`);
  for (const aviso of asignacion.avisos) avisos.info(aviso.mensaje);
}

/**
 * La ventana de asignar un costo: lo que se elige (ciclo o bolsa, rubro, monto), lo que falta y el resumen de lo que va
 * a pasar. Recuerda el último destino y rubro para que asignar varias líneas seguidas sea un par de toques.
 */
export function usarAsignacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeAsignacion>({ ...ASIGNACION_CERRADA });
  const opciones = usarOpcionesDeAsignacion(edicion);
  let recordado: DestinoRecordado = { ...SIN_DESTINO };

  const abrir = (origen: OrigenElegido): void => {
    errores.value = {};
    edicion.value = asignacionNueva(origen, recordado);
  };

  async function guardar(): Promise<void> {
    if (opciones.falta.value) return;
    const datos = datosDeAsignacion(edicion.value);
    const respuesta: { asignacion: Asignacion | null } = { asignacion: null };
    if (!(await enviar(async () => (respuesta.asignacion = await apiAsignaciones.asignar(datos))))) return;
    if (!respuesta.asignacion) return;
    recordado = destinoDe(edicion.value);
    edicion.value = { ...ASIGNACION_CERRADA };
    avisarAsignacion(avisos, respuesta.asignacion);
    await recargar();
  }

  const cerrar = () => (edicion.value.abierta = false);
  return { edicion, enviando, errores, ...opciones, abrir, guardar, cerrar };
}
