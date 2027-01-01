<script setup lang="ts">
import { computed } from 'vue';
import { useRoute } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeOrden from '../componentes/ordenes/CamposDeOrden.vue';
import { usarFormularioDeOrden } from '../composables/ordenes/usar-formulario-de-orden';
import { VENTANAS_COMPRAS } from '../textos';

const props = defineProps<{ ordenId?: string }>();
const ventana = VENTANAS_COMPRAS.ordenes;
const copiarDe = String(useRoute().query.copiarDe ?? '') || undefined;
const { edicion, original, opciones, cargando, fallo, anteriores, errores, enviando, puedeEnviar, ...acciones } =
  usarFormularioDeOrden({ ordenId: props.ordenId, copiarDe });
const vigente = computed(() => original.value?.estado === 'vigente');
const volver = computed(() => ({
  texto: props.ordenId ? 'La orden' : ventana.titulo,
  ruta: props.ordenId
    ? { name: 'compras.ordenes.ficha', params: { ordenId: props.ordenId } }
    : { name: 'compras.ordenes' },
}));
</script>

<template>
  <div class="mx-auto max-w-2xl">
    <EncabezadoPagina :titulo="ordenId ? ventana.editar : ventana.nuevo" :volver="volver" />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <form v-else-if="!fallo" class="flex flex-col gap-4" novalidate @submit.prevent="acciones.guardarSinEnviar">
      <p v-if="vigente" class="text-sm">
        Esta orden ya se envió. Al guardar queda como versión nueva y hay que mandársela otra vez al proveedor.
      </p>
      <CamposDeOrden v-model="edicion" :opciones="opciones" :anteriores="anteriores" :errores="errores" />
      <div class="flex flex-col gap-2 sm:flex-row-reverse">
        <BotonBase v-if="puedeEnviar && !vigente" :cargando="enviando" @click="acciones.guardarYEnviar">
          Guardar y enviar
        </BotonBase>
        <BotonBase tipo="submit" :variante="vigente ? 'primario' : 'secundario'" :cargando="enviando">
          {{ vigente ? 'Guardar cambios' : 'Guardar borrador' }}
        </BotonBase>
      </div>
    </form>
  </div>
</template>
