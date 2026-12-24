import { computed, ref, watch, type Ref } from 'vue';
import { useRoute } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { usarFaltaQueSeCorrige } from '@/modulos/core/composables/usar-revision-que-se-corrige';
import type { Jornalero } from '../../servicios/jornaleros.api';
import { apiLabores, type Labor } from '../../servicios/labores.api';
import { hoyEnIso } from '../siembra/fechas';
import {
  datosDeLabor,
  faltaParaGuardar,
  jornalesConIgssDeLaLabor,
  jornalesDeLaLabor,
  jornalesMalEscritos,
  laborNueva,
  nombresSinIgss,
  otraIgual,
  seAnotanEnElDia,
  sinJornales,
  trabajadorNuevo,
  type EdicionDeLabor,
} from './edicion-de-labor';
import { usarReferenciasDeLabor } from './usar-referencias-de-labor';

/** El ciclo con que se abre la pantalla: el de la dirección (`?cicloId=`), por ejemplo desde una tarjeta de Campo. */
function cicloDeLaDireccion(): string | null {
  const { cicloId } = useRoute().query;
  return typeof cicloId === 'string' ? cicloId : null;
}

/** Los trabajadores del detalle y lo que se cuenta de ellos: totales de jornales y quién no está en el IGSS. */
function usarDetalleDeTrabajadores(edicion: Ref<EdicionDeLabor>, jornaleros: Ref<Jornalero[]>) {
  let claveSiguiente = 1;
  const afiliados = computed(() => new Set(jornaleros.value.filter((j) => j.afiliadoIgss).map((j) => j.id)));
  const agregar = () => edicion.value.trabajadores.push(trabajadorNuevo(claveSiguiente++));
  return {
    agregarTrabajador: agregar,
    quitarTrabajador: (clave: number) =>
      (edicion.value.trabajadores = edicion.value.trabajadores.filter((t) => t.clave !== clave)),
    /** Pasar a detalle por trabajador arranca con un renglón; los jornales de la labor pasan a ser los del detalle. */
    alCambiarElDetalle: (conDetalle: boolean) => {
      edicion.value.conDetalle = conDetalle;
      if (conDetalle && edicion.value.trabajadores.length === 0) agregar();
    },
    jornales: computed(() => jornalesDeLaLabor(edicion.value) / 2),
    porRevisar: computed(() => jornalesMalEscritos(edicion.value) !== null),
    conIgss: computed(() => jornalesConIgssDeLaLabor(edicion.value, afiliados.value) / 2),
    sinIgss: computed(() => nombresSinIgss(edicion.value.trabajadores, jornaleros.value)),
  };
}

/** Guardar la labor: revisa lo que falta, la manda y deja a la vista la labor registrada; «otra igual» vuelve a empezar. */
function usarGuardadoDeLabor(edicion: Ref<EdicionDeLabor>, aEnviar: () => EdicionDeLabor) {
  const { enviando, errores, enviar } = usarFormulario();
  const registrada = ref<Labor | null>(null);

  const revisar = usarFaltaQueSeCorrige(errores, () => faltaParaGuardar(aEnviar()));

  async function guardar(): Promise<void> {
    if (!revisar()) return;
    await enviar(async () => {
      registrada.value = await apiLabores.registrar(datosDeLabor(aEnviar()));
    });
  }

  const otraIgualQueLaAnterior = () => {
    edicion.value = otraIgual(edicion.value);
    registrada.value = null;
  };
  return { registrada, enviando, errores, guardar, otraIgual: otraIgualQueLaAnterior };
}

/** Con los jornales en «El día de la cuadrilla», lo que se haya escrito de ellos no viaja. */
function usarOrigenDeJornales(edicion: Ref<EdicionDeLabor>) {
  const { config, puede } = usarSesion();
  const desde = config<string | null>('cultivos.jornales.de_planilla_desde', null);
  const enElDia = computed(() => seAnotanEnElDia(edicion.value.fecha, desde));
  return {
    enElDia,
    puedeAbrirElDia: puede('planilla.dias-de-cuadrilla.crear'),
    aEnviar: () => (enElDia.value ? sinJornales(edicion.value) : edicion.value),
  };
}

/**
 * Registrar una labor desde el campo. Abre con el ciclo de la dirección o, si no, el último que el usuario usó; al
 * guardar, deja a la vista la labor registrada con sus avisos y ofrece «Otra igual».
 */
export function usarRegistroDeLabor() {
  const edicion = ref<EdicionDeLabor>(laborNueva(hoyEnIso(), cicloDeLaDireccion()));
  const cicloElegido = computed(() => edicion.value.cicloId);
  const referencias = usarReferenciasDeLabor(cicloElegido);

  watch(referencias.recientes, ({ ciclos }) => {
    if (!edicion.value.cicloId && ciclos[0]) edicion.value.cicloId = ciclos[0].id;
  });
  watch(cicloElegido, () => (edicion.value.parcelaId = null));

  const origen = usarOrigenDeJornales(edicion);
  return {
    ...referencias,
    ...origen,
    ...usarDetalleDeTrabajadores(edicion, referencias.jornaleros),
    ...usarGuardadoDeLabor(edicion, origen.aEnviar),
    edicion,
  };
}
