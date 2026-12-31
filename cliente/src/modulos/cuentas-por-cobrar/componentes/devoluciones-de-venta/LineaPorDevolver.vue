<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeCantidad } from '@/modulos/core/utilidades/cifra-escrita';
import { centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearCantidadDeInventario, formatearMonto } from '@/modulos/core/utilidades/formato';
import {
  cantidadDe,
  comoCantidad,
  componentesDe,
  montoDeLaParte,
  parteDelComponente,
  pideLotes,
} from '../../composables/devoluciones-de-venta/cuentas-de-devolucion';
import type { EdicionDeLaDevolucion } from '../../composables/devoluciones-de-venta/edicion-de-devolucion-de-venta';
import type { DatosParaDevolver, LineaParaDevolver } from '../../servicios/devoluciones-de-venta.api';
import { preguntasDeLaLinea } from '../../composables/devoluciones-de-venta/lo-hecho-al-momento';
import LotesQueVuelven from './LotesQueVuelven.vue';
import PreguntaDeLoHecho from './PreguntaDeLoHecho.vue';

const props = defineProps<{ datos: DatosParaDevolver; linea: LineaParaDevolver; errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeLaDevolucion>({ required: true });
const cantidad = computed(() => cantidadDe(props.linea, edicion.value) ?? 0);
const agotada = computed(() => Number(props.linea.porDevolver) <= 0);
const bloqueada = computed(() => agotada.value || props.linea.porDescargar);
const porLotes = computed(() =>
  componentesDe(props.datos, props.linea).filter((componente) => pideLotes(componente) && cantidad.value > 0),
);
const preguntas = computed(() => preguntasDeLaLinea(props.datos, props.linea, edicion.value));
const excedida = computed(() =>
  props.datos.certificador && cantidad.value > Number(props.linea.porDevolver)
    ? `Solo quedan ${formatearCantidadDeInventario(props.linea.porDevolver)} por devolver.`
    : undefined,
);
const escribir = (valor: string | null | undefined) => {
  edicion.value.cantidades = { ...edicion.value.cantidades, [props.linea.lineaId]: valor ?? '' };
};
</script>

<template>
  <div class="space-y-2">
    <div class="flex items-start justify-between gap-3">
      <div class="min-w-0">
        <p class="font-medium break-words">{{ linea.descripcion }}</p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          Vendido {{ formatearCantidadDeInventario(linea.vendida) }} por {{ formatearMonto(linea.total) }}
          <template v-if="Number(linea.devuelta) > 0">
            · ya volvió {{ formatearCantidadDeInventario(linea.devuelta) }}
          </template>
        </p>
      </div>
      <p v-if="cantidad > 0" class="shrink-0 font-semibold tabular-nums" aria-live="polite">
        {{ formatearMonto(centavosATexto(montoDeLaParte(linea, cantidad))) }}
      </p>
    </div>
    <p v-if="bloqueada" class="text-sm text-amber-800 dark:text-amber-200">
      {{ agotada ? 'Ya volvió todo.' : 'Está por descargar del inventario: descárguela primero.' }}
    </p>
    <LotesQueVuelven v-else-if="pideLotes(linea)" v-model="edicion.lotes" :linea="linea" :errores="errores" />
    <div v-else class="flex items-end gap-2">
      <div class="min-w-0 flex-1 sm:max-w-56">
        <CampoTexto
          :model-value="edicion.cantidades[linea.lineaId] ?? ''"
          :etiqueta="`Vuelve de ${linea.descripcion} (quedan ${formatearCantidadDeInventario(linea.porDevolver)})`"
          tipo="number"
          paso="any"
          modo-de-entrada="decimal"
          :revisar="errorDeCantidad"
          :error="errores[`linea:${linea.lineaId}`] ?? excedida"
          @update:model-value="escribir"
        />
      </div>
      <BotonBase variante="secundario" :aria-label="`Todo ${linea.descripcion}`" @click="escribir(linea.porDevolver)">
        Todo
      </BotonBase>
    </div>
    <p
      v-if="pideLotes(linea) && errores[`linea:${linea.lineaId}`]"
      class="text-sm text-red-700 dark:text-red-400"
      role="alert"
    >
      {{ errores[`linea:${linea.lineaId}`] }}
    </p>
    <PreguntaDeLoHecho
      v-for="pregunta in preguntas"
      :key="pregunta.lineaId"
      v-model="edicion.destinos"
      :linea="pregunta"
      :error="errores[`destino:${pregunta.lineaId}`]"
    />
    <div v-for="componente in porLotes" :key="componente.lineaId" class="space-y-1 pl-3">
      <p class="text-sm">
        {{ componente.descripcion }}: vuelven
        {{ formatearCantidadDeInventario(comoCantidad(parteDelComponente(linea, componente, cantidad))) }}
      </p>
      <LotesQueVuelven v-model="edicion.lotes" :linea="componente" :errores="errores" />
      <p v-if="errores[`linea:${componente.lineaId}`]" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ errores[`linea:${componente.lineaId}`] }}
      </p>
    </div>
  </div>
</template>
