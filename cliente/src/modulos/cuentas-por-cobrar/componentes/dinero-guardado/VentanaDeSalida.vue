<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { DestinoEscogido, EdicionDeSalida } from '../../composables/dinero-guardado/edicion-de-salida';
import { DESTINOS_QUE_SE_ESCOGEN, VENTANAS_DEL_DINERO, ayudaDelMotivoDeOtra } from '../../textos-de-dinero-guardado';
import CamposDelDestino from './CamposDelDestino.vue';
import OpcionesEnBotones from './OpcionesEnBotones.vue';

/** Anotar que salió dinero guardado: a dónde, cuánto, a quién, y solo lo que pida ese destino. */
const props = defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  destinos: DestinoEscogido[];
  conceptos: { valor: string; texto: string }[];
  motivoObligatorio: boolean;
  conLibroDeCompras: boolean;
  conCuentasPorPagar: boolean;
  conComprasPagadas?: boolean;
  /** Con Bancos, lo que va al banco se anota como depósito. */
  conDepositos: boolean;
}>();
const edicion = defineModel<EdicionDeSalida>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const opciones = computed(() => props.destinos.map((valor) => ({ valor, texto: DESTINOS_QUE_SE_ESCOGEN[valor] })));
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="VENTANAS_DEL_DINERO.salida" @cerrar="emit('cerrar')">
    <form id="form-de-salida" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <OpcionesEnBotones
        v-model="edicion.destino"
        etiqueta="¿A dónde fue el dinero?"
        :opciones="opciones"
        :error="errores.destino"
      />
      <p v-if="conDepositos" class="text-sm text-tierra-600 dark:text-tierra-300">
        Si lo llevó al banco, use «Depositar efectivo» en
        <RouterLink class="font-semibold underline" :to="{ name: 'cuentas-por-cobrar.cobros' }">Cobros</RouterLink>.
      </p>
      <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.efectivo"
          etiqueta="Cuánto salió (Q)"
          modo-de-entrada="decimal"
          requerido
          :error="errores.efectivo"
        />
        <CampoTexto
          v-model="edicion.entregadoA"
          etiqueta="A quién se le dio"
          requerido
          :longitud-maxima="150"
          :error="errores.entregadoA"
        />
      </div>
      <CamposDelDestino
        v-model="edicion"
        :errores="errores"
        :conceptos="conceptos"
        :con-libro-de-compras="conLibroDeCompras"
        :con-cuentas-por-pagar="conCuentasPorPagar"
        :con-compras-pagadas="conComprasPagadas"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        ayuda="Si la deja vacía se usa la de hoy."
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.motivo"
        :etiqueta="motivoObligatorio ? 'Motivo' : 'Motivo (opcional)'"
        :requerido="motivoObligatorio"
        :ayuda="edicion.destino === 'otro' ? ayudaDelMotivoDeOtra(props) : undefined"
        multilinea
        :longitud-maxima="300"
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-de-salida" :cargando="enviando">Anotar la salida</BotonBase>
    </template>
  </VentanaModal>
</template>
