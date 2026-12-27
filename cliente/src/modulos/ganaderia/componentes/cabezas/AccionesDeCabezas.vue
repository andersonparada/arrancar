<script setup lang="ts">
import { ArrowRightLeft, HeartCrack, PackageX, Plus, Shuffle, Syringe, Tag } from 'lucide-vue-next';
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { VentanaDeCabezas } from '../../composables/cabezas/usar-cabezas-del-lote';

/** Lo que se hace con las cabezas de un lote abierto, cada cosa con su permiso. */
const props = defineProps<{ loteId: string; conCabezas: boolean }>();
const emit = defineEmits<{ abrir: [ventana: VentanaDeCabezas] }>();
const router = useRouter();
const ir = (name: string) => router.push({ name, query: { loteId: props.loteId } });
</script>

<template>
  <div class="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap">
    <BotonBase
      v-permiso="'ganaderia.muertes.crear'"
      :icono="HeartCrack"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="ir('ganaderia.muertes')"
    >
      Muertes del día
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.animales.crear'"
      variante="secundario"
      :icono="Plus"
      class="min-h-11"
      @click="emit('abrir', 'entrada')"
    >
      Anotar entrada
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.lotes.editar'"
      variante="secundario"
      :icono="Shuffle"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="emit('abrir', 'paso')"
    >
      Pasar cabezas
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.sanidad.crear'"
      variante="secundario"
      :icono="Syringe"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="emit('abrir', 'aplicacion')"
    >
      Aplicar producto
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.ventas.crear'"
      variante="secundario"
      :icono="Tag"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="ir('ganaderia.ventas.nueva')"
    >
      Vender
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.bajas.crear'"
      variante="secundario"
      :icono="PackageX"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="ir('ganaderia.bajas.nueva')"
    >
      Dar de baja
    </BotonBase>
    <BotonBase
      v-permiso="'ganaderia.traslados.crear'"
      variante="secundario"
      :icono="ArrowRightLeft"
      :deshabilitado="!conCabezas"
      class="min-h-11"
      @click="ir('ganaderia.mover')"
    >
      Llevar a otra finca
    </BotonBase>
  </div>
</template>
