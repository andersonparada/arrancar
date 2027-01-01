<script setup lang="ts">
import { Truck } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import LineaPorLigar from '../componentes/por-facturar/LineaPorLigar.vue';
import { usarLiga } from '../composables/por-facturar/usar-liga';
import { VENTANAS_INVENTARIOS } from '../textos';

const props = defineProps<{ documentoDeCompraId: string }>();
const volver = {
  texto: `Volver a ${VENTANAS_INVENTARIOS.porRecibir.titulo}`,
  ruta: { name: 'inventarios.por-recibir' },
};
const l = usarLiga(props.documentoDeCompraId);
const { lineas, titulo, cargando, opciones, motivo, errores, enviando, avisoDeDiferencia } = l;
</script>

<template>
  <div>
    <EncabezadoPagina :titulo="VENTANAS_INVENTARIOS.ligar.titulo" :descripcion="titulo" :volver="volver" />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <EstadoVacio
      v-else-if="!opciones.some((o) => o.cubribles.length)"
      :icono="Truck"
      titulo="No hay entradas de este proveedor pendientes de factura"
      descripcion="Si la mercadería todavía no se ha anotado, recíbala desde Por recibir."
    />
    <form v-else class="max-w-2xl space-y-4" novalidate @submit.prevent="l.enviar">
      <p class="text-sm">Marque lo que ya había llegado. Lo que ligue no se vuelve a recibir.</p>
      <p v-if="errores.lineas" role="alert" class="text-sm text-red-700 dark:text-red-300">{{ errores.lineas }}</p>
      <LineaPorLigar
        v-for="(opcion, indice) in opciones"
        :key="opcion.linea.lineaId"
        v-model="lineas[indice]!"
        :cubribles="opcion.cubribles"
        :error="errores[opcion.linea.lineaId]"
        @alternar="(id) => l.alternar(indice, id)"
      />
      <CampoTexto
        v-if="avisoDeDiferencia"
        v-model="motivo"
        etiqueta="Por qué no coincide"
        multilinea
        :ayuda="avisoDeDiferencia"
      />
      <BotonBase tipo="submit" class="w-full" :cargando="enviando">Revisar y ligar</BotonBase>
    </form>
  </div>
</template>
