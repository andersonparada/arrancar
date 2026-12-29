<script setup lang="ts">
import { computed, ref } from 'vue';
import { Save } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import {
  anillosDe,
  compararConElPlano,
  LEJOS_DEL_PUNTO_M,
  textoDeDistancia,
  type DatosDelLevantado,
} from '../../composables/dibujos/figura-leida';
import { hoyEnIso } from '../../composables/mediciones/edicion-de-medicion';
import { textoDeSuperficie, usarAjustesDeSuperficie } from '../../composables/superficie/usar-ajustes-de-superficie';
import { convertirParaMostrar, OPCIONES_DE_UNIDAD } from '../../composables/superficie/unidades-de-superficie';
import type { FiguraLeida } from '../../servicios/dibujos.api';
import FiguraDelTerreno from './FiguraDelTerreno.vue';

/** Antes de guardar: el dibujo, su área y la del plano en papel para compararlas. */
const props = defineProps<{ figura: FiguraLeida; enviando: boolean }>();
const emit = defineEmits<{ guardar: [datos: DatosDelLevantado] }>();

const { ajustes } = usarAjustesDeSuperficie();
const hechoEl = ref(hoyEnIso());
const realizadoPor = ref('');
const enPapel = ref('');

const unidad = computed(() => OPCIONES_DE_UNIDAD[ajustes.value.unidadParaMostrar].toLowerCase());
const area = computed(() => {
  const convertida = convertirParaMostrar(props.figura.areaCalculadaM2, ajustes.value.unidadParaMostrar, ajustes.value);
  return convertida ? textoDeSuperficie(convertida) : '';
});
const comparacion = computed(() =>
  compararConElPlano(props.figura.areaCalculadaM2 ?? '0', enPapel.value ?? '', ajustes.value),
);
const lejos = computed(() => (props.figura.distanciaM ?? 0) > LEJOS_DEL_PUNTO_M);
</script>

<template>
  <TarjetaBase>
    <form class="space-y-4" @submit.prevent="emit('guardar', { hechoEl, realizadoPor })">
      <h2 class="text-lg font-semibold">Revise antes de guardar</h2>
      <FiguraDelTerreno
        :posiciones="[]"
        :anillos="anillosDe(figura.geometria ?? [])"
        cerrada
        :etiqueta="`Forma del terreno, ${figura.vertices} puntos`"
      />
      <div>
        <p class="text-2xl font-semibold">{{ area }}</p>
        <p class="text-sm">
          {{ formatearCantidad(figura.areaCalculadaM2, 'm²', 0) }} · {{ figura.vertices }} puntos · perímetro
          {{ formatearCantidad(figura.perimetroM, 'm', 0) }}
        </p>
        <p class="text-sm" :class="{ 'font-semibold text-amber-800 dark:text-amber-300': lejos }">
          {{ textoDeDistancia(figura.distanciaM) }}
        </p>
        <p v-if="figura.seCerro" class="text-sm text-amber-800 dark:text-amber-300">
          La línea venía abierta: se unió el último punto con el primero.
        </p>
      </div>
      <CampoTexto
        v-model="enPapel"
        :etiqueta="`Área que dice el plano en papel (${unidad})`"
        modo-de-entrada="decimal"
        ayuda="Solo para comparar; no se guarda."
      />
      <p
        v-if="comparacion"
        role="status"
        class="text-sm font-medium"
        :class="comparacion.revisar ? 'text-amber-800 dark:text-amber-300' : 'text-campo-800 dark:text-campo-300'"
      >
        {{ comparacion.texto }}
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto v-model="hechoEl" tipo="date" etiqueta="Fecha del levantado" :maximo="hoyEnIso()" requerido />
        <CampoTexto v-model="realizadoPor" etiqueta="Quién lo midió" :longitud-maxima="120" />
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Guardar el dibujo no cambia la superficie de la parcela. Eso se decide después, con «Usar esta área».
      </p>
      <BotonBase tipo="submit" :icono="Save" :cargando="enviando" class="w-full sm:w-auto">Guardar dibujo</BotonBase>
    </form>
  </TarjetaBase>
</template>
