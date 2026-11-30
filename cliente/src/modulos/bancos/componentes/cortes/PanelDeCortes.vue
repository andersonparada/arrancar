<script setup lang="ts">
import { CalendarClock, TriangleAlert } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { detallesDeCorte, tituloDeCorte } from '../../composables/cortes/detalles-de-corte';
import { estadoDelCorte } from '../../composables/cortes/edicion-de-corte';
import type { CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';

/** Los cortes de una tarjeta: el estado de cuenta de cada mes, con lo que se puede hacer con cada uno. */
defineProps<{ cortes: CorteDeTarjeta[]; siguienteId: string | null; cargando: boolean; fallo: boolean }>();
const emit = defineEmits<{
  registrar: [];
  corregir: [corte: CorteDeTarjeta];
  eliminar: [corte: CorteDeTarjeta];
  conciliar: [corte: CorteDeTarjeta];
  reintentar: [];
}>();
</script>

<template>
  <section class="space-y-3" aria-labelledby="titulo-de-cortes">
    <div class="flex flex-wrap items-center justify-between gap-2">
      <h2 id="titulo-de-cortes" class="text-base font-semibold">Cortes de la tarjeta</h2>
      <span v-if="!fallo" v-permiso="'bancos.conciliaciones.conciliar'" class="contents">
        <BotonBase variante="secundario" pequeno @click="emit('registrar')">Registrar corte</BotonBase>
      </span>
    </div>
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="fallo"
      :icono="TriangleAlert"
      titulo="No se pudieron cargar los cortes"
      descripcion="Puede que ya haya cortes registrados: vuelva a intentarlo antes de registrar uno nuevo."
      role="alert"
    >
      <BotonBase variante="secundario" @click="emit('reintentar')">Reintentar</BotonBase>
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!cortes.length"
      :icono="CalendarClock"
      titulo="Todavía no hay cortes registrados"
      descripcion="Una tarjeta se concilia por corte: registre el estado de cuenta del emisor y luego concílielo."
    />
    <ul v-else class="grid grid-cols-1 gap-3 md:grid-cols-2">
      <li v-for="corte in cortes" :key="corte.id">
        <TarjetaDeRegistro
          :titulo="tituloDeCorte(corte)"
          :detalles="detallesDeCorte(corte)"
          permiso="bancos.conciliaciones.conciliar"
          :insignia="estadoDelCorte(corte, siguienteId)"
          :eliminable="!corte.conciliacionId"
          @editar="emit('corregir', corte)"
          @eliminar="emit('eliminar', corte)"
        >
          <template #acciones-extra>
            <span v-if="corte.id === siguienteId" v-permiso="'bancos.conciliaciones.conciliar'" class="contents">
              <BotonBase pequeno @click="emit('conciliar', corte)">Conciliar</BotonBase>
            </span>
          </template>
        </TarjetaDeRegistro>
      </li>
    </ul>
  </section>
</template>
