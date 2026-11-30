<script setup lang="ts">
import { FileX } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import { usarCarteraEncendida } from '../../composables/cartera-encendida';
import { puedeReflejarAnulacion } from '../../composables/documentos/reglas-de-liquidacion';
import { usarReflejoDeAnulacion } from '../../composables/documentos/usar-reflejo-de-anulacion';
import type { FichaDeDocumento } from '../../servicios/documentos.api';
import { REFLEJAR_ANULACION } from '../../textos-de-documentos';

/** «Reflejar anulación de la SAT»: solo se ofrece si el documento fue a una cartera que hoy está apagada. */
const props = defineProps<{ ficha: FichaDeDocumento }>();
const emit = defineEmits<{ reflejada: [ficha: FichaDeDocumento] }>();
const carteraEncendida = usarCarteraEncendida();
const reflejo = usarReflejoDeAnulacion((ficha) => emit('reflejada', ficha));
</script>

<template>
  <BotonBase
    v-if="puedeReflejarAnulacion(props.ficha, carteraEncendida)"
    v-permiso="'libro-de-ventas.documentos.reflejar-anulacion-sat'"
    variante="secundario"
    :icono="FileX"
    :cargando="reflejo.enviando.value"
    @click="reflejo.reflejar(props.ficha)"
  >
    {{ REFLEJAR_ANULACION.boton }}
  </BotonBase>
</template>
