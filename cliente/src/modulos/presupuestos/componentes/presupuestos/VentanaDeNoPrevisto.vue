<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TITULOS_DE_MEDIDA } from '../../composables/presupuestos/medidas';
import { opcionesDeMeses } from '../../composables/presupuestos/meses';
import { origenesDe, type EdicionDeNoPrevisto } from '../../composables/presupuestos/no-previsto';
import type { Renglon } from '../../servicios/presupuestos.api';
import type { Rubro } from '../../servicios/rubros.api';

const props = defineProps<{
  rubros: Rubro[];
  veRubros: boolean;
  renglones: Renglon[];
  meses: string[];
  errores: Record<string, string>;
  enviando: boolean;
  exigeMotivo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeNoPrevisto>({ required: true });

const opcionesDeRubro = computed(() =>
  props.rubros
    .filter((rubro) => rubro.activo)
    .map((rubro) => ({ valor: rubro.id as string | null, texto: rubro.nombre, grupo: TITULOS_DE_MEDIDA[rubro.mide] }))
    .sort((a, b) => a.grupo.localeCompare(b.grupo, 'es') || a.texto.localeCompare(b.texto, 'es')),
);
const origenes = computed(() => {
  const rubro = props.rubros.find(({ id }) => id === edicion.value.rubroId);
  return [{ valor: null, texto: 'Es dinero adicional' }, ...origenesDe(rubro, props.renglones)];
});
function elegirRubro(rubroId: string | null | undefined): void {
  edicion.value = { ...edicion.value, rubroId: rubroId ?? null, renglonOrigenId: null };
}
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Agregar algo no previsto" @cerrar="emit('cerrar')">
    <p v-if="!veRubros" class="text-sm">
      Para agregar aquí necesita también el permiso «Ver rubros de presupuesto». Pídalo a quien administra la cuenta.
    </p>
    <form v-else id="form-no-previsto" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm">Lo original queda en cero y este monto se anota como un cambio.</p>
      <CampoSelector
        :model-value="edicion.rubroId"
        etiqueta="Rubro"
        requerido
        texto-vacio="Elija un rubro"
        :opciones="opcionesDeRubro"
        :error="errores.rubroId"
        @update:model-value="elegirRubro"
      />
      <CampoSelector v-model="edicion.mes" etiqueta="En qué mes" :opciones="opcionesDeMeses(meses)" />
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Cuánto (Q)"
        modo-de-entrada="decimal"
        requerido
        :error="errores.monto"
      />
      <CampoSelector v-model="edicion.renglonOrigenId" etiqueta="¿De dónde sale?" :opciones="origenes" />
      <CampoTexto v-model="edicion.descripcion" etiqueta="Detalle (opcional)" :longitud-maxima="120" />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        :requerido="exigeMotivo"
        :longitud-maxima="300"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase v-if="veRubros" tipo="submit" form="form-no-previsto" :cargando="enviando">Agregar</BotonBase>
    </template>
  </VentanaModal>
</template>
