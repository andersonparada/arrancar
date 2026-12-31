<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import { alcanzaHoy, impedimento, textoDeExistencia } from '../../composables/por-descargar/logica-por-descargar';
import { vencidosDe, type Reparto } from '../../composables/por-descargar/reparto-de-lotes';
import type { CambioDeIngrediente, LineaPorDescargar } from '../../servicios/por-descargar.api';
import IngredientesPorDescargar from './IngredientesPorDescargar.vue';
import RepartoDeLotes from './RepartoDeLotes.vue';

/** Una línea vendida sin existencia: se marca, se reparte entre los lotes y se ve por qué no salió. */
const props = defineProps<{
  linea: LineaPorDescargar;
  autoriza: boolean;
  seleccionable: boolean;
  error?: string;
  cambiando?: boolean;
}>();
defineEmits<{ cambiar: [lineaId: string, cambio: CambioDeIngrediente] }>();
const reparto = defineModel<Reparto>('reparto', { default: () => ({}) });
const marcadas = defineModel<string[]>('marcadas', { default: () => [] });

const falta = computed(() => (props.seleccionable ? impedimento(props.linea, reparto.value) : null));
const vencido = computed(() => vencidosDe(props.linea, reparto.value).length > 0);
const cantidad = computed(() => formatearCantidadDeInventario(props.linea.cantidad, props.linea.unidad ?? undefined));
</script>

<template>
  <TarjetaBase class="space-y-2">
    <div class="flex items-start gap-3">
      <input
        v-if="seleccionable"
        v-model="marcadas"
        v-permiso="'cuentas-por-cobrar.ventas.descargar-pendientes'"
        type="checkbox"
        :value="linea.lineaId"
        :disabled="!!falta"
        :aria-label="`Marcar ${linea.descripcion} de la venta ${linea.numeroImpreso ?? ''}`"
        class="mt-0.5 size-6 rounded border-tierra-300 text-campo-700 focus:ring-campo-500 disabled:opacity-40"
      />
      <div class="min-w-0 flex-1">
        <p class="break-words font-semibold">{{ cantidad }} · {{ linea.descripcion }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          <RouterLink
            class="font-medium underline"
            :to="{ name: 'cuentas-por-cobrar.venta', params: { ventaId: linea.ventaId } }"
          >
            Venta {{ linea.numeroImpreso ?? 'sin número' }}
          </RouterLink>
          · {{ formatearFecha(linea.fechaDeDescarga) }} · {{ linea.caja }}
        </p>
      </div>
      <InsigniaBase v-if="seleccionable" :tono="linea.dias > 7 ? 'rojo' : 'tierra'">
        {{ linea.dias === 1 ? '1 día' : `${linea.dias} días` }}
      </InsigniaBase>
    </div>
    <template v-if="seleccionable">
      <IngredientesPorDescargar
        v-if="linea.ingredientes?.length"
        :ingredientes="linea.ingredientes"
        :bodega="linea.bodega?.nombre"
        :cambiando="cambiando"
        @cambiar="$emit('cambiar', linea.lineaId, $event)"
      />
      <p v-else class="text-sm" :class="alcanzaHoy(linea) ? '' : 'text-amber-800 dark:text-amber-300'">
        {{ textoDeExistencia(linea) }}{{ linea.bodega ? ` en ${linea.bodega.nombre}` : '' }}
      </p>
      <RepartoDeLotes
        v-if="!linea.ingredientes && linea.manejaLotes && linea.lotes.length > 0"
        v-model="reparto"
        :linea="linea"
        :autoriza="autoriza"
      />
      <p v-if="falta" class="text-sm text-amber-800 dark:text-amber-300">{{ falta }}</p>
      <p v-else-if="vencido" class="text-sm text-amber-800 dark:text-amber-300">
        Lote vencido a la fecha de la salida: pedirá la autorización de otra persona.
      </p>
    </template>
    <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </TarjetaBase>
</template>
