<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { FilaDeHistorial } from '../../composables/labores/historial-de-precios';

/** Los precios de una forma, también los anulados. Anular pide el motivo en la misma fila. */
defineProps<{
  abierta: boolean;
  titulo: string;
  filas: FilaDeHistorial[];
  cargando: boolean;
  anulando: string | null;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const motivo = defineModel<string>('motivo', { required: true });
const emit = defineEmits<{ cerrar: []; empezar: [string]; anular: []; cancelar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="titulo" enfocar-titulo @cerrar="emit('cerrar')">
    <p v-if="cargando && !filas.length" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <p v-else-if="!filas.length" class="text-sm text-tierra-600 dark:text-tierra-300">Todavía no tiene precios.</p>
    <ul v-else class="divide-y divide-tierra-100 dark:divide-tierra-800">
      <li v-for="fila in filas" :key="fila.id" class="py-3">
        <p class="font-medium" :class="{ 'text-tierra-500 line-through': fila.anulado }">{{ fila.titulo }}</p>
        <InsigniaBase v-if="fila.anulado" tono="rojo">Anulado</InsigniaBase>
        <p v-for="nota in fila.notas" :key="nota" class="text-sm text-tierra-600 dark:text-tierra-300">{{ nota }}</p>
        <form v-if="anulando === fila.id" class="mt-2 space-y-2" @submit.prevent="emit('anular')">
          <CampoTexto
            v-model="motivo"
            etiqueta="¿Por qué se anula?"
            multilinea
            requerido
            :longitud-maxima="300"
            :error="errores.motivo"
          />
          <div class="flex justify-end gap-2">
            <BotonBase variante="secundario" @click="emit('cancelar')">Cancelar</BotonBase>
            <BotonBase tipo="submit" variante="peligro" :cargando="enviando">Anular precio</BotonBase>
          </div>
        </form>
        <span v-else-if="!fila.anulado" v-permiso="'planilla.precios-de-labor.anular'" class="contents">
          <BotonBase variante="fantasma" pequeno @click="emit('empezar', fila.id)">Anular</BotonBase>
        </span>
      </li>
    </ul>
  </VentanaModal>
</template>
