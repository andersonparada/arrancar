<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { sePuedeCastigar } from '../../composables/castigos/edicion-de-castigo';
import { tituloDeCastigo } from '../../composables/castigos/fichas-de-castigo';
import type { CastigosDelDocumento } from '../../composables/castigos/usar-castigos-del-documento';
import type { DocumentoPorCobrar } from '../../servicios/tipos';
import VentanaDeCastigo from './VentanaDeCastigo.vue';

/** En la ficha de un documento: sus castigos y el botón para castigar lo que todavía debe. */
const props = defineProps<{ delDocumento: CastigosDelDocumento; documento: DocumentoPorCobrar }>();
const { castigos, permisos, castigar } = props.delDocumento;
const puedeCastigar = computed(() => permisos.crear.value && sePuedeCastigar(props.documento));
</script>

<template>
  <section v-if="castigos.length > 0 || puedeCastigar" class="space-y-2" aria-labelledby="castigos">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="castigos" class="text-sm font-semibold">Castigos (deuda incobrable)</h2>
      <BotonBase v-if="puedeCastigar" variante="secundario" pequeno @click="castigar.abrirPara(documento.id)">
        Castigar
      </BotonBase>
    </div>
    <ul v-if="castigos.length > 0" class="space-y-1">
      <li v-for="castigo in castigos" :key="castigo.id" class="flex flex-wrap items-center gap-2 text-sm">
        <RouterLink
          :to="{ name: 'cuentas-por-cobrar.castigos.ficha', params: { id: castigo.id } }"
          class="rounded font-medium text-campo-700 underline focus-visible:ring-2 focus-visible:ring-campo-500 focus-visible:outline-none dark:text-campo-300"
        >
          {{ tituloDeCastigo(castigo) }}
        </RouterLink>
        <span>{{ formatearMonto(castigo.monto) }} · {{ formatearFecha(castigo.fecha) }}</span>
        <InsigniaBase v-if="castigo.estado === 'anulado'" tono="rojo">Anulado</InsigniaBase>
      </li>
    </ul>
    <VentanaDeCastigo :castigar="castigar" />
  </section>
</template>
