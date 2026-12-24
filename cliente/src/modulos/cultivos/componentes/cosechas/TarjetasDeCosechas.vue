<script setup lang="ts">
import { Ban, Wheat } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { resumenDeCosecha, tituloDeCosecha } from '../../composables/cosechas/detalles-de-cosecha';
import { usarPedirParcela } from '../../composables/cosechas/usar-pedir-parcela';
import type { Cosecha } from '../../servicios/cosechas.api';

/** Las cosechas como tarjetas (aptas para el celular), con «Anular» a quien puede y mientras la cosecha siga vigente. */
defineProps<{ cosechas: Cosecha[]; cargando: boolean; hayFiltros: boolean }>();
const emit = defineEmits<{ anular: [cosecha: Cosecha] }>();
const pedirParcela = usarPedirParcela();
</script>

<template>
  <p v-if="cargando" class="text-sm text-tierra-500" role="status">Cargando…</p>
  <EstadoVacio
    v-else-if="!cosechas.length"
    :icono="Wheat"
    :titulo="hayFiltros ? 'Ninguna cosecha con esos filtros' : 'Todavía no hay cosechas'"
    :descripcion="
      hayFiltros
        ? 'Quite los filtros para ver todas.'
        : 'Registre la cosecha cuando el producto entra a la bodega. Así el ciclo pasa su costo al inventario y queda el registro de cuánto dio.'
    "
  />
  <ul v-else class="grid gap-3 md:grid-cols-2">
    <li v-for="cosecha in cosechas" :key="cosecha.id">
      <TarjetaDeRegistro
        :titulo="tituloDeCosecha(cosecha)"
        :detalles="resumenDeCosecha(cosecha, pedirParcela())"
        permiso="cultivos.cosechas.anular"
        :inactivo="false"
        :insignia="cosecha.estado === 'anulada' ? 'Anulada' : undefined"
        sin-editar
      >
        <template v-if="cosecha.estado === 'vigente'" #acciones-extra>
          <span v-permiso="'cultivos.cosechas.anular'" class="contents">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', cosecha)">Anular</BotonBase>
          </span>
        </template>
      </TarjetaDeRegistro>
    </li>
  </ul>
</template>
