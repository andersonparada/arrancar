<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { areaDe } from '../../composables/dibujos/detalles-de-dibujo';
import { ROTULO_DE_MEDIDA } from '../../composables/dibujos/figura';
import type { DibujosDeLaFicha } from '../../composables/dibujos/usar-dibujos-de-parcela';
import { vieneDePlano } from '../../composables/dibujos/uso-del-area';
import type { MostrarSuperficie } from '../../composables/parcelas/detalles-de-parcela';
import { OPCIONES_DE_UNIDAD } from '../../composables/superficie/unidades-de-superficie';
import AntesYDespues from './AntesYDespues.vue';

const props = defineProps<{ area: DibujosDeLaFicha['area']; mostrar: MostrarSuperficie }>();

const edicion = props.area.edicion;
const dibujo = props.area.dibujoElegido;
const opciones = computed(() => {
  const propias = [
    { valor: 'total' as const, texto: 'Todo el terreno (superficie total)' },
    { valor: 'util' as const, texto: 'Solo lo sembrado (superficie útil)' },
  ];
  if (!dibujo.value || !vieneDePlano(dibujo.value)) return propias;
  return [{ valor: 'plano' as const, texto: 'Archivo del agrimensor' }, ...propias];
});
const unidad = computed(() => OPCIONES_DE_UNIDAD[props.area.ajustes.value.unidadParaMostrar].toLowerCase());
</script>

<template>
  <VentanaModal :abierta="edicion !== null" titulo="Usar esta área para trabajar" ancha @cerrar="area.cerrar">
    <form v-if="edicion && area.plan.value" id="form-usar-area" class="space-y-4" @submit.prevent="area.guardar">
      <CampoSelector v-model="edicion.que" etiqueta="¿Qué caminó?" :opciones="opciones" requerido />
      <CampoTexto v-model="edicion.vigenteDesde" tipo="date" etiqueta="Rige desde" requerido />
      <CampoTexto
        v-if="area.plan.value.pide === 'impresa' || edicion.que === 'plano'"
        v-model="edicion.impresa"
        :etiqueta="`Superficie impresa en el plano (${unidad})`"
        requerido
      />
      <CampoTexto
        v-if="edicion.que === 'util' && !area.rige.value"
        v-model="edicion.total"
        :etiqueta="`Superficie total del terreno (${unidad})`"
        requerido
      />
      <CampoTexto
        v-if="area.plan.value.pide === 'util'"
        v-model="edicion.util"
        :etiqueta="`Superficie útil (${unidad})`"
        ayuda="La útil de antes ya no cabe en el total nuevo: escriba la de ahora."
        requerido
      />
      <p v-if="dibujo && !vieneDePlano(dibujo)" class="text-sm font-medium">
        Caminado: {{ areaDe(dibujo, area.ajustes.value) }}
      </p>
      <AntesYDespues :rige="area.rige.value" :plan="area.plan.value" :mostrar="mostrar" />
      <p
        v-for="aviso in area.plan.value.avisos"
        :key="aviso"
        role="alert"
        class="text-sm text-amber-800 dark:text-amber-300"
      >
        {{ aviso }}
      </p>
      <p v-if="edicion.que !== 'plano'" class="text-xs text-tierra-600 dark:text-tierra-300">{{ ROTULO_DE_MEDIDA }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="area.cerrar">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-usar-area"
        :cargando="area.enviando.value"
        :deshabilitado="!area.plan.value?.datos"
      >
        Registrar medición
      </BotonBase>
    </template>
  </VentanaModal>
</template>
