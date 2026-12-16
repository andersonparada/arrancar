<script setup lang="ts">
import { Ban, CloudHail } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDePerdida, tituloDePerdida } from '../../composables/perdidas/detalles-de-perdida';
import type { Perdida } from '../../servicios/perdidas.api';

/** Las pérdidas como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras la pérdida siga vigente. */
defineProps<{ perdidas: Perdida[]; cargando: boolean; hayFiltros: boolean }>();
const emit = defineEmits<{ anular: [perdida: Perdida] }>();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!perdidas.length"
    :icono="CloudHail"
    :titulo="hayFiltros ? 'Ninguna pérdida con esos filtros' : 'Todavía no hay pérdidas'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todas.'
        : 'Si el granizo, la sequía o una plaga se llevan parte del cultivo, regístrelo aquí: esa parte del costo del ciclo se da de baja como gasto y queda el respaldo.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="perdida in perdidas" :key="perdida.id">
      <TarjetaDeRegistro
        :titulo="tituloDePerdida(perdida)"
        :detalles="resumenDePerdida(perdida)"
        permiso="cultivos.perdidas.anular"
        :inactivo="false"
        :insignia="perdida.estado === 'anulada' ? 'Anulada' : undefined"
        sin-editar
      >
        <template v-if="perdida.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.perdidas.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', perdida)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
