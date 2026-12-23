<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import type { EdicionDeForma } from '../../composables/labores/edicion-de-forma';
import { NOMBRES_DE_CANTIDAD } from '../../composables/labores/opciones-de-labor';
import ElegirFormaDePago from './ElegirFormaDePago.vue';

defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeForma>({ required: true });
const cantidades = opcionesDeLista(NOMBRES_DE_CANTIDAD, false);
</script>

<template>
  <div class="space-y-4">
    <ElegirFormaDePago v-model="edicion.forma" />
    <template v-if="edicion.forma === 'destajo'">
      <CampoTexto
        v-model="edicion.unidad"
        etiqueta="Unidad"
        placeholder="caja, quintal…"
        requerido
        :longitud-maxima="30"
        :error="errores.unidad"
      />
      <CampoSelector v-model="edicion.cantidadPropuesta" etiqueta="Cómo se anota" :opciones="cantidades" />
      <CampoInterruptor v-model="edicion.seSumaAlDia" etiqueta="Se paga además del día" />
    </template>
    <CampoInterruptor
      v-else
      v-model="edicion.pagaElJornal"
      etiqueta="Paga el jornal de cada persona"
      descripcion="Apáguelo para ponerle un precio a la labor."
    />
    <CampoTexto
      v-if="edicion.forma === 'dia'"
      v-model="edicion.medida"
      etiqueta="Tarea del día (opcional)"
      placeholder="cuerda de 25 × 25 varas"
      :longitud-maxima="60"
      :error="errores.medida"
    />
    <CampoTexto
      v-model="edicion.variante"
      etiqueta="Para distinguirla (opcional)"
      placeholder="2 sacos, monte alto…"
      :longitud-maxima="40"
      :error="errores.variante"
    />
    <CampoInterruptor v-model="edicion.predeterminada" etiqueta="Proponer esta primero" />
  </div>
</template>
