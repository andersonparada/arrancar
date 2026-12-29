<script setup lang="ts">
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { X } from 'lucide-vue-next';
import { usarAvisos } from '../almacenes/avisos';
import { debeAtraparTab, destinoDeTab, SELECTOR_ENFOCABLE, soloEnfocables } from '../utilidades/foco';
import { pilaDeVentanas } from '../utilidades/pila-de-ventanas';
import { marcarSaliendo } from '../utilidades/ventana-saliente';

const props = defineProps<{
  abierta: boolean;
  titulo: string;
  ancha?: boolean;
  encima?: boolean | 'maxima';
  /** Al abrir, el foco entra al título en vez del primer control (ventanas de solo lectura). */
  enfocarTitulo?: boolean;
}>();
const emit = defineEmits<{ cerrar: [] }>();
const contenido = ref<HTMLElement | null>(null);
const ventana = ref<HTMLElement | null>(null);
const encabezado = ref<HTMLElement | null>(null);
let anterior: HTMLElement | null = null;
const identidad = Symbol('ventana');

function focoPermiteAtrapar(): boolean {
  const activo = document.activeElement;
  return debeAtraparTab(ventana.value?.contains(activo) ?? false, activo === document.body || activo === null);
}

function atraparTab(evento: KeyboardEvent): void {
  if (!focoPermiteAtrapar()) return;
  const enfocables = soloEnfocables(Array.from(ventana.value?.querySelectorAll<HTMLElement>(SELECTOR_ENFOCABLE) ?? []));
  const indice = enfocables.indexOf(document.activeElement as HTMLElement);
  const destino = destinoDeTab(enfocables.length, indice, evento.shiftKey);
  if (destino === null) return;
  evento.preventDefault();
  enfocables[destino]?.focus();
}

/**
 * Cada botón de una ventana es un intento nuevo: los errores del anterior ya no valen y, apilados, la tapan. Vale para todas
 * las ventanas, usen o no `usarFormulario`; corre antes que lo que haga el botón, así su error sí se ve.
 */
function alPulsarEnLaVentana(evento: MouseEvent): void {
  if ((evento.target as Element).closest('button')) usarAvisos().cerrarErrores();
}

function alPresionarTecla(evento: KeyboardEvent): void {
  if (!pilaDeVentanas.esLaDeEncima(identidad)) return;
  if (evento.key === 'Escape') emit('cerrar');
  else if (evento.key === 'Tab') atraparTab(evento);
}

function enfocarAlAbrir(): void {
  if (props.enfocarTitulo) encabezado.value?.focus();
  else contenido.value?.querySelector<HTMLElement>('input:not([type=hidden]), select, textarea, button')?.focus();
}

watch(
  () => props.abierta,
  async (abierta) => {
    document.body.style.overflow = abierta ? 'hidden' : '';
    if (abierta) {
      anterior = document.activeElement as HTMLElement | null;
      pilaDeVentanas.abrir(identidad);
      document.addEventListener('keydown', alPresionarTecla);
      await nextTick();
      enfocarAlAbrir();
    } else {
      pilaDeVentanas.cerrar(identidad);
      document.removeEventListener('keydown', alPresionarTecla);
      anterior?.focus?.();
      anterior = null;
    }
  },
  { immediate: true },
);

onBeforeUnmount(() => {
  document.body.style.overflow = '';
  pilaDeVentanas.cerrar(identidad);
  document.removeEventListener('keydown', alPresionarTecla);
  anterior?.focus?.();
  anterior = null;
});
</script>

<template>
  <Teleport to="body">
    <Transition
      enter-from-class="opacity-0"
      leave-to-class="opacity-0"
      enter-active-class="transition-opacity duration-150"
      leave-active-class="transition-opacity duration-150"
      @before-leave="marcarSaliendo"
    >
      <div
        v-if="abierta"
        class="fixed inset-0 flex items-end justify-center bg-tierra-900/50 sm:items-center sm:p-4"
        :class="encima === 'maxima' ? 'z-[70]' : encima ? 'z-[60]' : 'z-40'"
        @click.self="emit('cerrar')"
      >
        <section
          ref="ventana"
          role="dialog"
          aria-modal="true"
          :aria-label="titulo"
          class="flex max-h-[92dvh] w-full flex-col rounded-t-2xl bg-white shadow-xl sm:rounded-2xl dark:bg-tierra-900 dark:ring-1 dark:ring-tierra-700"
          :class="ancha ? 'sm:max-w-3xl' : 'sm:max-w-lg'"
          @click.capture="alPulsarEnLaVentana"
        >
          <header class="flex items-center justify-between border-b border-tierra-100 px-5 py-4 dark:border-tierra-800">
            <h2 ref="encabezado" tabindex="-1" class="text-lg font-semibold outline-none">{{ titulo }}</h2>
            <button
              type="button"
              class="rounded-lg p-1.5 text-tierra-500 hover:bg-tierra-100 dark:hover:bg-tierra-800"
              aria-label="Cerrar"
              @click="emit('cerrar')"
            >
              <X class="size-5" />
            </button>
          </header>
          <div ref="contenido" class="overflow-y-auto px-5 py-4">
            <slot />
          </div>
          <footer
            v-if="$slots.pie"
            class="flex flex-col-reverse gap-2 border-t border-tierra-100 px-5 py-4 pb-[max(1rem,env(safe-area-inset-bottom))] sm:flex-row sm:justify-end dark:border-tierra-800"
          >
            <slot name="pie" />
          </footer>
        </section>
      </div>
    </Transition>
  </Teleport>
</template>
