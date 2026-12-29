<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { EstadoDeOrigenes } from '../../composables/rubros/usar-origenes';
import ListaDeOrigenes from './ListaDeOrigenes.vue';

defineProps<{ enviando: boolean; conSiembras: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const estado = defineModel<EstadoDeOrigenes>({ required: true });
</script>

<template>
  <VentanaModal
    :abierta="!!estado.rubro"
    :titulo="`De dónde sale lo real: ${estado.rubro?.nombre ?? ''}`"
    @cerrar="emit('cerrar')"
  >
    <p v-if="estado.cargando" class="text-sm text-tierra-500">Cargando…</p>
    <form v-else id="form-origenes" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">Lo que marque se comparará contra este rubro. Cada una solo puede estar en un rubro.</p>
      <p v-if="conSiembras && estado.rubro?.mide === 'gasto' && estado.admite.cuentas" class="text-sm" role="note">
        Los insumos y jornales de las siembras no llegan a estas cuentas: se ven aparte, en «Siembras». Presupueste esos
        jornales en un rubro «Solo dinero» y márquelo «Es el de la planilla».
      </p>
      <ListaDeOrigenes
        v-if="estado.admite.cuentas"
        v-model="estado.marcadas.cuentas"
        titulo="Cuentas contables"
        :opciones="estado.cuentas"
      />
      <ListaDeOrigenes
        v-if="estado.admite.conceptos"
        v-model="estado.marcadas.conceptos"
        titulo="Conceptos de gasto"
        :opciones="estado.conceptos"
      />
      <CampoTexto
        v-model="estado.motivo"
        etiqueta="Motivo"
        ayuda="Obligatorio si ya hay un presupuesto en uso."
        :longitud-maxima="300"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-origenes" :cargando="enviando" :deshabilitado="estado.cargando">
        Guardar
      </BotonBase>
    </template>
  </VentanaModal>
</template>
