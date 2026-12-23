<script setup lang="ts">
import { computed } from 'vue';
import { CONTROL_DE_PERIODOS as textos } from '../../textos-de-periodos';
import VentanaDeMotivo from '../retenciones/VentanaDeMotivo.vue';

/** Confirma que se enciende o se apaga el bloqueo de períodos declarados, con su resumen y el motivo. */
const props = defineProps<{
  accion: 'encender' | 'apagar';
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
}>();
const motivo = defineModel<string>({ required: true });
defineEmits<{ guardar: []; cerrar: [] }>();

const ventana = computed(() =>
  props.accion === 'encender'
    ? {
        titulo: textos.encenderTitulo,
        resumen: [...textos.encenderResumen],
        ayuda: textos.encenderAyuda,
        boton: textos.encender,
        variante: 'primario' as const,
      }
    : {
        titulo: textos.apagarTitulo,
        resumen: [...textos.apagarResumen],
        ayuda: textos.apagarAyuda,
        boton: textos.apagar,
        variante: 'peligro' as const,
      },
);
</script>

<template>
  <VentanaDeMotivo
    v-model="motivo"
    v-bind="ventana"
    :abierta="abierta"
    :enviando="enviando"
    :errores="errores"
    @guardar="$emit('guardar')"
    @cerrar="$emit('cerrar')"
  />
</template>
