<script setup lang="ts">
import { Save, X } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeOrdeno, ReparticionDeLeche } from '../../composables/leche/edicion-de-ordeno';
import type { Especie } from '../../composables/especies';
import CamposDeOrdeno from './CamposDeOrdeno.vue';
import RepartoDeLaLeche from './RepartoDeLaLeche.vue';

/** El ordeño de la finca: se registra aquí mismo, sin ventanas, y al corregir uno de la lista se llena con sus datos. */
defineProps<{
  especies: Especie[];
  compradores: OpcionDeRegistro[];
  errores: Record<string, string>;
  reparto: ReparticionDeLeche;
  enviando: boolean;
  falta: string;
}>();
const emit = defineEmits<{ guardar: []; cancelar: [] }>();
const edicion = defineModel<EdicionDeOrdeno>({ required: true });
</script>

<template>
  <form @submit.prevent="emit('guardar')">
    <TarjetaBase class="space-y-4">
      <h2 class="font-semibold">{{ edicion.id ? 'Corregir el ordeño' : 'Registrar un ordeño' }}</h2>
      <CamposDeOrdeno v-model="edicion" :especies="especies" :compradores="compradores" :errores="errores" />
      <RepartoDeLaLeche :reparto="reparto" :especie="edicion.especie" />
      <div class="flex flex-wrap items-center justify-end gap-3">
        <p v-if="falta" class="text-sm text-tierra-600 dark:text-tierra-300" role="status">{{ falta }}</p>
        <BotonBase v-if="edicion.id" variante="secundario" :icono="X" @click="emit('cancelar')">
          Cancelar la corrección
        </BotonBase>
        <BotonBase tipo="submit" :icono="Save" :cargando="enviando" :deshabilitado="!!falta">
          {{ edicion.id ? 'Guardar la corrección' : 'Registrar el ordeño' }}
        </BotonBase>
      </div>
    </TarjetaBase>
  </form>
</template>
