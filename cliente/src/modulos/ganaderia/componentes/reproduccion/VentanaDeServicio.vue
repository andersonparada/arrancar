<script setup lang="ts">
import { computed } from 'vue';
import { textosDelPadre } from '../../composables/textos-por-especie';
import { usarEspeciesHabilitadas } from '../../composables/usar-especies-habilitadas';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import type { EdicionDeServicio } from '../../composables/reproduccion/edicion-de-servicio';
import { opcionesDeTipoDeServicio } from '../../composables/reproduccion/textos-de-reproduccion';
import SelectorDeAnimal from '../animales/SelectorDeAnimal.vue';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/** Registrar un servicio (monta, inseminación o transferencia) a una hembra; el toro es opcional. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeServicio>({ required: true });
const especies = usarEspeciesHabilitadas();
// Con la hembra conocida se habla de su especie (verraco, toro…); si no, de las que maneja la empresa.
const tipos = computed(() => opcionesDeTipoDeServicio(edicion.value.hembra?.especie));
const padre = computed(() => {
  const especie = edicion.value.hembra?.especie;
  return textosDelPadre(especie ? [especie] : especies.value);
});
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Servicio${edicion.hembra ? ` · ${edicion.hembra.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-servicio" class="space-y-4" @submit.prevent="emit('guardar')">
      <SelectorDeOpciones
        v-model="edicion.tipo"
        leyenda="Tipo de servicio"
        nombre="tipo-de-servicio"
        :opciones="tipos"
      />
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del servicio"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <SelectorDeAnimal
        v-model="edicion.toroId"
        :etiqueta="padre.delHato"
        sexo="macho"
        texto-actual=""
        :error="errores.toroId"
      />
      <CampoTexto
        v-model="edicion.toroExterno"
        :etiqueta="padre.ajeno"
        :ayuda="padre.ayuda"
        :longitud-maxima="120"
        :error="errores.toroExterno"
      />
      <CampoTexto
        v-model="edicion.responsable"
        etiqueta="Quién lo hizo (opcional)"
        :longitud-maxima="120"
        :error="errores.responsable"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-servicio" :cargando="enviando">Registrar servicio</BotonBase>
    </template>
  </VentanaModal>
</template>
