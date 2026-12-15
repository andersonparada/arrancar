import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiRepartos, type PropuestaDeReparto, type Reparto } from '../../servicios/repartos.api';
import { opcionesDeRubros } from '../asignaciones/opciones-de-asignacion';
import { opcionesDeLocalidades } from '../siembra/opciones-de-siembra';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { resumenAntesDeRepartir, tituloDeReparto } from './detalles-de-reparto';
import {
  REPARTO_CERRADO,
  datosDeReparto,
  faltaParaRepartir,
  repartoNuevo,
  type EdicionDeReparto,
} from './edicion-de-reparto';
import { usarPropuestaDeReparto } from './usar-propuesta-de-reparto';

/** Lo que se puede elegir en la ventana; por nombre. */
function usarOpcionesDeReparto() {
  const catalogos = usarCatalogosDeCultivos();
  return {
    opcionesDeLocalidad: computed(() => opcionesDeLocalidades(catalogos.value.localidades)),
    opcionesDeRubro: computed(() => opcionesDeRubros(catalogos.value.rubros)),
  };
}

/** Dice qué se repartió y repite los avisos del servidor (p. ej. la fecha que pasó a un período abierto). */
function avisarReparto(avisos: ReturnType<typeof usarAvisos>, reparto: Reparto): void {
  avisos.exito(`${tituloDeReparto(reparto)} guardado: ${formatearMonto(reparto.monto)}.`);
  for (const aviso of reparto.avisos) avisos.info(aviso.mensaje);
}

/** Lo que la ventana de repartir tiene a la vista. */
interface EstadoDeLaVentana {
  edicion: Ref<EdicionDeReparto>;
  propuesta: Ref<PropuestaDeReparto | null>;
  falta: Ref<string | null>;
}

/** Abrir la ventana y guardar el reparto: si sale bien, la cierra, avisa y recarga la lista. */
function usarGuardadoDeReparto({ edicion, propuesta, falta }: EstadoDeLaVentana, recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const recordado = { localidadId: null as string | null, rubroId: null as string | null };

  const abrir = (): void => {
    errores.value = {};
    edicion.value = repartoNuevo(recordado.localidadId, recordado.rubroId);
  };

  async function guardar(): Promise<void> {
    if (falta.value || !propuesta.value) return;
    const hecho: { reparto: Reparto | null } = { reparto: null };
    const datos = datosDeReparto(edicion.value, propuesta.value);
    if (!(await enviar(async () => (hecho.reparto = await apiRepartos.repartir(datos))))) return;
    if (!hecho.reparto) return;
    Object.assign(recordado, { localidadId: datos.localidadId, rubroId: datos.rubroId });
    edicion.value = { ...REPARTO_CERRADO };
    avisarReparto(avisos, hecho.reparto);
    await recargar();
  }

  return { enviando, errores, abrir, guardar };
}

/**
 * La ventana de repartir la bolsa común: lo que elige el usuario, lo que propone el servidor (que puede corregir ciclo
 * por ciclo), lo que falta y el resumen de lo que va a pasar. Recuerda la última localidad y rubro.
 */
export function usarReparto(recargar: () => Promise<void>) {
  const edicion = ref<EdicionDeReparto>({ ...REPARTO_CERRADO });
  const { propuesta, calculando } = usarPropuestaDeReparto(edicion);
  const falta = computed(() => faltaParaRepartir(edicion.value, propuesta.value));
  const resumen = computed(() =>
    propuesta.value && !falta.value ? resumenAntesDeRepartir(edicion.value, propuesta.value) : '',
  );
  const cerrar = () => (edicion.value.abierta = false);
  const guardado = usarGuardadoDeReparto({ edicion, propuesta, falta }, recargar);
  return { edicion, propuesta, calculando, ...usarOpcionesDeReparto(), falta, resumen, cerrar, ...guardado };
}
