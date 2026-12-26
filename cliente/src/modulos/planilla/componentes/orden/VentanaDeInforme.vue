<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import { NOMBRES_DE_ASUNTO, NOMBRES_DE_MEDIO_DE_INFORME } from '../../composables/orden/edicion-de-informe';
import type { usarInformes } from '../../composables/orden/usar-informes';

/** La constancia de lo que se informó al juzgado. */
const props = defineProps<{ pantalla: ReturnType<typeof usarInformes>['nuevo'] }>();
const { ventana, errores, enviando } = props.pantalla;
const asuntos = opcionesDeLista(NOMBRES_DE_ASUNTO, false);
const medios = opcionesDeLista(NOMBRES_DE_MEDIO_DE_INFORME, false);
const hoy = fechaDeHoy();
const porPlanilla = computed(() => ventana.value?.edicion.planillaId !== null);
</script>

<template>
  <VentanaModal :abierta="ventana !== null" titulo="Anotar informe al juzgado" @cerrar="pantalla.cerrar">
    <form v-if="ventana" id="form-informe" class="space-y-3" @submit.prevent="pantalla.guardar">
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        {{
          porPlanilla
            ? 'Queda como informado lo de la planilla elegida.'
            : 'Queda como informado lo aprobado hasta la fecha del informe.'
        }}
        Es una constancia: no envía nada.
      </p>
      <CampoSelector
        v-model="ventana.edicion.asunto"
        etiqueta="De qué informa"
        requerido
        :opciones="asuntos"
        texto-vacio="Elija el asunto"
        :error="errores.asunto"
      />
      <CampoTexto
        v-model="ventana.edicion.fecha"
        etiqueta="Fecha en que se entregó"
        tipo="date"
        requerido
        :maximo="hoy"
        :error="errores.fecha"
      />
      <CampoSelector
        v-model="ventana.edicion.medio"
        etiqueta="Cómo se entregó"
        requerido
        :opciones="medios"
        texto-vacio="Elija el medio"
        :error="errores.medio"
      />
      <CampoTexto
        v-model="ventana.edicion.acuse"
        etiqueta="Acuse de recibo"
        :longitud-maxima="150"
        contar
        ayuda="Sello, número de registro o quién recibió. Puede anotarlo después."
        :error="errores.acuse"
      />
      <CampoTexto
        v-model="ventana.edicion.notas"
        etiqueta="Notas"
        multilinea
        :longitud-maxima="300"
        contar
        ayuda="No escriba datos del proceso ni nombres."
        :error="errores.notas"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="pantalla.cerrar">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-informe" :cargando="enviando">Anotar informe</BotonBase>
    </template>
  </VentanaModal>
</template>
