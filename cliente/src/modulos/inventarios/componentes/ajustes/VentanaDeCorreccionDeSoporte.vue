<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { nombresQueComparten, type EdicionDeCorreccion } from '../../composables/ajustes/correccion-de-soporte';
import { LARGO_DEL_NUMERO } from '../../composables/ajustes/soporte-posterior';
import { AYUDA_DE_MOTIVO, AYUDA_DE_OTRA_PERSONA } from '../../composables/ajustes/textos-de-ajuste';
import { fechaDeHoy } from '../../composables/compartido/fechas';
import type { LineaDeAjuste } from '../../servicios/ajustes.api';
import CampoDeArchivo from './CampoDeArchivo.vue';

/** Corregir el soporte de un faltante aprobado, o dejarlo sin soporte. Las dos piden motivo. */
const props = defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  lineas: LineaDeAjuste[];
  generaDebitoFiscal: boolean;
}>();
const edicion = defineModel<EdicionDeCorreccion>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const hoy = fechaDeHoy();
const dejar = computed(() => edicion.value.modo === 'dejar');
const titulo = computed(() => (dejar.value ? 'Dejar sin soporte' : 'Corregir el soporte'));
const comparten = computed(() =>
  edicion.value.linea ? nombresQueComparten(edicion.value.linea, props.lineas).join(', ') : '',
);
const efecto = computed(() => {
  if (!dejar.value) return 'El número, la fecha y el archivo cambian; el archivo anterior se conserva guardado.';
  const iva = props.generaDebitoFiscal ? ' Puede quedar marcado «Requiere factura».' : '';
  return `El faltante quedará «sin soporte» y el archivo se conserva guardado. Las existencias no cambian.${iva}`;
});
</script>

<template>
  <VentanaModal :abierta="edicion.linea !== null" :titulo="titulo" @cerrar="emit('cerrar')">
    <form
      v-if="edicion.linea"
      id="form-de-correccion-de-soporte"
      class="space-y-4"
      novalidate
      @submit.prevent="emit('guardar')"
    >
      <p class="text-sm" role="note">«{{ edicion.linea.articuloNombre }}». {{ efecto }}</p>
      <template v-if="!dejar">
        <div class="grid gap-4 sm:grid-cols-2">
          <CampoTexto
            v-model="edicion.numero"
            etiqueta="Número del acta o la denuncia"
            requerido
            :longitud-maxima="LARGO_DEL_NUMERO"
            :error="errores.soporteNumero"
          />
          <CampoTexto
            v-model="edicion.fecha"
            etiqueta="Fecha del acta (opcional)"
            tipo="date"
            :maximo="hoy"
            :error="errores.soporteFecha"
          />
        </div>
        <CampoDeArchivo
          v-model="edicion.archivo"
          etiqueta="Archivo nuevo (opcional)"
          ayuda="Si no elige otro, se conserva el actual. Varios documentos, en un solo PDF."
          :error="errores.archivo"
        />
      </template>
      <CampoInterruptor
        v-if="comparten"
        v-model="edicion.tambienLasQueLoComparten"
        etiqueta="Cambiar también en las líneas de este ajuste que usan este archivo"
        :descripcion="comparten"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        requerido
        multilinea
        contar
        :longitud-maxima="300"
        :ayuda="AYUDA_DE_MOTIVO"
        :error="errores.motivo"
      />
      <p v-if="!dejar" class="text-xs text-tierra-500">{{ AYUDA_DE_OTRA_PERSONA }}</p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" :disabled="enviando" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        tipo="submit"
        form="form-de-correccion-de-soporte"
        :variante="dejar ? 'peligro' : 'primario'"
        :cargando="enviando"
      >
        {{ titulo }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
