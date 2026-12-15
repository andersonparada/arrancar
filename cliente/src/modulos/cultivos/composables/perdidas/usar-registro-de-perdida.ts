import { computed, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCiclos, type Ciclo } from '../../servicios/ciclos.api';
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

/** El ciclo con que se abre la pantalla: el de la dirección (`?cicloId=`), por ejemplo desde la ficha del ciclo. */
function cicloDeLaDireccion(): string | null {
  const { cicloId } = useRoute().query;
  return typeof cicloId === 'string' ? cicloId : null;
}

/** Al elegir el ciclo se piden sus parcelas (con su superficie sembrada) para marcar las afectadas. */
function usarParcelasDelCiclo(edicion: { value: EdicionDePerdida }, puede: boolean) {
  const { datos, cargar } = usarCarga(
    async () => (puede && edicion.value.cicloId ? apiCiclos.obtener(edicion.value.cicloId) : null),
    null as Ciclo | null,
    'No se pudieron cargar las parcelas del ciclo.',
  );
  const poner = () => (edicion.value.parcelas = parcelasParaElegir(datos.value?.parcelas ?? []));
  watch(datos, poner);
  watch(
    () => edicion.value.cicloId,
    () => void cargar(),
  );
  return { sinPermisoParaParcelas: !puede };
}

/** Guardar la pérdida: revisa lo que falta, la manda y deja a la vista la registrada. */
function usarGuardado(edicion: { value: EdicionDePerdida }, contexto: { value: ContextoDePerdida }) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Perdida | null>(null);

  async function guardar(): Promise<void> {
    const falta = faltaParaGuardar(edicion.value, contexto.value);
    if (falta) {
      errores.value = { general: falta };
      return;
    }
    await enviar(async () => {
      registrada.value = await apiPerdidas.registrar(datosDePerdida(edicion.value, contexto.value));
    });
  }

  const otra = () => {
    edicion.value = { ...perdidaNueva(edicion.value.fecha, edicion.value), causa: null };
    registrada.value = null;
  };
  return { registrada, enviando, errores, guardar, otra };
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
  return {
    edicion,
    puedeEscribirMonto: sesion.puede('cultivos.costos.ver'),
    opcionesDeCiclos: computed(() => opcionesDeCiclosParaCosecha(catalogos.value.ciclosParaLabor)),
    ...usarParcelasDelCiclo(edicion, sesion.puede('cultivos.ciclos.ver')),
    ...usarGuardado(edicion, contexto),
  };
}
