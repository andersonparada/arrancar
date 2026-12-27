<script setup lang="ts">
import { computed } from 'vue';
import { Plus } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { UnidadDePeso } from '../../composables/animales/conversion-de-peso';
import { hoyEnIso } from '../../composables/animales/edicion-de-animal';
import { criaNueva, permiteCriasVivas, type EdicionDeParto } from '../../composables/reproduccion/edicion-de-parto';
import {
  AVISO_DE_ABORTO,
  NOMBRES_DE_TIPO_DE_PARTO,
  opcionesDeBotones,
} from '../../composables/reproduccion/textos-de-reproduccion';
import {
  opcionesDeServicios,
  servicioDelParto,
  serviciosDelParto,
} from '../../composables/reproduccion/servicio-del-parto';
import CamposDeCria from './CamposDeCria.vue';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/**
 * Registrar un parto: el tipo, cuántas crías nacieron muertas y cada cría viva (se crea como animal). Una cría que nace
 * viva y muere después se registra viva y se le da de baja: así la muerte no se esconde en el parto.
 */
defineProps<{ errores: Record<string, string>; enviando: boolean; unidad: UnidadDePeso }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeParto>({ required: true });
const TIPOS = opcionesDeBotones(NOMBRES_DE_TIPO_DE_PARTO);

const posibles = computed(() => {
  const { historia, fecha } = edicion.value;
  return historia && serviciosDelParto(historia, fecha).length ? opcionesDeServicios(historia, fecha) : null;
});
const servicio = computed<string | null>({
  get: () => {
    const { historia, fecha, servicioElegido } = edicion.value;
    return historia ? servicioDelParto(historia, fecha, servicioElegido) : null;
  },
  set: (valor) => (edicion.value.servicioElegido = valor),
});

const quitar = (indice: number): void => {
  edicion.value.crias = edicion.value.crias.filter((_, posicion) => posicion !== indice);
};
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="`Parto${edicion.madre ? ` · ${edicion.madre.rotulo}` : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-parto" class="space-y-4" @submit.prevent="emit('guardar')">
      <SelectorDeOpciones v-model="edicion.tipo" leyenda="Tipo de parto" nombre="tipo-de-parto" :opciones="TIPOS" />
      <p v-if="edicion.tipo === 'aborto'" class="rounded-xl bg-trigo-50 p-3 text-sm dark:bg-tierra-800" role="note">
        {{ AVISO_DE_ABORTO }}
      </p>
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha del parto"
        tipo="date"
        :maximo="hoyEnIso()"
        requerido
        :error="errores.fecha"
      />
      <CampoSelector
        v-if="posibles"
        v-model="servicio"
        etiqueta="Servicio del que viene"
        ayuda="De él sale el padre de las crías."
        :opciones="posibles"
        requerido
        :error="errores.servicioId"
      />
      <p v-else-if="errores.servicioId" class="text-sm text-red-700 dark:text-red-400" role="alert">
        {{ errores.servicioId }}
      </p>
      <template v-if="permiteCriasVivas(edicion.tipo)">
        <CamposDeCria
          v-for="(cria, indice) in edicion.crias"
          :key="indice"
          :model-value="cria"
          :numero="indice + 1"
          :errores="errores"
          :unidad="unidad"
          :puede-quitar="edicion.crias.length > 1"
          @update:model-value="edicion.crias[indice] = $event"
          @quitar="quitar(indice)"
        />
        <BotonBase variante="secundario" :icono="Plus" @click="edicion.crias.push(criaNueva())">
          Agregar otra cría viva (mellizos)
        </BotonBase>
      </template>
      <p v-else class="rounded-xl bg-trigo-50 p-3 text-sm dark:bg-tierra-800" role="note">
        Un aborto o una cría que nace muerta no crea animales: solo queda anotado en el parto.
      </p>
      <CampoTexto
        v-model="edicion.criasMuertas"
        etiqueta="Crías que nacieron muertas"
        ayuda="Si la cría nació viva y murió después, regístrela arriba como viva y désela de baja."
        modo-de-entrada="numeric"
        sin-correccion
        :error="errores.criasMuertas"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-parto" :cargando="enviando">Registrar parto</BotonBase>
    </template>
  </VentanaModal>
</template>
