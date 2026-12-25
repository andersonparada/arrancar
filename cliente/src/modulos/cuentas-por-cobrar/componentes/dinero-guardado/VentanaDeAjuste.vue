<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import {
  esperadoEsNegativo,
  faltaDinero,
  montoDeLaDiferencia,
  tiposPosibles,
  type EdicionDeAjuste,
} from '../../composables/dinero-guardado/edicion-de-ajuste';
import type { ConteoDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { NOMBRES_DE_AJUSTE, TEXTOS_DE_AJUSTE, VENTANAS_DEL_DINERO } from '../../textos-de-dinero-guardado';
import NotaDelAjuste from './NotaDelAjuste.vue';
import OpcionesEnBotones from './OpcionesEnBotones.vue';

/** Explicar por qué el conteo no cuadró. El monto no se escribe: es la diferencia exacta. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  conteo: ConteoDeDinero | null;
}>();
const edicion = defineModel<EdicionDeAjuste>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const opciones = computed(() =>
  (props.conteo ? tiposPosibles(props.conteo) : []).map((valor) => ({ valor, texto: NOMBRES_DE_AJUSTE[valor] })),
);
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="VENTANAS_DEL_DINERO.ajuste" @cerrar="emit('cerrar')">
    <form v-if="conteo" id="form-de-ajuste" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-lg font-semibold">
        {{ faltaDinero(conteo) ? 'Faltan' : 'Sobran' }} {{ montoDeLaDiferencia(conteo) }}
      </p>
      <OpcionesEnBotones
        v-if="!faltaDinero(conteo)"
        v-model="edicion.tipo"
        etiqueta="¿De dónde salió ese dinero?"
        :opciones="opciones"
        :error="errores.tipo"
      />
      <NotaDelAjuste :tipo="edicion.tipo" />
      <p v-if="edicion.tipo === 'sobrante' && esperadoEsNegativo(conteo)" class="text-sm">
        {{ TEXTOS_DE_AJUSTE.esperadoNegativo }}
      </p>
      <CampoTexto
        v-if="edicion.tipo === 'sobrante'"
        v-model="edicion.delDueno"
        etiqueta="¿Cuánto de eso puso el dueño? (opcional)"
        modo-de-entrada="decimal"
        :error="errores.delDueno"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="¿Qué pasó?"
        requerido
        multilinea
        :longitud-maxima="300"
        ayuda="Queda registrado en la auditoría."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-ajuste" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
