<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { MODOS_DE_FECHA, RESUMEN_DE_CIERRE } from '../../composables/cierres/edicion-de-cierre';
import { preciosDeLaVentana } from '../../composables/cierres/precios-del-cierre';
import type { usarAccionesDeCierre } from '../../composables/cierres/usar-cierre-de-ciclo';
import { hoyEnIso } from '../../composables/siembra/fechas';
import AjustesDeRentaDelCierre from './AjustesDeRentaDelCierre.vue';
import AvisosDelPaso from './AvisosDelPaso.vue';
import PreciosEnFincaDelCierre from './PreciosEnFincaDelCierre.vue';
import ResumenDeLaPropuesta from './ResumenDeLaPropuesta.vue';

/**
 * Cerrar el ciclo en dos pasos: primero se elige la fecha y se revisa lo que el cierre va a hacer (propuesta que se
 * recalcula sola); al confirmar se muestran los avisos que dejó.
 */
const props = defineProps<{
  cierre: ReturnType<typeof usarAccionesDeCierre>['cierre'];
  ciclo: string;
  nombresDeProductos: Record<string, string>;
  /** El cultivo del ciclo, para rotular un producto del que no se conoce el nombre. */
  cultivo: string;
}>();
const { edicion, propuesta, resultado, pedido } = props.cierre;
const sesion = usarSesion();
const verCostos = sesion.puede('cultivos.costos.ver');
const modos = Object.entries(MODOS_DE_FECHA).map(([valor, texto]) => ({ valor, texto }));
const hoy = hoyEnIso();
const precios = computed(() =>
  verCostos
    ? preciosDeLaVentana({
        ...{ propuesta: propuesta.value, anotados: edicion.value.precios },
        ...{ nombres: props.nombresDeProductos, cultivo: props.cultivo, pedido: pedido.value },
      })
    : [],
);
const ajustes = computed(() => propuesta.value?.ajustesDeRenta ?? []);
const conPropuesta = computed(() => propuesta.value !== null && !propuesta.value.rechazoDeFecha);
const sugerida = computed(() => propuesta.value?.fechaSugerida ?? null);
/** Lo que se muestra como resultado: tras un error, la propuesta anterior solo sirve para sus campos. */
const calculada = computed(() => (props.cierre.falloDeLaPropuesta.value ? null : propuesta.value));
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="resultado ? 'Ciclo cerrado' : 'Cerrar el ciclo'"
    ancha
    @cerrar="cierre.cerrar"
  >
    <div v-if="resultado" class="space-y-4">
      <p class="text-sm">
        «{{ ciclo }}» quedó cerrado el {{ formatearFecha(resultado.cierre.fecha) }}. Su costo ya se liquidó contra
        Inventarios.
      </p>
      <AvisosDelPaso :avisos="resultado.avisos" titulo="Para tener en cuenta" />
    </div>
    <form v-else id="form-cierre" class="space-y-5" novalidate @submit.prevent="cierre.guardar">
      <p class="text-sm">¿Cerrar «{{ ciclo }}»? {{ RESUMEN_DE_CIERRE }}</p>
      <CampoSelector v-model="edicion.modo" etiqueta="Fecha del cierre" :opciones="modos" requerido />
      <CampoTexto
        v-if="edicion.modo === 'otra'"
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoy"
        requerido
      />
      <div
        v-if="calculada?.rechazoDeFecha"
        class="rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950 dark:text-red-200"
        role="alert"
      >
        <p>{{ calculada.rechazoDeFecha.mensaje }}</p>
        <BotonBase v-if="sugerida" class="mt-2" variante="secundario" pequeno @click="cierre.usarFechaSugerida">
          Usar el {{ formatearFecha(sugerida) }}
        </BotonBase>
      </div>
      <div v-if="cierre.falloDeLaPropuesta.value" class="space-y-2" role="alert">
        <p class="text-sm text-red-700 dark:text-red-400">{{ cierre.falloDeLaPropuesta.value }}</p>
        <BotonBase variante="secundario" pequeno :cargando="cierre.calculando.value" @click="cierre.pedir">
          Reintentar
        </BotonBase>
      </div>
      <p v-if="cierre.calculando.value" class="text-sm text-tierra-500" role="status">Calculando…</p>
      <div
        v-if="calculada && conPropuesta"
        :aria-busy="cierre.calculando.value"
        :class="{ 'opacity-60': cierre.calculando.value }"
      >
        <ResumenDeLaPropuesta :propuesta="calculada" />
      </div>
      <template v-if="conPropuesta || pedido">
        <PreciosEnFincaDelCierre v-if="verCostos" v-model="edicion.precios" :precios="precios" />
        <AjustesDeRentaDelCierre
          v-model="edicion.ajustes"
          :ajustes="ajustes"
          :pedido="pedido"
          :ver-costos="verCostos"
          :fecha-del-cierre="propuesta?.fecha ?? edicion.fecha"
          :dias-para-devengo-antiguo="propuesta?.diasParaDevengoAntiguo ?? 0"
        />
      </template>
      <AvisosDelPaso v-if="calculada && conPropuesta" :avisos="calculada.avisos" titulo="Antes de cerrar" />
      <p v-if="cierre.errores.value.general" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ cierre.errores.value.general }}
      </p>
    </form>
    <template #pie>
      <BotonBase v-if="resultado" @click="cierre.cerrar">Listo</BotonBase>
      <template v-else>
        <BotonBase variante="secundario" @click="cierre.cerrar">No cerrar</BotonBase>
        <BotonBase
          tipo="submit"
          form="form-cierre"
          :cargando="cierre.enviando.value"
          :deshabilitado="!cierre.vigente.value"
        >
          {{ cierre.calculando.value ? 'Calculando…' : 'Cerrar ciclo' }}
        </BotonBase>
      </template>
    </template>
  </VentanaModal>
</template>
