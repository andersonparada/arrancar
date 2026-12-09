<script setup lang="ts">
import { computed, ref, watchEffect } from 'vue';
import { usarAnchoDisponible } from '@/modulos/core/composables/usar-papel-impreso';
import type { EstadoDeArrastre, ModoDeArrastre } from '../../composables/formatos-de-cheque/arrastre-de-campo';
import type { Capa } from '../../composables/formatos-de-cheque/capas-del-formato';
import { escalaParaAncho, PIXELES_POR_MM } from '../../composables/formatos-de-cheque/estilos-de-impresion-de-cheque';
import type { CajaDelLugar } from '../../composables/formatos-de-cheque/geometria-del-editor';
import type { LugarDelEditor } from '../../composables/formatos-de-cheque/lugares-del-editor';
import type { FormatoDeCheque } from '../../servicios/tipos-de-formatos-de-cheque';
import MarcoDeCampo from './MarcoDeCampo.vue';
import ReglaDelLienzo from './ReglaDelLienzo.vue';

/**
 * El papel a escala con un marco por cada campo: arrastrables con ratón o lápiz, enfocables con `Tab`. Con el dedo
 * solo se elige (la página se desplaza). El zoom «Ajustar al ancho» nunca da desplazamiento horizontal a la página; en
 * 100 % y 200 % el papel se desplaza dentro de su caja.
 */
const props = defineProps<{
  formato: FormatoDeCheque;
  lugares: LugarDelEditor[];
  cajas: CajaDelLugar[];
  fantasmas: CajaDelLugar[];
  capas: Record<string, Capa>;
  elegida: string;
  soloLectura: boolean;
  /** Claves de los lugares que se salen del papel. */
  fuera: string[];
  arrastre: EstadoDeArrastre | null;
}>();
const emit = defineEmits<{
  elegir: [clave: string];
  arrastrar: [evento: PointerEvent, que: { clave: string; modo: ModoDeArrastre }];
  escala: [valor: number];
}>();

const ZOOMS = [
  { valor: 'ajustar', texto: 'Ajustar al ancho' },
  { valor: 1, texto: '100 %' },
  { valor: 2, texto: '200 %' },
] as const;
const MARGEN_DE_LA_REGLA_PX = 22;
const zoom = ref<'ajustar' | 1 | 2>('ajustar');
const conCuadricula = ref(true);
const { elemento, ancho } = usarAnchoDisponible();

const escala = computed(() => {
  if (zoom.value !== 'ajustar') return zoom.value;
  return escalaParaAncho(props.formato.papel.anchoMm, ancho.value - MARGEN_DE_LA_REGLA_PX - 16, 3);
});
watchEffect(() => emit('escala', escala.value));

const px = (mm: number): number => mm * PIXELES_POR_MM * escala.value;
const medidas = computed(() => ({
  ancho: `${px(props.formato.papel.anchoMm) + MARGEN_DE_LA_REGLA_PX}px`,
  alto: `${px(props.formato.papel.altoMm) + MARGEN_DE_LA_REGLA_PX}px`,
}));
const papel = computed(() => ({
  left: `${MARGEN_DE_LA_REGLA_PX}px`,
  top: `${MARGEN_DE_LA_REGLA_PX}px`,
  width: `${props.formato.papel.anchoMm}mm`,
  height: `${props.formato.papel.altoMm}mm`,
  transform: `scale(${escala.value})`,
}));
const etiquetaDe = (clave: string): string => props.lugares.find((l) => l.clave === clave)?.etiqueta ?? clave;
</script>

<template>
  <div class="space-y-2">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap gap-1" role="group" aria-label="Tamaño de la vista">
        <button
          v-for="opcion in ZOOMS"
          :key="opcion.valor"
          type="button"
          class="rounded-lg px-3 py-2 text-sm font-medium ring-1 ring-tierra-200 hover:bg-tierra-100 focus-visible:outline-2 focus-visible:outline-campo-500 dark:ring-tierra-700 dark:hover:bg-tierra-800"
          :class="zoom === opcion.valor ? 'bg-campo-700 text-white hover:bg-campo-800 dark:bg-campo-600' : ''"
          :aria-pressed="zoom === opcion.valor"
          @click="zoom = opcion.valor"
        >
          {{ opcion.texto }}
        </button>
      </div>
      <label class="flex cursor-pointer items-center gap-2 text-sm">
        <input v-model="conCuadricula" type="checkbox" class="size-4 accent-campo-700" />
        Cuadrícula de 5 mm
      </label>
    </div>

    <div ref="elemento" class="w-full min-w-0 overflow-x-auto rounded-xl bg-tierra-100 p-2 dark:bg-tierra-800">
      <div class="relative" :style="{ width: medidas.ancho, height: medidas.alto }">
        <ReglaDelLienzo
          :largo-mm="formato.papel.anchoMm"
          :escala="escala"
          :margen="MARGEN_DE_LA_REGLA_PX"
          orientacion="horizontal"
        />
        <ReglaDelLienzo
          :largo-mm="formato.papel.altoMm"
          :escala="escala"
          :margen="MARGEN_DE_LA_REGLA_PX"
          orientacion="vertical"
        />
        <div
          class="absolute origin-top-left bg-white ring-1 ring-tierra-400"
          :class="conCuadricula ? 'cuadricula-de-5mm' : ''"
          :style="papel"
          role="group"
          aria-label="Lugares del papel"
          data-prueba="lienzo-del-formato"
        >
          <div
            v-for="fantasma in fantasmas"
            :key="`fantasma-${fantasma.clave}`"
            class="pointer-events-none absolute border-[0.4mm] border-dashed border-tierra-500 bg-transparent"
            :style="{
              left: `${fantasma.xMm}mm`,
              top: `${fantasma.yMm}mm`,
              width: `${fantasma.anchoMm}mm`,
              height: `${fantasma.altoMm}mm`,
            }"
            :title="`Así estaba: ${etiquetaDe(fantasma.clave)}`"
            aria-hidden="true"
          />
          <MarcoDeCampo
            v-for="caja in cajas"
            :key="caja.clave"
            :etiqueta="etiquetaDe(caja.clave)"
            :clave="caja.clave"
            :caja="caja"
            :capa="capas[caja.clave] ?? 'base'"
            :elegido="elegida === caja.clave"
            :solo-lectura="soloLectura"
            :fuera="fuera.includes(caja.clave)"
            @elegir="emit('elegir', caja.clave)"
            @arrastrar="(evento, modo) => emit('arrastrar', evento, { clave: caja.clave, modo })"
          />
        </div>
      </div>
    </div>

    <p
      v-if="arrastre"
      class="pointer-events-none fixed z-[80] rounded-md bg-tierra-900 px-2 py-1 text-xs font-medium text-white shadow"
      :style="{ left: `${arrastre.x + 14}px`, top: `${arrastre.y + 14}px` }"
      aria-hidden="true"
    >
      {{ arrastre.texto }}
    </p>
  </div>
</template>

<style scoped>
.cuadricula-de-5mm {
  background-image:
    linear-gradient(to right, rgb(0 0 0 / 0.08) 1px, transparent 1px),
    linear-gradient(to bottom, rgb(0 0 0 / 0.08) 1px, transparent 1px);
  background-size: 5mm 5mm;
}
</style>
