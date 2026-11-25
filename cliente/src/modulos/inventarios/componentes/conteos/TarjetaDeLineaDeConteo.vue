<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { sinCerosFinales } from '../../composables/compartido/cantidades';
import type { LineaDeConteo } from '../../servicios/conteos.api';

/**
 * Una línea del conteo. Mientras se cuenta no muestra lo que «debería haber» (se cuenta a ciegas, sin sesgo); al
 * terminar, muestra esperado, contado y diferencia.
 */
const props = defineProps<{ linea: LineaDeConteo; enCurso: boolean; puedeContar: boolean }>();
const emit = defineEmits<{ contar: [linea: LineaDeConteo] }>();
const cifra = (valor: string | null): string => (valor === null ? '—' : sinCerosFinales(valor) || '0');
const tono = () => {
  if (props.linea.diferencia === null || !/[1-9]/.test(props.linea.diferencia)) return 'campo';
  return props.linea.diferencia.startsWith('-') ? 'rojo' : 'trigo';
};
const etiquetaDeDiferencia = () => (tono() === 'campo' ? 'Cuadra' : tono() === 'rojo' ? 'Falta' : 'Sobra');
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="flex items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold break-words">{{ linea.articuloNombre }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ linea.articuloCodigo }}<template v-if="linea.loteCodigo"> · lote {{ linea.loteCodigo }}</template>
        </p>
      </div>
      <InsigniaBase v-if="enCurso" :tono="linea.contado === null ? 'tierra' : 'campo'">
        {{ linea.contado === null ? 'Sin contar' : 'Contado' }}
      </InsigniaBase>
      <InsigniaBase v-else-if="linea.diferencia !== null" :tono="tono()">{{ etiquetaDeDiferencia() }}</InsigniaBase>
    </div>
    <dl class="grid grid-cols-2 gap-2 text-sm" :class="enCurso ? '' : 'sm:grid-cols-3'">
      <div v-if="!enCurso">
        <dt class="text-xs text-tierra-500">Esperado</dt>
        <dd class="tabular-nums">{{ cifra(linea.existenciaAlCerrar ?? linea.existenciaTeorica) }}</dd>
      </div>
      <div>
        <dt class="text-xs text-tierra-500">Contado ({{ linea.unidadBaseNombre }})</dt>
        <dd class="tabular-nums">{{ cifra(linea.contado) }}</dd>
      </div>
      <div v-if="!enCurso">
        <dt class="text-xs text-tierra-500">Diferencia</dt>
        <dd class="tabular-nums">{{ cifra(linea.diferencia) }}</dd>
      </div>
    </dl>
    <BotonBase
      v-if="enCurso && puedeContar"
      variante="secundario"
      class="w-full print:hidden"
      @click="emit('contar', linea)"
    >
      {{ linea.contado === null ? 'Contar' : 'Volver a contar' }}
    </BotonBase>
  </TarjetaBase>
</template>
