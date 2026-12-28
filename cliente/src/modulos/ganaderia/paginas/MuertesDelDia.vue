<script setup lang="ts">
import { HeartCrack } from 'lucide-vue-next';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import CamposDeMuertes from '../componentes/cabezas/CamposDeMuertes.vue';
import ElegirLote from '../componentes/cabezas/ElegirLote.vue';
import { usarMuertesDelDia } from '../composables/cabezas/usar-muertes-del-dia';
import { VENTANAS_GANADERIA } from '../textos';

/** Las muertes y los descartes del día: elegir el lote, escribir cuántas y guardar. */
const consulta = useRoute().query;
const m = usarMuertesDelDia(typeof consulta.loteId === 'string' ? consulta.loteId : null);
const { lotes, lotesDelDia, loteId, lote, edicion } = m;
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_GANADERIA.muertes.titulo"
      :descripcion="VENTANAS_GANADERIA.muertes.descripcion"
    />
    <p v-if="m.cargando.value && !lotes.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!lotes.length && !m.conCabezas.value"
      :icono="HeartCrack"
      titulo="Aquí solo se anotan los lotes por cabezas"
      descripcion="Sus animales se llevan uno por uno: para anotar una muerte, abra el animal en Animales y use «Dar de baja»."
    >
      <RouterLink
        v-permiso="'ganaderia.animales.ver'"
        :to="{ name: 'ganaderia.animales' }"
        class="font-medium underline"
        >Ir a Animales</RouterLink
      >
    </EstadoVacio>
    <EstadoVacio
      v-else-if="!lotes.length"
      :icono="HeartCrack"
      titulo="No hay lotes con cabezas"
      descripcion="Aquí salen los lotes por cabezas abiertos que hoy tienen cabezas. Anote cuántas entraron en su lote, o regístrelas con una compra."
    />
    <template v-else>
      <ElegirLote v-model="loteId" :lotes="lotesDelDia" />
      <TarjetaBase v-if="lote">
        <form :key="lote.id" class="space-y-4" @submit.prevent="m.guardar">
          <h2 class="font-semibold">{{ lote.nombre }}</h2>
          <CamposDeMuertes
            v-model="edicion"
            :errores="m.errores.value"
            :categorias="m.categorias.value"
            :aviso="m.aviso.value"
          />
          <p v-if="m.resumen.value" class="rounded-xl bg-tierra-100 p-3 text-sm dark:bg-tierra-800" role="status">
            {{ m.resumen.value }}
          </p>
          <div class="flex justify-end">
            <BotonBase tipo="submit" class="min-h-11 w-full sm:w-auto" :cargando="m.enviando.value">Guardar</BotonBase>
          </div>
        </form>
      </TarjetaBase>
    </template>
  </div>
</template>
