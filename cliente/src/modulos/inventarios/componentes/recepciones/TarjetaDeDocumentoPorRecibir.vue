<script setup lang="ts">
import { computed } from 'vue';
import { FileCheck2, PackageMinus } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { esNotaDeCredito, type DocumentoPorRecibir } from '../../composables/recepciones/agrupar-lineas';
import {
  esResto,
  notaSeAplica,
  notasDeLaLinea,
  textoDelBotonDeDescarte,
} from '../../composables/recepciones/notas-de-la-linea';
import { documentoMarcado, recibiblesDe } from '../../composables/recepciones/seleccion-de-lineas';
import type { LineaPorRecibir } from '../../servicios/recepciones.api';

/**
 * Un documento del libro con sus líneas por recibir. Las de una factura se marcan para recibirlas juntas; las de una
 * nota de crédito se aplican respondiendo qué cubre la nota.
 */
const props = defineProps<{
  documento: DocumentoPorRecibir;
  seleccion: string[];
  /** El proveedor tiene algo anotado sin factura. */
  yaHabiaLlegado?: boolean;
}>();
const emit = defineEmits<{
  alternar: [id: string];
  marcarTodo: [marcar: boolean];
  descartar: [linea: LineaPorRecibir];
  descartarResto: [linea: LineaPorRecibir];
  aplicar: [linea: LineaPorRecibir];
}>();

const esNota = computed(() => props.documento.tipoDeDocumento === 'nota_de_credito');
const marcado = computed(() => documentoMarcado(props.seleccion, props.documento));
const hayRecibibles = computed(() => recibiblesDe(props.documento).length > 0);
</script>

<template>
  <TarjetaBase class="space-y-3">
    <div class="flex flex-wrap items-start justify-between gap-2">
      <div class="min-w-0">
        <p class="font-semibold">
          {{ documento.documento }}
          <InsigniaBase v-if="esNota" tono="trigo">Nota de crédito</InsigniaBase>
        </p>
        <p class="text-sm text-tierra-600 dark:text-tierra-300">
          {{ documento.proveedorNombre }} · {{ formatearFecha(documento.fechaEmision) }}
        </p>
      </div>
      <label
        v-if="hayRecibibles && documento.lineas.length > 1"
        class="flex min-h-11 cursor-pointer items-center gap-2 text-sm"
      >
        <input
          type="checkbox"
          class="size-5 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
          :checked="marcado"
          @change="emit('marcarTodo', !marcado)"
        />
        Marcar todo
      </label>
    </div>
    <p v-if="yaHabiaLlegado && !esNota" class="rounded-lg bg-trigo-300/30 px-3 py-2 text-sm dark:bg-trigo-500/20">
      De este proveedor hay mercadería anotada sin factura.
      <RouterLink
        class="inline-flex min-h-11 items-center font-semibold underline"
        :to="{ name: 'inventarios.por-facturar.ligar', params: { documentoDeCompraId: documento.documentoId } }"
      >
        ¿De qué entrada es?
      </RouterLink>
    </p>
    <ul class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="linea in documento.lineas" :key="linea.lineaId" class="flex flex-wrap items-start gap-3 py-3">
        <input
          v-if="!esNotaDeCredito(linea)"
          type="checkbox"
          class="mt-1 size-5 shrink-0 rounded border-tierra-300 text-campo-700 focus:ring-campo-500"
          :checked="seleccion.includes(linea.lineaId)"
          :aria-label="`Recibir la línea ${linea.numeroDeLinea} de ${documento.documento}`"
          @change="emit('alternar', linea.lineaId)"
        />
        <div class="min-w-0 flex-1 basis-56">
          <p class="font-medium">{{ linea.conceptoNombre }}</p>
          <p v-if="linea.descripcion" class="text-sm text-tierra-600 dark:text-tierra-300">{{ linea.descripcion }}</p>
          <p class="text-sm">
            Costo {{ formatearMonto(linea.costo) }} · {{ esNota ? 'Aplicado' : 'Recibido' }}
            {{ formatearMonto(linea.recibido) }} ·
            <template v-if="Number(linea.descartado) > 0">
              Descartado {{ formatearMonto(linea.descartado) }} ·
            </template>
            <span class="font-medium">Pendiente {{ formatearMonto(linea.pendiente) }}</span>
          </p>
          <p v-if="linea.articuloSugeridoNombre && !esNota" class="text-xs text-tierra-500">
            Artículo sugerido: {{ linea.articuloSugeridoNombre }}
          </p>
          <p
            v-for="nota in notasDeLaLinea(linea)"
            :key="nota"
            role="note"
            class="mt-1 rounded-lg bg-trigo-300/30 px-2 py-1 text-xs dark:bg-trigo-500/20"
          >
            {{ nota }}
          </p>
        </div>
        <div class="flex flex-wrap gap-1">
          <BotonBase
            v-if="notaSeAplica(linea)"
            variante="secundario"
            pequeno
            :icono="FileCheck2"
            @click="emit('aplicar', linea)"
          >
            Aplicar la nota
          </BotonBase>
          <span v-permiso="'inventarios.recepciones.descartar'" class="contents">
            <BotonBase
              variante="fantasma"
              pequeno
              :icono="PackageMinus"
              @click="esResto(linea) ? emit('descartarResto', linea) : emit('descartar', linea)"
            >
              {{ textoDelBotonDeDescarte(linea) }}
            </BotonBase>
          </span>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
