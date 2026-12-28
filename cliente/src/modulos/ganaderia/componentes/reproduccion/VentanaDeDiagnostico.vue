<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { pideDiasDeGestacion, type EdicionDeDiagnostico } from '../../composables/reproduccion/edicion-de-diagnostico';
import {
  NOMBRES_DE_METODO_DE_DIAGNOSTICO,
  NOMBRES_DE_RESULTADO,
  opcionesDeBotones,
} from '../../composables/reproduccion/textos-de-reproduccion';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/** Registrar el resultado de una palpación o ecografía: preñada (con días de gestación), vacía o dudosa. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeDiagnostico>({ required: true });
const RESULTADOS = opcionesDeBotones(NOMBRES_DE_RESULTADO);
const METODOS = opcionesDeBotones(NOMBRES_DE_METODO_DE_DIAGNOSTICO);
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`${edicion.hembra?.especie === 'porcino' ? 'Diagnóstico' : 'Palpar'}${edicion.hembra ? ` · ${edicion.hembra.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-diagnostico" class="space-y-4" @submit.prevent="emit('guardar')">
      <SelectorDeOpciones
        v-model="edicion.resultado"
        leyenda="Resultado"
        nombre="resultado-del-diagnostico"
        :opciones="RESULTADOS"
        :error="errores.resultado"
      />
      <CampoTexto
        v-if="pideDiasDeGestacion(edicion.resultado)"
        v-model="edicion.diasDeGestacion"
        etiqueta="Días de gestación"
        ayuda="Con los días el sistema calcula la fecha probable de parto."
        modo-de-entrada="numeric"
        sin-correccion
        requerido
        :error="errores.diasDeGestacion"
      />
      <SelectorDeOpciones
        v-model="edicion.metodo"
        leyenda="Cómo se revisó"
        nombre="metodo-del-diagnostico"
        :opciones="METODOS"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-diagnostico" :cargando="enviando">Registrar resultado</BotonBase>
    </template>
  </VentanaModal>
</template>
