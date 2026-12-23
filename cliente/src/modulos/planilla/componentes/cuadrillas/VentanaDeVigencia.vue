<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EdicionDeVigencia } from '../../composables/cuadrillas/usar-ficha-de-cuadrilla';

/** Cerrar o reabrir la cuadrilla, diciendo lo que va a pasar. */
defineProps<{
  nombre: string;
  sinRepartir: number;
  errores: Record<string, string>;
  enviando: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeVigencia>({ required: true });
const cierra = computed(() => edicion.value.accion === 'cerrar');
</script>

<template>
  <VentanaModal
    :abierta="edicion.accion !== null"
    :titulo="`${cierra ? 'Cerrar' : 'Reabrir'} ${nombre}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-vigencia" class="space-y-3" @submit.prevent="emit('guardar')">
      <p class="text-sm">
        {{
          cierra
            ? 'Una cuadrilla cerrada no admite jornadas nuevas. Las que ya tiene se pueden repartir.'
            : 'Volverá a admitir jornadas.'
        }}
      </p>
      <p v-if="cierra && sinRepartir > 0" class="text-sm font-medium" role="alert">
        Tiene {{ sinRepartir }} jornada(s) sin repartir.
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        :etiqueta="cierra ? 'Último día en que admite jornadas' : 'Nueva fecha final (vacía: sin fecha)'"
        tipo="date"
        :requerido="cierra"
        :error="errores.vigenteHasta"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-vigencia" :cargando="enviando">
        {{ cierra ? 'Cerrar cuadrilla' : 'Reabrir cuadrilla' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
