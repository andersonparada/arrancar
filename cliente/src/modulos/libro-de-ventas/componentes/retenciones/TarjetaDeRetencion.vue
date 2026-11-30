<script setup lang="ts">
import { computed, useId } from 'vue';
import { CalendarDays, CircleSlash, Scale } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { accionesDeLaRetencion, detallesDeRetencion } from '../../composables/retenciones/datos-de-retenciones';
import type { RetencionRecibida } from '../../servicios/retenciones.api';
import {
  ACCIONES_DE_RETENCION as acciones,
  ESTADOS_DE_RETENCION,
  SELECCION_DE_RETENCIONES as seleccion,
  IMPUESTOS,
  VENTANA_DE_RETENCIONES as textos,
} from '../../textos-de-retenciones';

/**
 * Una retención. `seleccionable` muestra la casilla para armar una constancia; `motivoDeNoMarcar` explica por qué
 * no se puede marcar junto con lo ya marcado.
 */
const props = defineProps<{
  retencion: RetencionRecibida;
  cliente: string | null;
  seleccionable: boolean;
  marcada: boolean;
  motivoDeNoMarcar: string | null;
}>();
defineEmits<{ alternar: []; ajustar: []; periodo: []; anular: []; marcarDelGrupo: [] }>();

const id = useId();
const posibles = computed(() => accionesDeLaRetencion(props.retencion));
const estado = computed(() => ESTADOS_DE_RETENCION[props.retencion.estadoVisible]);
const tono = computed(() => {
  const { estadoVisible } = props.retencion;
  if (estadoVisible === 'anulada') return 'rojo';
  if (estadoVisible === 'con_constancia') return 'campo';
  return estadoVisible === 'descontada' ? 'trigo' : 'tierra';
});
const puedeMarcar = computed(() => props.seleccionable && posibles.value.constancia);
</script>

<template>
  <TarjetaBase
    class="flex h-full flex-col gap-3"
    :class="[retencion.estado === 'anulada' ? 'opacity-70' : '', marcada ? 'ring-2! ring-campo-500!' : '']"
  >
    <div class="flex items-start gap-3">
      <input
        v-if="puedeMarcar"
        :id="`${id}-marca`"
        type="checkbox"
        class="mt-1 size-5 shrink-0 accent-campo-700 disabled:opacity-40"
        :checked="marcada"
        :disabled="motivoDeNoMarcar !== null"
        :aria-describedby="motivoDeNoMarcar ? `${id}-motivo` : undefined"
        :aria-label="`Marcar la retención de ${cliente ?? textos.sinCliente} por ${retencion.monto}`"
        @change="$emit('alternar')"
      />
      <div class="min-w-0 flex-1">
        <p class="truncate font-semibold">{{ cliente ?? textos.sinCliente }}</p>
        <p class="truncate text-sm text-tierra-600 dark:text-tierra-300">{{ retencion.nombreDeLaRegla }}</p>
        <div class="mt-1.5 flex flex-wrap gap-1.5">
          <InsigniaBase :tono="tono" :title="estado.ayuda">{{ estado.texto }}</InsigniaBase>
          <InsigniaBase tono="tierra">{{ IMPUESTOS[retencion.impuesto] }}</InsigniaBase>
          <InsigniaBase
            v-if="retencion.esIndebida"
            tono="rojo"
            title="No corresponde al régimen de su empresa en ese mes"
          >
            Indebida: revísela con su contador
          </InsigniaBase>
        </div>
      </div>
    </div>
    <p v-if="motivoDeNoMarcar" :id="`${id}-motivo`" class="text-xs text-tierra-500">{{ motivoDeNoMarcar }}</p>

    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      <div
        v-for="detalle in detallesDeRetencion(retencion)"
        :key="detalle.etiqueta"
        class="min-w-0"
        :class="{ 'col-span-2': detalle.largo }"
      >
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd :class="detalle.largo ? 'wrap-break-word' : 'truncate'">{{ detalle.valor }}</dd>
      </div>
    </dl>

    <RouterLink
      v-if="retencion.documentoId"
      v-permiso="'libro-de-ventas.documentos.ver'"
      :to="{ name: 'libro-de-ventas.documentos.ficha', params: { documentoId: retencion.documentoId } }"
      class="text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
    >
      {{ textos.verDocumento }}
    </RouterLink>

    <div class="mt-auto flex flex-wrap justify-end gap-1">
      <span
        v-if="puedeMarcar && marcada === false && motivoDeNoMarcar === null"
        v-permiso="'libro-de-ventas.retenciones.constancias'"
        class="contents"
      >
        <BotonBase variante="fantasma" pequeno @click="$emit('marcarDelGrupo')">{{
          seleccion.marcarDelCliente
        }}</BotonBase>
      </span>
      <span v-if="posibles.ajustar" v-permiso="'libro-de-ventas.retenciones.ajustar'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="Scale" @click="$emit('ajustar')">{{
          acciones.ajustar
        }}</BotonBase>
      </span>
      <span v-if="posibles.periodo" v-permiso="'libro-de-ventas.retenciones.ajustar'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="CalendarDays" @click="$emit('periodo')">
          {{ acciones.periodo }}
        </BotonBase>
      </span>
      <span v-if="posibles.anular" v-permiso="'libro-de-ventas.retenciones.anular'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="CircleSlash" @click="$emit('anular')">{{
          acciones.anular
        }}</BotonBase>
      </span>
    </div>
  </TarjetaBase>
</template>
