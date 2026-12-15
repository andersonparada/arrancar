<script setup lang="ts">
import { FileCheck, Pencil, Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { textoDelConcepto } from '../../composables/puestos/detalles-de-puesto';
import {
  detallesDeLaCondicion,
  periodoDeLaCondicion,
  type NombresDeReferencia,
} from '../../composables/trabajadores/detalles-de-trabajador';
import type { Condicion } from '../../servicios/trabajadores.api';

/** Una condición de pago con sus datos y conceptos. Solo la última de la relación se puede corregir o eliminar. */
defineProps<{
  condicion: Condicion;
  nombres: NombresDeReferencia;
  verMontos: boolean;
  /** Forma de cálculo de cada concepto (por su id), para mostrar «%» o precios por unidad. */
  formas: Record<string, string>;
  editable: boolean;
  /** Puede anotar el envío de esta modificación a la DGT (solo en contratos escritos). */
  puedeAnotarEnvio?: boolean;
}>();
defineEmits<{ corregir: []; eliminar: []; anotarEnvio: [] }>();
</script>

<template>
  <article class="rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <header class="flex flex-wrap items-center justify-between gap-2">
      <div class="flex flex-wrap items-center gap-2">
        <h4 class="text-sm font-semibold">{{ periodoDeLaCondicion(condicion) }}</h4>
        <InsigniaBase v-if="condicion.ajustada" tono="trigo">Ajustada</InsigniaBase>
        <InsigniaBase v-else tono="campo">Igual al puesto</InsigniaBase>
      </div>
      <div v-if="editable || puedeAnotarEnvio" class="flex gap-1">
        <BotonBase v-if="puedeAnotarEnvio" variante="fantasma" pequeno :icono="FileCheck" @click="$emit('anotarEnvio')">
          Envío a la DGT
        </BotonBase>
        <template v-if="editable">
          <BotonBase variante="fantasma" pequeno :icono="Pencil" @click="$emit('corregir')">Corregir</BotonBase>
          <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="$emit('eliminar')">Eliminar</BotonBase>
        </template>
      </div>
    </header>
    <dl class="mt-2 grid grid-cols-1 gap-x-6 gap-y-2 text-sm sm:grid-cols-2 lg:grid-cols-3">
      <div
        v-for="detalle in detallesDeLaCondicion(condicion, nombres, verMontos)"
        :key="detalle.etiqueta"
        class="min-w-0"
      >
        <dt class="text-xs text-tierra-500">{{ detalle.etiqueta }}</dt>
        <dd class="break-words">{{ detalle.valor }}</dd>
      </div>
    </dl>
    <ul
      v-if="condicion.conceptos.length"
      class="mt-2 space-y-1 border-t border-tierra-100 pt-2 text-sm dark:border-tierra-700"
      aria-label="Conceptos"
    >
      <li
        v-for="concepto in condicion.conceptos"
        :key="concepto.conceptoId"
        class="flex flex-col sm:flex-row sm:justify-between"
      >
        <span>
          {{ concepto.nombre }}
          <InsigniaBase v-if="!concepto.delPuesto" tono="tierra">Propio</InsigniaBase>
        </span>
        <span v-if="verMontos" class="text-tierra-600 dark:text-tierra-300">
          {{ textoDelConcepto({ ...concepto, formaDeCalculo: formas[concepto.conceptoId] }) }}
        </span>
      </li>
    </ul>
  </article>
</template>
