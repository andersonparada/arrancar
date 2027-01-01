<script setup lang="ts">
import { computed } from 'vue';
import { Ban, CircleDollarSign, FileX2, PackageMinus, Undo2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import type { EntradaPorFacturar } from '../../servicios/por-facturar.api';
import BotonDeFoto from './BotonDeFoto.vue';

/** Lo que se le puede hacer a la entrada, según su estado; los permisos los pone `v-permiso`. */
const props = defineProps<{ entrada: EntradaPorFacturar; pendiente: boolean; verCostos: boolean; subiendo: boolean }>();
const emit = defineEmits<{
  precio: [];
  devolver: [];
  sinFactura: [];
  baja: [];
  anular: [];
  verFoto: [];
  elegirFoto: [archivo: File];
}>();

const enBodegaSinFactura = computed(() => props.entrada.porFacturar.some((p) => Number(p.porFacturar) > 0));
const vigente = computed(() => props.entrada.estado === 'vigente');
</script>

<template>
  <div class="flex flex-wrap gap-2">
    <span v-if="vigente && entrada.sinPrecio.length && verCostos" v-permiso="'inventarios.entradas-por-facturar.crear'">
      <BotonBase :icono="CircleDollarSign" @click="emit('precio')">Completar el precio</BotonBase>
    </span>
    <BotonDeFoto
      :tiene-foto="entrada.tieneFoto"
      :puede-subir="vigente"
      :subiendo="subiendo"
      @ver="emit('verFoto')"
      @elegir="(archivo) => emit('elegirFoto', archivo)"
    />
    <template v-if="pendiente">
      <span v-if="enBodegaSinFactura" v-permiso="'inventarios.entradas-por-facturar.devolver'">
        <BotonBase variante="secundario" :icono="Undo2" @click="emit('devolver')">Devolver</BotonBase>
      </span>
      <span v-permiso="'inventarios.entradas-por-facturar.crear'">
        <BotonBase variante="secundario" :icono="FileX2" @click="emit('sinFactura')">
          No me van a dar factura
        </BotonBase>
      </span>
      <span v-if="enBodegaSinFactura && verCostos" v-permiso="'inventarios.entradas-por-facturar.dar-de-baja'">
        <BotonBase variante="secundario" :icono="PackageMinus" @click="emit('baja')">No se va a pagar</BotonBase>
      </span>
    </template>
    <p v-if="vigente && entrada.moduloDeOrigen" class="self-center text-sm text-tierra-600 dark:text-tierra-300">
      Se anotó desde otro documento: se anula desde allí.
    </p>
    <span v-else-if="vigente" v-permiso="'inventarios.recepciones.anular'">
      <BotonBase variante="fantasma" :icono="Ban" @click="emit('anular')">Anular la entrada</BotonBase>
    </span>
  </div>
</template>
