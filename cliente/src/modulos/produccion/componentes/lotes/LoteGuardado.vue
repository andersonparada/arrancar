<script setup lang="ts">
import { CircleCheck, TriangleAlert } from 'lucide-vue-next';
import { computed } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { faltaAprobar, fraseDeLoQueSalio, textoDeLoPerdido } from '../../composables/lotes/textos-de-lote';
import type { Lote } from '../../servicios/lotes.api';

/** Lo que acaba de quedar anotado, con sus avisos. */
const props = defineProps<{ lote: Lote; avisos: string[]; puedeVer: boolean }>();
const emit = defineEmits<{ otro: []; ver: []; aprobar: [ajusteId: string] }>();
const sesion = usarSesion();
const apruebaLaSuya =
  sesion.puede('inventarios.ajustes.aprobar') && sesion.config('inventarios.ajustes.puede_aprobar_lo_propio', false);
const porAprobar = computed(() =>
  apruebaLaSuya && sesion.puede('inventarios.ajustes.ver') ? faltaAprobar(props.lote) : undefined,
);
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div class="flex items-start gap-3" role="status">
      <CircleCheck class="size-6 shrink-0 text-campo-600" aria-hidden="true" />
      <div>
        <h2 class="font-semibold">Lote n.º {{ lote.numero }} guardado</h2>
        <p class="text-sm">{{ lote.recetaNombre }}: {{ fraseDeLoQueSalio(lote) }}.</p>
        <p v-if="lote.perdidas.length" class="text-sm">
          {{ textoDeLoPerdido(lote, apruebaLaSuya, fraseDeLoQueSalio(lote) !== 'no salió nada') }}
        </p>
      </div>
    </div>
    <p v-for="aviso in avisos" :key="aviso" class="flex items-start gap-2 text-sm">
      <TriangleAlert class="size-4 shrink-0 text-trigo-500" aria-hidden="true" />
      {{ aviso }}
    </p>
    <div class="flex flex-col gap-2 sm:flex-row">
      <BotonBase v-if="porAprobar" @click="emit('aprobar', porAprobar.ajusteId)">Aprobar ahora</BotonBase>
      <BotonBase :variante="porAprobar ? 'secundario' : 'primario'" @click="emit('otro')">Anotar otro</BotonBase>
      <BotonBase v-if="puedeVer" variante="secundario" @click="emit('ver')">Ver el lote</BotonBase>
    </div>
  </TarjetaBase>
</template>
