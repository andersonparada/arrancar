<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { EdicionDeRetiro } from '../../composables/pagos/edicion-de-retiro';
import { NOMBRES_DE_FORMA_DE_RETIRO } from '../../composables/pagos/textos-de-pagos';
import type { FormaDeRetiro } from '../../servicios/pagos.tipos';

/** Abrir un retiro de efectivo: de dónde sale, cuánto y quién lo lleva y lo entrega (siempre un usuario). */
const props = defineProps<{
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  custodios: OpcionBuscable<string>[];
  errores: Record<string, string>;
  enviando: boolean;
  hoy: string;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeRetiro>({ required: true });

const formas = (Object.keys(NOMBRES_DE_FORMA_DE_RETIRO) as FormaDeRetiro[]).map((valor) => ({
  valor,
  texto: NOMBRES_DE_FORMA_DE_RETIRO[valor],
}));
const esCheque = computed(() => edicion.value.forma === 'cheque');
const medios = computed(() => (esCheque.value ? props.chequeras : props.cuentas));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Retirar efectivo para la planilla" @cerrar="emit('cerrar')">
    <form id="form-retiro" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector v-model="edicion.forma" etiqueta="Cómo se retira" requerido :opciones="formas" />
      <CampoSelector
        v-model="edicion.medio"
        :etiqueta="esCheque ? 'Chequera' : 'Cuenta bancaria'"
        requerido
        :opciones="medios"
        texto-vacio="Elija una opción"
        :error="errores.medio"
      />
      <p v-if="!medios.length" class="text-sm text-tierra-700 dark:text-tierra-200" role="status">
        No hay {{ esCheque ? 'chequeras con cheques disponibles' : 'cuentas bancarias disponibles' }} para usted. Se
        crean en
        <RouterLink :to="esCheque ? '/bancos/chequeras' : '/bancos/cuentas-bancarias'" class="font-medium underline">{{
          esCheque ? 'Chequeras' : 'Cuentas bancarias'
        }}</RouterLink
        >.
      </p>
      <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.monto"
          etiqueta="Monto a retirar"
          tipo="number"
          paso="0.01"
          modo-de-entrada="decimal"
          requerido
          :error="errores.monto"
        />
        <CampoTexto
          v-model="edicion.fecha"
          etiqueta="Fecha del retiro"
          tipo="date"
          :maximo="hoy"
          requerido
          :error="errores.fecha"
        />
      </div>
      <CampoSelector
        v-model="edicion.custodioUsuarioId"
        etiqueta="Custodio (quién lleva y entrega el efectivo)"
        requerido
        :opciones="custodios"
        texto-vacio="Elija al custodio"
        :error="errores.custodioUsuarioId ?? errores.custodio"
      />
      <p class="text-xs text-tierra-600 dark:text-tierra-300">
        Solo el custodio marca que el efectivo se entregó.
        {{ esCheque ? 'El cheque sale a su nombre, no negociable.' : '' }}
      </p>
      <CampoTexto
        v-if="!esCheque"
        v-model="edicion.referencia"
        etiqueta="Boleta o comprobante del cajero"
        :longitud-maxima="100"
        ayuda="Opcional, pero conviene anotarla para conciliar."
        :error="errores.referencia"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-retiro" :cargando="enviando">Registrar el retiro</BotonBase>
    </template>
  </VentanaModal>
</template>
