<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { MAXIMO_DEL_FORMULARIO } from '../../composables/isr-mensual/datos-del-isr';
import { VENTANA_DE_MARCA as textos } from '../../textos-del-isr';

/** Confirma el pago del mes con el resumen de lo que se marca: el período, el impuesto y las facturas. */
defineProps<{
  abierta: boolean;
  periodo: string;
  impuesto: string;
  facturas: number;
  enviando: boolean;
  errores: Record<string, string>;
  hoy: string;
}>();
const fecha = defineModel<string>('fecha', { required: true });
const formulario = defineModel<string>('formulario', { required: true });
defineEmits<{ guardar: []; cerrar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" :titulo="textos.titulo" @cerrar="$emit('cerrar')">
    <form id="marcar-isr-pagado" class="flex flex-col gap-4" @submit.prevent="$emit('guardar')">
      <dl class="grid grid-cols-2 gap-3 rounded-xl bg-tierra-50 p-3 text-sm dark:bg-tierra-800">
        <div>
          <dt class="text-tierra-500">Mes</dt>
          <dd class="font-semibold">{{ periodo }}</dd>
        </div>
        <div>
          <dt class="text-tierra-500">ISR pagado</dt>
          <dd class="text-lg font-semibold tabular-nums">{{ formatearMonto(impuesto) }}</dd>
        </div>
        <div class="col-span-2">
          <dt class="text-tierra-500">Facturas y notas del mes que se guardan clasificadas</dt>
          <dd class="font-semibold tabular-nums">{{ facturas }}</dd>
        </div>
      </dl>
      <CampoTexto
        v-model="fecha"
        :etiqueta="textos.fecha"
        :ayuda="textos.fechaAyuda"
        :error="errores.pagadoEn"
        :maximo="hoy"
        tipo="date"
        requerido
      />
      <CampoTexto
        v-model="formulario"
        :etiqueta="textos.formulario"
        :ayuda="textos.formularioAyuda"
        :error="errores.numeroDeFormulario"
        :longitud-maxima="MAXIMO_DEL_FORMULARIO"
        sin-correccion
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300" role="note">{{ textos.nota }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :deshabilitado="enviando" @click="$emit('cerrar')">
        {{ textos.cancelar }}
      </BotonBase>
      <BotonBase tipo="submit" form="marcar-isr-pagado" :cargando="enviando">{{ textos.confirmar }}</BotonBase>
    </template>
  </VentanaModal>
</template>
