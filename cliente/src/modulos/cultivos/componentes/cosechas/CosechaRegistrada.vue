<script setup lang="ts">
import { CheckCircle2, Copy, Tractor, Wheat } from 'lucide-vue-next';
import { onMounted, ref } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  fraseDeParcela,
  medicionDeUnProducto,
  numeroDeCosecha,
  productoEnUnaLinea,
} from '../../composables/cosechas/detalles-de-cosecha';
import { usarPedirParcela } from '../../composables/cosechas/usar-pedir-parcela';
import type { Cosecha } from '../../servicios/cosechas.api';

/** Lo que se ve al guardar: el número, lo que entró a la bodega, los avisos del servidor y qué hacer ahora. */
defineProps<{ cosecha: Cosecha }>();
const pedirParcela = usarPedirParcela();
const emit = defineEmits<{ otraIgual: []; irALaLista: []; volverACampo: [] }>();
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
          Cosecha {{ numeroDeCosecha(cosecha) }} registrada
        </h2>
        <p v-if="fraseDeParcela(cosecha, pedirParcela())" class="text-sm font-medium">
          {{ fraseDeParcela(cosecha, pedirParcela()) }}
        </p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Entró a {{ cosecha.bodegaNombre }} desde {{ cosecha.cicloCodigo
          }}<template v-if="cosecha.costoTotal !== null"
            >; costo provisional {{ formatearMonto(cosecha.costoTotal) }}</template
          >.
        </p>
      </div>
    </div>
    <ul class="space-y-1 text-sm" aria-label="Productos cosechados">
      <li v-for="renglon in cosecha.renglones" :key="renglon.id">
        {{ productoEnUnaLinea(renglon) }}
        <span class="text-tierra-500">· {{ medicionDeUnProducto(renglon) }}</span>
      </li>
    </ul>
    <ul v-if="cosecha.avisos.length" class="space-y-2" aria-label="Avisos de la cosecha">
      <li
        v-for="aviso in cosecha.avisos"
        :key="aviso.codigo"
        class="rounded-lg bg-amber-50 p-3 text-sm text-amber-900 dark:bg-amber-950 dark:text-amber-200"
      >
        {{ aviso.mensaje }}
      </li>
    </ul>
    <div class="flex flex-wrap gap-2">
      <BotonBase :icono="Copy" @click="emit('otraIgual')">Otra igual</BotonBase>
      <BotonBase variante="secundario" :icono="Tractor" @click="emit('volverACampo')">Volver a Campo</BotonBase>
      <BotonBase v-permiso="'cultivos.cosechas.ver'" variante="secundario" :icono="Wheat" @click="emit('irALaLista')"
        >Ver las cosechas</BotonBase
      >
    </div>
  </TarjetaBase>
</template>
