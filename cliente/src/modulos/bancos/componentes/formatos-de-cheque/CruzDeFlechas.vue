<script setup lang="ts">
import { onBeforeUnmount, ref } from 'vue';
import { ArrowDown, ArrowLeft, ArrowRight, ArrowUp } from 'lucide-vue-next';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import { crearRepetidor } from '../../composables/formatos-de-cheque/repeticion-de-pulsacion';
import { pasoDeLaCruz } from '../../composables/formatos-de-cheque/teclas-del-editor';

/**
 * Las flechas para mover el campo elegido en el celular, donde no hay arrastre ni teclado. Cada botón mide 48 × 48 px;
 * mantenerlo apretado repite (tras 400 ms, cada 150 ms). El interruptor cambia el paso de 0,5 mm a 5 mm.
 */
defineProps<{ deshabilitado: boolean }>();
const emit = defineEmits<{ mover: [dxMm: number, dyMm: number] }>();
const pasosGrandes = ref(false);

const FLECHAS = [
  { clave: 'arriba', texto: 'arriba', icono: ArrowUp, x: 0, y: -1, lugar: 'col-start-2 row-start-1' },
  { clave: 'izquierda', texto: 'a la izquierda', icono: ArrowLeft, x: -1, y: 0, lugar: 'col-start-1 row-start-2' },
  { clave: 'derecha', texto: 'a la derecha', icono: ArrowRight, x: 1, y: 0, lugar: 'col-start-3 row-start-2' },
  { clave: 'abajo', texto: 'abajo', icono: ArrowDown, x: 0, y: 1, lugar: 'col-start-2 row-start-3' },
];
type Flecha = (typeof FLECHAS)[number];

const repetidores = new Set<{ detener: () => void }>();
function alApretar(flecha: Flecha): void {
  const paso = pasoDeLaCruz(pasosGrandes.value);
  const repetidor = crearRepetidor(() => emit('mover', flecha.x * paso, flecha.y * paso));
  repetidores.add(repetidor);
  repetidor.iniciar();
}
function alSoltar(): void {
  repetidores.forEach((repetidor) => repetidor.detener());
  repetidores.clear();
}
/** Con teclado (`Enter` o espacio) no hay `pointerdown`: el clic llega con `detail` 0 y mueve una vez. */
function alActivar(evento: MouseEvent, flecha: Flecha): void {
  if (evento.detail !== 0) return;
  const paso = pasoDeLaCruz(pasosGrandes.value);
  emit('mover', flecha.x * paso, flecha.y * paso);
}
onBeforeUnmount(alSoltar);
</script>

<template>
  <div class="space-y-3" role="group" aria-label="Mover el campo con flechas">
    <div class="mx-auto grid w-fit grid-cols-3 grid-rows-3 gap-1">
      <button
        v-for="flecha in FLECHAS"
        :key="flecha.clave"
        type="button"
        class="flex size-12 touch-manipulation items-center justify-center rounded-xl bg-white text-tierra-800 ring-1 ring-tierra-300 select-none hover:bg-tierra-100 focus-visible:outline-2 focus-visible:outline-campo-500 active:bg-tierra-200 disabled:opacity-50 dark:bg-tierra-800 dark:text-tierra-100 dark:ring-tierra-600"
        :class="flecha.lugar"
        :disabled="deshabilitado"
        :aria-label="`Mover ${pasosGrandes ? 5 : 0.5} mm ${flecha.texto}`"
        @pointerdown="alApretar(flecha)"
        @pointerup="alSoltar"
        @pointerleave="alSoltar"
        @pointercancel="alSoltar"
        @contextmenu.prevent
        @click="alActivar($event, flecha)"
      >
        <component :is="flecha.icono" class="size-6" aria-hidden="true" />
      </button>
    </div>
    <CampoInterruptor v-model="pasosGrandes" etiqueta="Pasos de 5 mm" descripcion="Apagado, cada toque mueve 0,5 mm." />
  </div>
</template>
