import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarFaltaQueSeCorrige } from '@/modulos/core/composables/usar-revision-que-se-corrige';
import type { CicloParaLabor } from '../../servicios/catalogos-de-cultivos.api';
import { apiPerdidas, type Perdida } from '../../servicios/perdidas.api';
import { opcionesDeCiclosParaCosecha } from '../cosechas/opciones-de-cosecha';
import { hoyEnIso } from '../siembra/fechas';
import { usarCatalogosDeCultivos } from '../siembra/usar-catalogos-de-cultivos';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import {
  datosDePerdida,
  faltaParaGuardar,
  parcelasParaElegir,
  perdidaNueva,
  type ContextoDePerdida,
  type EdicionDePerdida,
} from './edicion-de-perdida';
import { usarActaDePerdida } from './usar-acta-de-perdida';

/** El ciclo con que se abre la pantalla: el de la dirección (`?cicloId=`), por ejemplo desde la ficha del ciclo. */
function cicloDeLaDireccion(): string | null {
  const { cicloId } = useRoute().query;
  return typeof cicloId === 'string' ? cicloId : null;
}

/** Al elegir el ciclo se ponen sus parcelas (de las listas para elegir, con su superficie sembrada) para marcar las afectadas. */
function usarParcelasDelCiclo(edicion: { value: EdicionDePerdida }, ciclos: { value: CicloParaLabor[] }) {
  watch(
    () => [edicion.value.cicloId, ciclos.value] as const,
    ([cicloId]) => {
      const ciclo = ciclos.value.find(({ id }) => id === cicloId);
      edicion.value.parcelas = parcelasParaElegir(ciclo?.parcelas ?? []);
    },
  );
}

/** Guardar la pérdida: revisa lo que falta, la manda y deja a la vista la registrada. */
function usarGuardado(edicion: { value: EdicionDePerdida }, contexto: { value: ContextoDePerdida }) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Perdida | null>(null);

  const revisar = usarFaltaQueSeCorrige(errores, () => faltaParaGuardar(edicion.value, contexto.value));

  async function guardar(): Promise<void> {
    if (!revisar()) return;
    await enviar(async () => {
      registrada.value = await apiPerdidas.registrar(datosDePerdida(edicion.value, contexto.value));
    });
  }

  const otra = () => {
    edicion.value = { ...perdidaNueva(edicion.value.fecha, edicion.value), causa: null };
    registrada.value = null;
  };
  /** El acta o la foto se sube como segundo paso, sobre la pérdida recién guardada. */
  const acta = usarActaDePerdida((perdida) => (registrada.value = perdida));
  return { registrada, enviando, errores, guardar, otra, acta };
}

/**
 * Registrar una pérdida desde el campo: ciclo, causa, parcelas afectadas (toda la parcela o una parte), cuánto se perdió
 * (porcentaje del costo del ciclo, o monto si el usuario ve costos) y el soporte. Al guardar deja a la vista la pérdida con
 * sus avisos.
 */
export function usarRegistroDePerdida() {
  const sesion = usarSesion();
  const { ajustes } = usarAjustesDeSuperficie();
  const edicion = ref<EdicionDePerdida>(
    perdidaNueva(hoyEnIso(), { cicloId: cicloDeLaDireccion(), areaUnidad: ajustes.value.unidadParaMostrar }),
  );
  const catalogos = usarCatalogosDeCultivos();
  const contexto = computed<ContextoDePerdida>(() => ({
    factores: ajustes.value.factores,
    varasPorLadoDeCuerda: ajustes.value.varasPorLadoDeCuerda,
  }));
  usarParcelasDelCiclo(
    edicion,
    computed(() => catalogos.value.ciclosParaLabor),
  );
  return {
    edicion,
    puedeEscribirMonto: sesion.puede('cultivos.costos.ver'),
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor)),
    ...usarGuardado(edicion, contexto),
  };
}
