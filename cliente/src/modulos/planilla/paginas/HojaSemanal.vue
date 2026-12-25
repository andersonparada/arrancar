<script setup lang="ts">
import { computed } from 'vue';
import { Printer } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { usarPapelImpreso } from '@/modulos/core/composables/usar-papel-impreso';
import TablaDeLaHoja from '../componentes/dia/TablaDeLaHoja.vue';
import { PAPEL_DE_LA_HOJA } from '../composables/hoja-semanal/hoja-semanal';
import { usarHojaSemanal } from '../composables/hoja-semanal/usar-hoja-semanal';
import { VENTANAS_PLANILLA } from '../textos';

const textos = VENTANAS_PLANILLA.hojaSemanal;
const { cuadrillas, cuadrilla, cuadrillaId, fecha, dias, personas } = usarHojaSemanal();
const opciones = computed(() => cuadrillas.value.map((c) => ({ valor: c.id, texto: c.nombre })));
const escrita = computed({
  get: () => fecha.value,
  set: (v: string | number | null) => (fecha.value = String(v ?? '')),
});
const volver = { texto: VENTANAS_PLANILLA.diaDeCuadrilla.titulo, ruta: '/planilla/dia' };
const imprimir = (): void => window.print();
usarPapelImpreso(() => PAPEL_DE_LA_HOJA);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="textos.titulo" :descripcion="textos.descripcion" :volver="volver" class="print:hidden">
      <BotonBase v-if="cuadrilla" variante="secundario" :icono="Printer" @click="imprimir">Imprimir</BotonBase>
    </EncabezadoPagina>
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2 print:hidden">
      <CampoSelector v-model="cuadrillaId" etiqueta="Cuadrilla" :opciones="opciones" texto-vacio="Elija la cuadrilla" />
      <CampoTexto v-model="escrita" etiqueta="Semana del día" tipo="date" />
    </div>
    <TablaDeLaHoja v-if="cuadrilla" :cuadrilla="cuadrilla" :dias="dias" :personas="personas" />
  </div>
</template>
