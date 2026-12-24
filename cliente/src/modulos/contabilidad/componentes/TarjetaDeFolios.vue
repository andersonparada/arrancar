<script setup lang="ts">
import { computed } from 'vue';
import { Pencil } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidad } from '@/modulos/core/utilidades/formato';
import type { FoliosDelLibro } from '../servicios/impresiones.api';

/** El siguiente folio de un libro y su habilitación ante la SAT. */
const props = defineProps<{ folios: FoliosDelLibro }>();
const emit = defineEmits<{ editar: [] }>();
const habilitacion = computed(() => props.folios.habilitacion);
</script>

<template>
  <TarjetaBase class="flex flex-col gap-3">
    <div class="flex items-start justify-between gap-2">
      <p class="font-semibold">{{ folios.nombreDelLibro }}</p>
      <InsigniaBase v-if="folios.aviso" tono="trigo">Pocos folios</InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
      <div>
        <dt class="text-xs text-tierra-500">Siguiente folio</dt>
        <dd class="text-lg font-semibold">{{ formatearCantidad(folios.siguienteFolio, undefined, 0) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Folios que quedan</dt>
        <dd class="text-lg font-semibold">
          {{ folios.foliosRestantes === null ? '—' : formatearCantidad(folios.foliosRestantes, undefined, 0) }}
        </dd>
      </div>
      <div class="col-span-2 min-w-0">
        <dt class="text-xs text-tierra-500">Habilitación</dt>
        <dd v-if="habilitacion" class="wrap-break-word">
          {{ habilitacion.resolucion }}: folios {{ habilitacion.folioDesde }} a {{ habilitacion.folioHasta }}
        </dd>
        <dd v-else class="text-tierra-600 dark:text-tierra-300">
          Sin anotar en el programa: no se revisa que los folios alcancen.
        </dd>
      </div>
    </dl>
    <p v-if="folios.aviso" class="text-sm text-tierra-700 dark:text-trigo-300">{{ folios.aviso }}</p>
    <div class="mt-auto flex justify-end">
      <span v-permiso="'contabilidad.impresiones.imprimir'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="Pencil" @click="emit('editar')">
          {{ habilitacion ? 'Cambiar habilitación' : 'Registrar habilitación' }}
        </BotonBase>
      </span>
    </div>
  </TarjetaBase>
</template>
