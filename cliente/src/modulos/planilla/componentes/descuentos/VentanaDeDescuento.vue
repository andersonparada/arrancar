<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import { NOMBRES_DE_CLASE } from '../../composables/descuentos/textos-de-descuentos';
import type { ClaseDeDescuento } from '../../servicios/descuentos.tipos';
import CamposDeDescuento from './CamposDeDescuento.vue';

/** Registrar o corregir un descuento. «Guardar y registrar otro» deja la ventana lista para el siguiente. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  opcionesDePersonas: OpcionDeRegistro[];
  /** Los embargos solo se ofrecen a quien puede verlos. */
  puedeVerEmbargos: boolean;
  personaFija: boolean;
  puedeRegistrarAnticipo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [registrarOtro: boolean]; anticipo: [] }>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });

const CLASES_DE_EMBARGO: ClaseDeDescuento[] = ['embargo_alimentos', 'embargo_comun'];
const opcionesDeClase = computed(() =>
  (Object.entries(NOMBRES_DE_CLASE) as [ClaseDeDescuento, string][])
    .filter(([clase]) => props.puedeVerEmbargos || !CLASES_DE_EMBARGO.includes(clase))
    // Un anticipo nuevo se registra y se paga en su ventana, con la constancia de quien lo recibe.
    .filter(([clase]) => clase !== 'anticipo' || edicion.value.id !== null)
    .map(([valor, texto]) => ({ valor, texto }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
);
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.id ? 'Corregir descuento' : 'Registrar descuento'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <p v-if="!edicion.id && puedeRegistrarAnticipo" class="mb-4 text-sm text-tierra-600 dark:text-tierra-300">
      ¿Es un anticipo de salario?
      <button type="button" class="font-medium underline" @click="emit('anticipo')">Registrar anticipo</button>
    </p>
    <form id="form-descuento" @submit.prevent="emit('guardar', false)">
      <CamposDeDescuento
        v-model="edicion"
        :errores="errores"
        :opciones-de-personas="opcionesDePersonas"
        :opciones-de-clase="opcionesDeClase"
        :persona-fija="personaFija"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="!edicion.id" variante="secundario" :cargando="enviando" @click="emit('guardar', true)">
        Guardar y registrar otro
      </BotonBase>
      <BotonBase tipo="submit" form="form-descuento" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
