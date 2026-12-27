<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { elegirCompensada, type EdicionDeResto } from '../../composables/recepciones/edicion-de-resto';
import { AYUDA_DE_NOTA_QUE_CUBRE } from '../../composables/recepciones/textos-de-resto';
import AvisoDeTrabajando from '../compartido/AvisoDeTrabajando.vue';
import CausaDelResto from './CausaDelResto.vue';

/** Descartar lo que no llegará: cuánto, por qué y, si hay nota de crédito, qué línea de la factura cubre. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeResto>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: []; irAlCosto: [] }>();
const opciones = computed(() =>
  edicion.value.compensables.map((linea) => ({
    valor: linea.lineaId,
    texto: `${linea.documento} · línea ${linea.numeroDeLinea}${linea.descripcion ? ` · ${linea.descripcion}` : ''} (falta ${formatearMonto(linea.pendiente)})`,
  })),
);
const elegida = computed({
  get: () => edicion.value.lineaId,
  set: (lineaId: string) => (edicion.value = elegirCompensada(edicion.value, lineaId)),
});
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`${edicion.lineaDeNotaId ? 'Nunca llegó' : 'Descartar el resto'} · ${edicion.titulo}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-de-resto" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p v-if="edicion.lineaDeNotaId" class="text-sm">{{ AYUDA_DE_NOTA_QUE_CUBRE }}</p>
      <CampoSelector
        v-if="edicion.compensables.length > 1"
        v-model="elegida"
        etiqueta="Línea de la factura que cubre"
        :opciones="opciones"
      />
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto que no llegará (Q)"
        tipo="number"
        paso="any"
        requerido
        :ayuda="`Hasta ${formatearMonto(edicion.maximo)}. No cambia lo que ya se recibió.`"
        :error="errores.monto"
      />
      <CausaDelResto
        v-if="!edicion.lineaDeNotaId"
        v-model="edicion"
        :error="errores.causa"
        @ir-al-costo="emit('irAlCosto')"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        :longitud-maxima="300"
        contar
        ayuda="Por qué se hace; queda registrado en la auditoría."
        :error="errores.motivo"
      />
      <AvisoDeTrabajando :activo="enviando" />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-resto" :cargando="enviando">Descartar el resto</BotonBase>
    </template>
  </VentanaModal>
</template>
