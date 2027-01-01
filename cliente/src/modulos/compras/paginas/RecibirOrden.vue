<script setup lang="ts">
import { computed } from 'vue';
import { CheckCheck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeRecepcion from '../componentes/recepciones/CamposDeRecepcion.vue';
import RenglonPorRecibir from '../componentes/recepciones/RenglonPorRecibir.vue';
import { AYUDA_COMPRAS } from '../ayuda';
import { usarRecibir } from '../composables/recepciones/usar-recibir';
import { VENTANAS_COMPRAS } from '../textos';

const props = defineProps<{ ordenId: string }>();
const { edicion, porRecibir, cargando, fallo, hayBodega, llegoTodo, guardar, enviando, errores } = usarRecibir(
  props.ordenId,
);
const volver = computed(() => ({
  texto: 'La orden',
  ruta: { name: 'compras.ordenes.ficha', params: { ordenId: props.ordenId } },
}));
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-4">
    <EncabezadoPagina
      :titulo="VENTANAS_COMPRAS.ordenes.recibir"
      :descripcion="porRecibir.proveedorNombre"
      :volver="volver"
      :ayuda="AYUDA_COMPRAS.recibir"
    />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <form v-else-if="!fallo" class="flex flex-col gap-4" @submit.prevent="guardar">
      <BotonBase variante="secundario" :icono="CheckCheck" class="self-start" @click="llegoTodo">Llegó todo</BotonBase>
      <RenglonPorRecibir
        v-for="(linea, i) in porRecibir.lineas"
        :key="linea.lineaId"
        v-model="edicion.renglones[i]!"
        :linea="linea"
        :error-de-lote="errores[`lote.${linea.lineaId}`]"
      />
      <p v-if="errores.lineas" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">
        {{ errores.lineas }}
      </p>
      <CamposDeRecepcion v-model="edicion" :bodegas="porRecibir.bodegas" :con-bodega="hayBodega" :errores="errores" />
      <BotonBase tipo="submit" :cargando="enviando">Anotar lo que llegó</BotonBase>
    </form>
  </div>
</template>
