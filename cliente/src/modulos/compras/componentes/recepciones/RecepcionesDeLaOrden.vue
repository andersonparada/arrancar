<script setup lang="ts">
import { Ban, PackageOpen } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import { cantidad } from '../../composables/ordenes/detalles-de-orden';
import type { Recepcion } from '../../servicios/recepciones.api';

/** `conEntrada`: quien mira puede abrir lo que entró a bodega. */
defineProps<{ recepciones: Recepcion[]; conEntrada: boolean }>();
defineEmits<{ anular: [recepcion: Recepcion] }>();
</script>

<template>
  <TarjetaBase v-if="recepciones.length">
    <h2 class="text-sm font-medium">Lo que ha llegado</h2>
    <ul class="mt-2 divide-y divide-tierra-100 dark:divide-tierra-700">
      <li v-for="recepcion in recepciones" :key="recepcion.id" class="py-2 text-sm">
        <p class="flex flex-wrap items-center gap-2 font-medium">
          {{ formatearFecha(recepcion.fecha) }}
          <span v-if="recepcion.recibio">· recibió {{ recepcion.recibio }}</span>
          <span v-if="recepcion.numeroDeVale">· vale {{ recepcion.numeroDeVale }}</span>
          <InsigniaBase v-if="recepcion.estado === 'anulada'">Anulado</InsigniaBase>
        </p>
        <ul :class="recepcion.estado === 'anulada' ? 'text-tierra-500 line-through' : ''">
          <li v-for="linea in recepcion.lineas" :key="linea.lineaDeOrdenId">
            {{ cantidad(linea.cantidad, linea.unidadNombre ?? undefined) }} · {{ linea.descripcion }}
            <span v-if="Number(linea.cantidadRechazada) > 0">
              (no se aceptaron {{ cantidad(linea.cantidadRechazada) }})
            </span>
          </li>
        </ul>
        <p v-if="recepcion.observaciones" class="wrap-break-word">{{ recepcion.observaciones }}</p>
        <p v-if="recepcion.mismaPersona" class="text-tierra-600 dark:text-tierra-300">La recibió quien la pidió.</p>
        <p v-if="recepcion.motivoDeAnulacion">Se anuló: {{ recepcion.motivoDeAnulacion }}</p>
        <div class="flex flex-wrap gap-2">
          <RouterLink
            v-if="conEntrada && recepcion.documentoDeInventarioId"
            :to="{ name: 'inventarios.por-facturar.ficha', params: { documentoId: recepcion.documentoDeInventarioId } }"
            class="inline-flex items-center gap-1.5 py-2 font-medium underline"
          >
            <PackageOpen class="size-4" aria-hidden="true" /> Ver lo que entró a bodega
          </RouterLink>
          <span v-if="recepcion.estado === 'vigente'" v-permiso="'compras.recepciones.anular'">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="$emit('anular', recepcion)">
              Anular el recibo
            </BotonBase>
          </span>
        </div>
      </li>
    </ul>
  </TarjetaBase>
</template>
