import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarFaltaQueSeCorrige } from '@/modulos/core/composables/usar-revision-que-se-corrige';
import { apiAplicaciones, type Aplicacion } from '../../servicios/aplicaciones.api';
import type { CamposRecientes } from '../../servicios/labores.api';
import { hoyEnIso } from '../siembra/fechas';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { carenciaHasta } from './calculos-de-aplicacion';
import {
  aplicacionNueva,
  areaEnMetros,
  datosDeAplicacion,
  faltaParaGuardar,
  insumoNuevo,
  otraIgual,
  type ContextoDeAplicacion,
  type EdicionDeAplicacion,
} from './edicion-de-aplicacion';
import { rubroDelTipoElegido } from './opciones-de-aplicacion';
import { usarReferenciasDeAplicacion } from './usar-referencias-de-aplicacion';
import { vistaDeInsumo, type VistaDeInsumo } from './vista-de-insumo';

/** El ciclo con que se abre la pantalla: el de la dirección (`?cicloId=`), por ejemplo desde una tarjeta de Campo. */
function cicloDeLaDireccion(): string | null {
  const { cicloId } = useRoute().query;
  return typeof cicloId === 'string' ? cicloId : null;
}

/** Agregar y quitar renglones de insumos. */
function usarRenglonesDeInsumos(edicion: Ref<EdicionDeAplicacion>) {
  let siguiente = 2;
  return {
    agregarInsumo: () => edicion.value.renglones.push(insumoNuevo(siguiente++)),
    quitarInsumo: (clave: number) => {
      const quedan = edicion.value.renglones.filter((renglon) => renglon.clave !== clave);
      edicion.value.renglones = quedan.length ? quedan : [insumoNuevo(siguiente++)];
    },
  };
}

/** Lo que se calcula en vivo: la dosis de cada insumo, el área en m² y hasta cuándo no se cosecha. */
function usarCalculosEnVivo(
  edicion: Ref<EdicionDeAplicacion>,
  referencias: ReturnType<typeof usarReferenciasDeAplicacion>,
  contexto: Ref<ContextoDeAplicacion>,
) {
  const areaM2 = computed(() => areaEnMetros(edicion.value, contexto.value));
  const vistas = computed(() => {
    const entorno = {
      existencias: referencias.existencias.value,
      fichas: referencias.fichasDeInsumos.value,
      areaM2: areaM2.value,
      factores: contexto.value.factores,
    };
    return new Map<number, VistaDeInsumo | null>(
      edicion.value.renglones.map((renglon) => [renglon.clave, vistaDeInsumo(renglon, entorno)]),
    );
  });
  const carencia = computed(() =>
    carenciaHasta(
      edicion.value.fecha,
      [...vistas.value.values()].map((vista) => vista?.diasDeCarencia ?? null),
    ),
  );
  return { areaM2, vistas, carencia };
}

/** Guardar la aplicación: revisa lo que falta, la manda y deja a la vista la registrada; «otra igual» vuelve a empezar. */
function usarGuardadoDeAplicacion(edicion: Ref<EdicionDeAplicacion>, contexto: Ref<ContextoDeAplicacion>) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Aplicacion | null>(null);

  const revisar = usarFaltaQueSeCorrige(errores, () => faltaParaGuardar(edicion.value, contexto.value));

  async function guardar(): Promise<void> {
    if (!revisar()) return;
    await enviar(async () => {
      registrada.value = await apiAplicaciones.registrar(datosDeAplicacion(edicion.value, contexto.value));
    });
  }

  const otraIgualQueLaAnterior = () => {
    edicion.value = otraIgual(edicion.value);
    registrada.value = null;
  };
  return { registrada, enviando, errores, guardar, otraIgual: otraIgualQueLaAnterior };
}

/** Al elegir ciclo se vuelve a elegir parcela y labor; al elegir bodega, los insumos; abre con lo último que usó. */
function usarValoresIniciales(edicion: Ref<EdicionDeAplicacion>, recientes: Ref<CamposRecientes>) {
  watch(recientes, ({ ciclos, bodegas }) => {
    if (!edicion.value.cicloId && ciclos[0]) edicion.value.cicloId = ciclos[0].id;
    if (!edicion.value.bodegaId && bodegas[0]) edicion.value.bodegaId = bodegas[0].id;
  });
  watch(
    () => edicion.value.cicloId,
    () => Object.assign(edicion.value, { parcelaId: null, laborId: null }),
  );
  watch(
    () => edicion.value.bodegaId,
    () => edicion.value.renglones.forEach((renglon) => (renglon.existencia = null)),
  );
}

/**
 * Aplicar insumos desde el campo. Abre con el ciclo de la dirección o el último que el usuario usó y con su última
 * bodega; al guardar, deja a la vista la aplicación con sus avisos (carencia y dosis) y ofrece «Otra igual».
 */
export function usarRegistroDeAplicacion() {
  const { ajustes } = usarAjustesDeSuperficie();
  const inicial = { cicloId: cicloDeLaDireccion(), areaUnidad: ajustes.value.unidadParaMostrar };
  const edicion = ref<EdicionDeAplicacion>(aplicacionNueva(hoyEnIso(), inicial));
  const ciclo = computed(() => edicion.value.cicloId);
  const referencias = usarReferenciasDeAplicacion({ ciclo, bodega: computed(() => edicion.value.bodegaId) });
  const contexto = computed<ContextoDeAplicacion>(() => ({
    rubroDelTipo: rubroDelTipoElegido(referencias.tipos.value, edicion.value.tipoDeLaborId),
    factores: ajustes.value.factores,
    varasPorLadoDeCuerda: ajustes.value.varasPorLadoDeCuerda,
  }));
  usarValoresIniciales(edicion, referencias.recientes);
  return {
    ...referencias,
    ...usarRenglonesDeInsumos(edicion),
    ...usarCalculosEnVivo(edicion, referencias, contexto),
    ...usarGuardadoDeAplicacion(edicion, contexto),
    edicion,
  };
}
