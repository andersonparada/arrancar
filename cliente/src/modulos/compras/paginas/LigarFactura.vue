<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import RenglonDeFactura from '../componentes/facturas/RenglonDeFactura.vue';
import { AYUDA_COMPRAS } from '../ayuda';
import { esNotaDeCredito } from '../composables/facturas/edicion-de-liga';
import { nombreDeDocumento } from '../composables/facturas/textos-del-cotejo';
import { usarLigarFactura } from '../composables/facturas/usar-ligar-factura';
import { VENTANAS_COMPRAS } from '../textos';

const props = defineProps<{ ordenId: string }>();
const { edicion, orden, documentos, documento, elegir, cargando, fallo, guardar, enviando, errores } = usarLigarFactura(
  props.ordenId,
);
const opciones = computed(() =>
  documentos.value.map((d) => ({
    valor: d.documentoId,
    texto: `${nombreDeDocumento(d)} · ${formatearFecha(d.fecha)}`,
  })),
);
const volver = computed(() => ({
  texto: 'La orden',
  ruta: { name: 'compras.ordenes.ficha', params: { ordenId: props.ordenId } },
}));
</script>

<template>
  <div class="mx-auto flex max-w-2xl flex-col gap-4">
    <EncabezadoPagina
      :titulo="VENTANAS_COMPRAS.ordenes.facturar"
      :descripcion="orden?.proveedorNombre"
      :volver="volver"
      :ayuda="AYUDA_COMPRAS.facturar"
    />
    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <p v-else-if="!fallo && !documentos.length" class="text-sm">
      No hay facturas de este proveedor por ligar. Anótela primero en el Libro de compras.
    </p>
    <form v-else-if="!fallo && orden && documento" class="flex flex-col gap-4" @submit.prevent="guardar">
      <CampoSelector
        :model-value="edicion.documentoId"
        etiqueta="¿Cuál factura o nota?"
        :opciones="opciones"
        @update:model-value="elegir"
      />
      <RenglonDeFactura
        v-for="(linea, i) in documento.lineas"
        :key="linea.lineaId"
        v-model="edicion.renglones[i]!"
        :linea="linea"
        :de-la-orden="orden.lineas"
        :es-nota="esNotaDeCredito(documento.tipo)"
        :moneda="documento.moneda"
        :errores="errores"
      />
      <p v-if="errores.partes" role="alert" class="text-sm font-medium text-red-700 dark:text-red-400">
        {{ errores.partes }}
      </p>
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Si el precio no es el que se esperaba, ¿por qué?"
        :longitud-maxima="300"
        :error="errores.motivoDeLaDiferencia"
      />
      <BotonBase tipo="submit" :cargando="enviando">Ligar a la orden</BotonBase>
    </form>
  </div>
</template>
