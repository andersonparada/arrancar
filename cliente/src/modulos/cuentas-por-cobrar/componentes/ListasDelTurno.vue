<script setup lang="ts">
import { ArrowLeftRight, ClipboardList } from 'lucide-vue-next';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import type { Arqueo, MedioDePago, Movimiento } from '../servicios/tipos-de-caja';
import TarjetaDeArqueo from './TarjetaDeArqueo.vue';
import TarjetaDeMovimiento from './TarjetaDeMovimiento.vue';

/** Lo que pasó en el turno: los movimientos de dinero y los arqueos, lo más reciente primero. */
defineProps<{
  movimientos: readonly Movimiento[];
  arqueos: readonly Arqueo[];
  medios: readonly MedioDePago[];
  puedeVerMovimientos: boolean;
  puedeVerArqueos: boolean;
  puedeAnularMovimientos: boolean;
  puedeAnularArqueos: boolean;
}>();
const emit = defineEmits<{ anularMovimiento: [movimiento: Movimiento]; anularArqueo: [arqueo: Arqueo] }>();
</script>

<template>
  <div class="space-y-8">
    <section v-if="puedeVerMovimientos" aria-labelledby="titulo-de-lista-de-movimientos" class="space-y-3">
      <h2 id="titulo-de-lista-de-movimientos" class="text-lg font-semibold">Movimientos del turno</h2>
      <EstadoVacio
        v-if="!movimientos.length"
        :icono="ArrowLeftRight"
        titulo="Todavía no hay movimientos"
        descripcion="Los ingresos, gastos, retiros, depósitos y traslados que registre en este turno aparecen aquí."
      />
      <div v-else class="grid gap-3 lg:grid-cols-2">
        <TarjetaDeMovimiento
          v-for="movimiento in movimientos"
          :key="movimiento.id"
          :movimiento="movimiento"
          :puede-anular="puedeAnularMovimientos"
          @anular="emit('anularMovimiento', movimiento)"
        />
      </div>
    </section>
    <section v-if="puedeVerArqueos" aria-labelledby="titulo-de-lista-de-arqueos" class="space-y-3">
      <h2 id="titulo-de-lista-de-arqueos" class="text-lg font-semibold">Arqueos del turno</h2>
      <EstadoVacio
        v-if="!arqueos.length"
        :icono="ClipboardList"
        titulo="Todavía no hay arqueos"
        descripcion="Puede hacer un arqueo a media jornada sin cerrar el turno; el de cierre se hace al contar y cerrar."
      />
      <div v-else class="grid gap-3 lg:grid-cols-2">
        <TarjetaDeArqueo
          v-for="arqueo in arqueos"
          :key="arqueo.id"
          :arqueo="arqueo"
          :medios="medios"
          :puede-anular="puedeAnularArqueos"
          @anular="emit('anularArqueo', arqueo)"
        />
      </div>
    </section>
  </div>
</template>
