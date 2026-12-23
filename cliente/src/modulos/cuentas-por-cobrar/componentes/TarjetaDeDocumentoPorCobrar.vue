<script setup lang="ts">
import { computed } from 'vue';
import { ChevronRight, ScrollText } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { detallesDeLista, textoDeEstado, tituloDeDocumento, tonoDeEstado } from '../composables/detalles-de-documento';
import type { DocumentoPorCobrar } from '../servicios/tipos';

/**
 * Un documento de la lista: lleva a su ficha. La casilla (para anotar la contraseña en lote) va aparte del enlace,
 * para que marcar no abra la ficha. `motivoSinCasilla` explica por qué una factura no se puede sumar a lo marcado.
 */
const props = defineProps<{
  documento: DocumentoPorCobrar;
  puedeMarcar: boolean;
  marcado: boolean;
  motivoSinCasilla: string | null;
  mostrarCliente: boolean;
  /** Se ofrece «Castigar» en la tarjeta (estado de cuenta). */
  puedeCastigar?: boolean;
}>();
defineEmits<{ alternar: []; castigar: [] }>();
const destino = computed(() => ({
  name: 'cuentas-por-cobrar.documentos.ficha',
  params: { documentoId: props.documento.id },
}));
const estadoDeCuenta = computed(() => ({
  name: 'cuentas-por-cobrar.estado-de-cuenta',
  params: { clienteId: props.documento.clienteId },
}));
</script>

<template>
  <TarjetaBase
    class="flex h-full flex-col gap-2"
    :class="[marcado ? 'ring-2 ring-campo-500' : '', documento.estado !== 'vigente' ? 'opacity-80' : '']"
  >
    <div class="flex items-start gap-3">
      <input
        v-if="puedeMarcar"
        type="checkbox"
        class="mt-1 size-5 shrink-0 rounded border-tierra-300 text-campo-600 focus:ring-campo-500"
        :checked="marcado"
        :aria-label="`Marcar ${tituloDeDocumento(documento)} para anotar la contraseña`"
        @change="$emit('alternar')"
      />
      <RouterLink
        :to="destino"
        class="flex min-w-0 flex-1 flex-col gap-3 rounded-lg focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none"
      >
        <span class="flex items-start justify-between gap-2">
          <span class="min-w-0">
            <span class="block truncate font-semibold">{{ tituloDeDocumento(documento) }}</span>
            <span class="block truncate text-sm text-tierra-600 dark:text-tierra-300">
              {{ documento.clienteNombre }}
            </span>
          </span>
          <ChevronRight class="size-4 shrink-0 text-tierra-400" aria-hidden="true" />
        </span>
        <span class="flex flex-wrap gap-1.5">
          <InsigniaBase :tono="tonoDeEstado(documento.estado)">{{ textoDeEstado(documento.estado) }}</InsigniaBase>
          <InsigniaBase v-if="documento.vencido" tono="rojo">Vencido</InsigniaBase>
          <InsigniaBase v-if="documento.origen === 'saldo_inicial'" tono="tierra">Saldo inicial</InsigniaBase>
          <InsigniaBase v-if="documento.contrasenaDelCliente" tono="trigo">
            Contraseña {{ documento.contrasenaDelCliente }}
          </InsigniaBase>
          <InsigniaBase v-if="documento.clase === 'abono'" tono="campo">A favor del cliente</InsigniaBase>
        </span>
        <dl class="grid grid-cols-2 gap-x-4 gap-y-1.5 text-sm">
          <div v-for="detalle in detallesDeLista(documento)" :key="detalle.etiqueta" class="min-w-0">
            <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
            <dd class="truncate">{{ detalle.valor }}</dd>
          </div>
        </dl>
      </RouterLink>
    </div>
    <BotonBase
      v-if="puedeCastigar"
      variante="fantasma"
      pequeno
      class="self-start"
      :aria-label="`Castigar ${tituloDeDocumento(documento)}`"
      @click="$emit('castigar')"
    >
      Castigar
    </BotonBase>
    <p v-if="motivoSinCasilla" class="text-xs text-tierra-500">{{ motivoSinCasilla }}</p>
    <RouterLink
      v-if="mostrarCliente"
      v-permiso="'cuentas-por-cobrar.documentos.ver'"
      :to="estadoDeCuenta"
      class="inline-flex items-center gap-1.5 self-start rounded text-sm font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
    >
      <ScrollText class="size-4" aria-hidden="true" />
      Estado de cuenta de {{ documento.clienteNombre }}
    </RouterLink>
  </TarjetaBase>
</template>
