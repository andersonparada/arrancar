<script setup lang="ts" generic="Valor extends string | number | null | undefined">
import { computed, ref } from 'vue';
import { numeroEscrito, textoDelNumero } from '../utilidades/numero-escrito';
import type { PropsDeCampo } from './campo-texto';
import CampoTexto from './CampoTexto.vue';

/**
 * Campo para un formulario que declara NÚMERO (`number`, `number | ''`, `string | number`). El tipo de `modelValue`
 * no deja enlazarlo a un campo de solo texto: ese va con `CampoTexto tipo="number"`.
 */
/** Falta una propiedad (y falla al compilar) si el campo enlazado solo admite texto: recibiría un número. */
type SoloSiAdmiteNumero<Tipo> = number extends Tipo ? object : { elCampoNoAdmiteNumero: never };

const props = defineProps<PropsDeCampo & { modelValue: Valor } & /* @vue-ignore */ SoloSiAdmiteNumero<Valor>>();
const emit = defineEmits<{ 'update:modelValue': [valor: Valor] }>();

const escrito = ref('');
const texto = computed<string | null>({
  get: () => textoDelNumero(props.modelValue, escrito.value),
  set: (nuevo) => {
    escrito.value = nuevo ?? '';
    emit('update:modelValue', numeroEscrito(escrito.value) as Valor);
  },
});
const delCampo = computed(() => ({ ...props, modelValue: undefined }));
</script>

<template>
  <CampoTexto v-bind="delCampo" v-model="texto" tipo="number" />
</template>
