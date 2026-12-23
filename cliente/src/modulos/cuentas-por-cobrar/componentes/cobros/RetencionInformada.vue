<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import type { EdicionDeCobro } from '../../composables/cobros/edicion-de-cobro';
import type { RetencionPorDescontar } from '../../servicios/tipos-de-cobros';

/** Una retención ya registrada: se marca para descontarla y, si es de un saldo inicial, se dice de qué documento es. */
defineProps<{ retencion: RetencionPorDescontar; documentos: { valor: string | null; texto: string }[] }>();
const edicion = defineModel<EdicionDeCobro>({ required: true });
</script>

<template>
  <div class="space-y-2">
    <label class="flex items-start gap-3 text-sm">
      <input
        v-model="edicion.retencionesElegidas"
        type="checkbox"
        class="mt-0.5 size-5 accent-campo-700"
        :value="retencion.id"
      />
      <span>
        {{ retencion.nombreDeLaRegla }} · <strong>{{ formatearMonto(retencion.monto) }}</strong>
        <template v-if="retencion.referenciaDeSaldoInicial">
          · documento {{ retencion.referenciaDeSaldoInicial }} (saldo inicial)
        </template>
      </span>
    </label>
    <CampoSelector
      v-if="!retencion.documentoId && edicion.retencionesElegidas.includes(retencion.id)"
      :model-value="edicion.cargosDeRetencion[retencion.id] ?? null"
      etiqueta="¿De qué documento es esta retención?"
      :opciones="documentos"
      requerido
      @update:model-value="edicion.cargosDeRetencion[retencion.id] = $event ?? null"
    />
  </div>
</template>
