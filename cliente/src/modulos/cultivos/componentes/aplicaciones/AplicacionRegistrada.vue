<script setup lang="ts">
import { CheckCircle2, Copy, Sprout } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad, formatearMonto } from '@/modulos/core/utilidades/formato';
import { numeroDeAplicacion } from '../../composables/aplicaciones/detalles-de-aplicacion';
import type { Aplicacion } from '../../servicios/aplicaciones.api';

/** Lo que se ve al guardar: el número, lo que salió de la bodega, los avisos y qué hacer ahora. */
defineProps<{ aplicacion: Aplicacion }>();
const emit = defineEmits<{ otraIgual: []; irAlCampo: [] }>();
const encabezado = ref<HTMLElement | null>(null);

/** El foco pasa al aviso para que el lector de pantalla lo lea y el teclado siga desde ahí. */
onMounted(() => encabezado.value?.focus());
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex items-start gap-3">
      <CheckCircle2 class="mt-0.5 size-6 shrink-0 text-campo-700 dark:text-campo-400" aria-hidden="true" />
      <div>
        <h2 ref="encabezado" tabindex="-1" class="text-lg font-semibold outline-none" role="status">
          Aplicación {{ numeroDeAplicacion(aplicacion) }} registrada
        </h2>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Salió de {{ aplicacion.bodegaNombre }} para {{ aplicacion.cicloCodigo
          }}<template v-if="aplicacion.costoTotal !== null"
            >; costo {{ formatearMonto(aplicacion.costoTotal) }}</template
          >.
        </p>
      </div>
    </div>
    <ul class="space-y-1 text-sm" aria-label="Insumos aplicados">
      <li v-for="renglon in aplicacion.renglones" :key="renglon.id">
        {{ renglon.articuloNombre }}: {{ formatearCantidad(renglon.cantidad) }}
      </li>
    </ul>
    <ul v-if="aplicacion.avisos.length" class="space-y-2" aria-label="Avisos de la aplicación">
      <li
        v-for="aviso in aplicacion.avisos"
        :key="aviso.mensaje"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        {{ aviso.mensaje }}
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <BotonBase :icono="Copy" @click="emit('otraIgual')">Otra igual</BotonBase>
      <BotonBase variante="secundario" :icono="Sprout" @click="emit('irAlCampo')">Volver al campo</BotonBase>
    </div>
  </TarjetaBase>
</template>
