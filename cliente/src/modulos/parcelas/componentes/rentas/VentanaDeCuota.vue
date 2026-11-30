<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { mensajeDeMarca, resumenDeLaCuota } from '../../composables/rentas/edicion-de-rentas';
import type { CuotaEnCurso } from '../../composables/rentas/usar-acciones-de-cuotas';

/**
 * La ventana de una cuota: con `tipo` «marca» pide la referencia (opcional) y con «omision» el motivo (obligatorio).
 * Antes de guardar dice con claridad qué se va a anotar y qué no.
 */
const props = defineProps<{ tipo: 'marca' | 'omision'; errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const estado = defineModel<CuotaEnCurso>({ required: true });

const esMarca = computed(() => props.tipo === 'marca');
const titulo = computed(() => (esMarca.value ? 'Documentar cuota de renta' : 'Omitir cuota de renta'));
const resumen = computed(() => {
  const cuota = estado.value.cuota;
  if (!cuota) return '';
  return esMarca.value
    ? mensajeDeMarca(cuota)
    : `Se omitirá la ${resumenDeLaCuota(cuota)}. No se borra: queda con su motivo.`;
});
const idDelFormulario = computed(() => `form-cuota-${props.tipo}`);
</script>

<template>
  <VentanaModal :abierta="Boolean(estado.cuota)" :titulo="titulo" @cerrar="emit('cerrar')">
    <form :id="idDelFormulario" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">{{ resumen }}</p>
      <CampoTexto
        v-if="esMarca"
        v-model="estado.texto"
        etiqueta="Referencia (opcional)"
        :longitud-maxima="150"
        :error="errores.referencia"
        placeholder="Por ejemplo: FEL A-123 del Libro de compras"
      />
      <CampoTexto
        v-else
        v-model="estado.texto"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
        placeholder="Por ejemplo: renta condonada por el arrendador"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" :form="idDelFormulario" :cargando="enviando">
        {{ esMarca ? 'Marcar como documentada' : 'Omitir cuota' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
