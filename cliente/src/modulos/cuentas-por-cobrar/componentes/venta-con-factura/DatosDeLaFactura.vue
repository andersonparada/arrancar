<script setup lang="ts">
import { computed, onMounted, ref } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { errorDeMonto } from '@/modulos/core/utilidades/cifra-escrita';
import {
  errorDeAutorizacion,
  TIPOS_DE_FACTURA,
  type FacturaEnEdicion,
} from '../../composables/venta-con-factura/edicion-de-factura';

/** Los datos impresos en la factura, en el orden en que se leen. La localidad y la caja solo si hay que elegirlas. */
const props = defineProps<{
  hoy: string;
  localidades: { id: string; nombre: string }[];
  cajas: { id: string; nombre: string }[];
}>();
const factura = defineModel<FacturaEnEdicion>({ required: true });
const cajaId = defineModel<string | null>('cajaId', { required: true });

const opcionesDe = (lista: { id: string; nombre: string }[]) =>
  lista.map(({ id, nombre }) => ({ valor: id, texto: nombre }));
const localidades = computed(() => opcionesDe(props.localidades));
const cajas = computed(() => opcionesDe(props.cajas));
// Se empieza por la serie: el tipo casi siempre es el mismo de la vez anterior.
const raiz = ref<HTMLElement | null>(null);
onMounted(() => raiz.value?.querySelector('input')?.focus());
</script>

<template>
  <div ref="raiz" class="grid grid-cols-2 gap-3 lg:grid-cols-4">
    <div class="col-span-2">
      <CampoSelector v-model="factura.tipoDte" etiqueta="Tipo de factura" :opciones="TIPOS_DE_FACTURA" requerido />
    </div>
    <CampoTexto v-model="factura.serie" etiqueta="Serie" sin-correccion :longitud-maxima="20" requerido />
    <CampoTexto v-model="factura.numero" etiqueta="Número" sin-correccion :longitud-maxima="20" requerido />
    <div class="col-span-2">
      <CampoTexto
        v-model="factura.autorizacion"
        etiqueta="Número de autorización"
        ayuda="Los 36 caracteres; puede pegarlos."
        :error="errorDeAutorizacion(factura.autorizacion) ?? undefined"
        sin-correccion
        :longitud-maxima="36"
        requerido
      />
    </div>
    <CampoTexto v-model="factura.fechaDeEmision" etiqueta="Fecha de emisión" tipo="date" :maximo="hoy" requerido />
    <CampoTexto
      v-model="factura.total"
      etiqueta="Total de la factura (Q)"
      modo-de-entrada="decimal"
      :revisar="errorDeMonto"
      requerido
    />
    <div v-if="localidades.length !== 1" class="col-span-2">
      <CampoSelector v-model="factura.localidadId" etiqueta="Localidad" :opciones="localidades" requerido />
    </div>
    <div v-if="cajas.length > 1" class="col-span-2">
      <CampoSelector v-model="cajaId" etiqueta="Caja" :opciones="cajas" requerido />
    </div>
  </div>
</template>
