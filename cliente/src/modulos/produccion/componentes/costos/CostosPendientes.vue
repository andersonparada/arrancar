<script setup lang="ts">
import { CircleCheck, RefreshCw } from 'lucide-vue-next';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import {
  COMO_PODER_PONER_AL_DIA,
  fraseDePendientes,
  textoDelCambio,
  tituloDeLoteConCostos,
} from '../../composables/costos/costos-por-poner-al-dia';
import type { LoteConCostosPendientes } from '../../servicios/costos.api';

/** Lo que falta poner al día, con un solo botón para todo. */
defineProps<{
  pendientes: LoteConCostosPendientes[];
  puedeActualizar: boolean;
  faltanBodegas: boolean;
  /** Quien no ve todas las bodegas solo ve los lotes de las suyas. */
  soloAlgunas: boolean;
  poniendo: boolean;
}>();
const emit = defineEmits<{ ponerAlDia: [] }>();
const veLotes = usarSesion().puede('produccion.ordenes.ver');
</script>

<template>
  <p v-if="faltanBodegas && !pendientes.length" class="text-sm" role="note">{{ COMO_PODER_PONER_AL_DIA }}</p>
  <EstadoVacio
    v-if="!pendientes.length"
    :icono="CircleCheck"
    :titulo="soloAlgunas ? 'No hay costos pendientes en sus bodegas' : 'Los costos están al día'"
    descripcion="Si cambia el precio de una compra que ya se usó, el lote aparece aquí."
  />
  <section v-else class="space-y-3" aria-labelledby="pendientes">
    <TarjetaBase class="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <h2 id="pendientes" class="font-semibold">{{ fraseDePendientes(pendientes.length) }}</h2>
      <BotonBase v-if="puedeActualizar" :icono="RefreshCw" :cargando="poniendo" @click="emit('ponerAlDia')">
        Poner al día
      </BotonBase>
    </TarjetaBase>
    <p v-if="faltanBodegas" class="text-sm" role="note">
      {{ COMO_PODER_PONER_AL_DIA }}
    </p>
    <ul class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="lote in pendientes" :key="lote.ordenId">
        <TarjetaBase class="h-full">
          <RouterLink
            v-if="veLotes"
            :to="{ name: 'produccion.lotes.ficha', params: { ordenId: lote.ordenId } }"
            class="font-medium break-words underline"
          >
            {{ tituloDeLoteConCostos(lote) }}
          </RouterLink>
          <p v-else class="font-medium break-words">{{ tituloDeLoteConCostos(lote) }}</p>
          <p class="mt-1 text-sm tabular-nums">Su costo cambia: {{ textoDelCambio(lote.monto) }}</p>
        </TarjetaBase>
      </li>
    </ul>
  </section>
</template>
