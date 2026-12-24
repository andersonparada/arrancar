<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import { opcionesDeCliente } from '../../composables/documentos/filtros-de-documentos';
import { tituloDeDocumento } from '../../composables/documentos/tipos-de-documento';
import {
  MAXIMO_DE_LA_NOTA,
  MAXIMO_DE_LA_REFERENCIA,
  opcionesDeRegla,
  type EdicionDeRetencionInformada,
} from '../../composables/retenciones/edicion-de-retencion-informada';
import type { ClienteParaVentas, DocumentoEnLista } from '../../servicios/documentos.api';
import { VENTANA_DE_INFORME as textos } from '../../textos-de-retenciones';

/** Informar una retención que el cliente practicó: sobre una venta registrada o sobre un saldo inicial. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  clientes: ClienteParaVentas[];
  documentos: DocumentoEnLista[];
  buscando: boolean;
  fallo: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; escogerCliente: [clienteId: string]; reintentar: [] }>();
const edicion = defineModel<EdicionDeRetencionInformada>({ required: true });
const texto = defineModel<string>('texto', { required: true });

const reglas = opcionesDeRegla();
const formulario = 'form-informar-retencion';
const opcionesDeClientes = computed(() => [
  { valor: '', texto: 'Escoja el cliente' },
  ...opcionesDeCliente(props.clientes).filter((opcion) => opcion.valor !== ''),
]);
const opcionesDeDocumentos = computed(() => [
  { valor: null, texto: 'Escoja el documento' },
  ...props.documentos.map((documento) => ({
    valor: documento.id,
    texto: `${tituloDeDocumento(documento)} · ${formatearFecha(documento.fechaEmision)} · ${formatearMonto(documento.total)}`,
  })),
]);
const ayudaDeDocumentos = computed(() => {
  if (props.buscando) return 'Buscando los documentos…';
  if (props.fallo) return textos.errorAlBuscar;
  if (props.documentos.length > 0 || !edicion.value.clienteId) return '';
  return texto.value.trim() ? textos.sinCoincidencias : textos.sinDocumentos;
});
const origenes = [
  { valor: 'documento', texto: textos.deUnDocumento },
  { valor: 'saldo_inicial', texto: textos.deUnSaldoInicial },
] as const;
</script>

<template>
  <VentanaModal :abierta="props.abierta" :titulo="textos.titulo" ancha @cerrar="emit('cerrar')">
    <form :id="formulario" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.ayuda }}</p>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">{{ textos.ayudaDeTarjeta }}</p>

      <fieldset class="space-y-2">
        <legend class="sr-only">De dónde sale la retención</legend>
        <label v-for="origen in origenes" :key="origen.valor" class="flex items-center gap-2 text-sm">
          <input
            v-model="edicion.origen"
            type="radio"
            name="origen-de-la-retencion"
            :value="origen.valor"
            class="accent-campo-700"
          />
          {{ origen.texto }}
        </label>
      </fieldset>

      <CampoSelector
        :model-value="edicion.clienteId"
        :etiqueta="textos.cliente"
        requerido
        :opciones="opcionesDeClientes"
        :error="errores.clienteId"
        @update:model-value="emit('escogerCliente', String($event ?? ''))"
      />

      <template v-if="edicion.origen === 'documento'">
        <div v-if="edicion.clienteId" class="space-y-1">
          <CampoTexto
            v-model="texto"
            tipo="search"
            :etiqueta="textos.buscarDocumento"
            :placeholder="textos.buscarAyuda"
            sin-correccion
          />
          <CampoSelector
            v-model="edicion.documentoId"
            :etiqueta="textos.documento"
            requerido
            :opciones="opcionesDeDocumentos"
            :error="errores.documentoId"
          />
          <p v-if="ayudaDeDocumentos" class="text-xs text-tierra-500" role="status">{{ ayudaDeDocumentos }}</p>
          <BotonBase v-if="fallo && !buscando" variante="secundario" pequeno @click="emit('reintentar')">
            Reintentar
          </BotonBase>
        </div>
        <p v-else class="text-sm text-tierra-500">Escoja primero el cliente para ver sus documentos.</p>
      </template>
      <div v-else class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.referencia"
          :etiqueta="textos.referencia"
          requerido
          sin-correccion
          :longitud-maxima="MAXIMO_DE_LA_REFERENCIA"
          :ayuda="textos.referenciaAyuda"
          :error="errores.referenciaDeSaldoInicial"
        />
        <CampoTexto v-model="edicion.fecha" tipo="date" :etiqueta="textos.fecha" requerido :error="errores.fecha" />
      </div>

      <CampoSelector
        v-model="edicion.regla"
        :etiqueta="textos.regla"
        requerido
        :opciones="reglas"
        :error="errores.regla"
      />
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-3">
        <CampoTexto
          v-model="edicion.base"
          :etiqueta="textos.base"
          requerido
          sin-correccion
          placeholder="0.00"
          :ayuda="textos.baseAyuda"
          :error="errores.base"
        />
        <CampoTexto
          v-model="edicion.monto"
          :etiqueta="textos.monto"
          modo-de-entrada="decimal"
          requerido
          sin-correccion
          placeholder="0.00"
          :error="errores.monto"
        />
        <CampoTexto
          v-model="edicion.porcentaje"
          :etiqueta="textos.porcentaje"
          modo-de-entrada="decimal"
          sin-correccion
          placeholder="15"
          :error="errores.porcentaje"
        />
      </div>
      <CampoTexto
        v-model="edicion.motivo"
        :etiqueta="textos.motivo"
        multilinea
        contar
        :longitud-maxima="MAXIMO_DE_LA_NOTA"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" :form="formulario" :cargando="enviando">{{ textos.boton }}</BotonBase>
    </template>
  </VentanaModal>
</template>
