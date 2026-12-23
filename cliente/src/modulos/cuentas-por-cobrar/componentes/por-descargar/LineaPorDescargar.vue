<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearCantidadDeInventario, formatearFecha } from '@/modulos/core/utilidades/formato';
import {
  alcanzaHoy,
  impedimento,
  lotesAElegir,
  loteVencidoDe,
  textoDeExistencia,
} from '../../composables/por-descargar/logica-por-descargar';
import type { LineaPorDescargar } from '../../servicios/por-descargar.api';

/** Una línea vendida sin existencia: se marca, se elige el lote y se ve por qué no salió. */
const props = defineProps<{
  linea: LineaPorDescargar;
  autoriza: boolean;
  seleccionable: boolean;
  error?: string;
}>();
const lote = defineModel<string | null>('lote', { default: null });
const marcadas = defineModel<string[]>('marcadas', { default: () => [] });

const falta = computed(() => (props.seleccionable ? impedimento(props.linea, lote.value) : null));
const vencido = computed(() => loteVencidoDe(props.linea, lote.value));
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
      <p class="text-sm" :class="alcanzaHoy(linea) ? '' : 'text-amber-800 dark:text-amber-300'">
        {{ textoDeExistencia(linea) }}{{ linea.bodega ? ` en ${linea.bodega.nombre}` : '' }}
      </p>
      <CampoSelector
        v-if="linea.manejaLotes && linea.lotes.length > 0"
        v-model="lote"
        :etiqueta="`Lote de ${linea.descripcion}`"
        :opciones="lotesAElegir(linea, autoriza)"
        requerido
      />
      <p v-if="falta" class="text-sm text-amber-800 dark:text-amber-300">{{ falta }}</p>
      <p v-else-if="vencido" class="text-sm text-amber-800 dark:text-amber-300">
        Lote vencido a la fecha de la salida: pedirá la autorización de otra persona.
      </p>
    </template>
    <p v-if="error" role="alert" class="text-sm text-red-700 dark:text-red-400">{{ error }}</p>
  </TarjetaBase>
</template>
