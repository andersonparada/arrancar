<script setup lang="ts">
import { computed, defineAsyncComponent } from 'vue';
import { modulosCliente } from '@/modulos/indice';
import { heredadoDe, opcionesPorNombre, textoDelValor } from '../../composables/configuracion/control-de-variable';
import {
  editorDeConfiguracion,
  formatoDeConfiguracion,
} from '../../composables/configuracion/editores-de-configuracion';
import type { NivelEditable, VariableConfiguracion } from '../../servicios/configuracion.api';
import { TEXTOS_CONFIGURACION } from '../../textos';
import CampoInterruptor from '../CampoInterruptor.vue';
import CampoNumero from '../CampoNumero.vue';
import CampoSelector from '../CampoSelector.vue';
import CampoTexto from '../CampoTexto.vue';
import CasillasDeNivel from './CasillasDeNivel.vue';

/** El control con que se edita una variable en un nivel: el propio del módulo o el que diga `variable.control`. */
const props = defineProps<{ variable: VariableConfiguracion; nivel: NivelEditable }>();
const valor = defineModel<unknown>({ required: true });

const cargadorDelEditor = editorDeConfiguracion(modulosCliente, props.variable.clave);
/** El editor propio que un módulo aporta para esta variable, si lo hay. */
const Editor = cargadorDelEditor ? defineAsyncComponent(cargadorDelEditor) : null;

const etiqueta = computed(() => `Por ${props.nivel}`);
const heredado = computed(() => heredadoDe(props.variable, props.nivel));
const textoHeredado = computed(() => {
  const formato = formatoDeConfiguracion(modulosCliente, props.variable.clave);
  return `Heredado: ${textoDelValor(props.variable, heredado.value, formato)}`;
});
/** La nota solo aparece sin valor escrito: dice qué se hereda, o que el nivel quedó guardado en blanco. */
const nota = computed(() => {
  if (valor.value !== null) return undefined;
  return props.variable.valores[props.nivel] === null ? 'Guardado en blanco.' : textoHeredado.value;
});
const opciones = computed(() => {
  const { control } = props.variable;
  if (control.tipo !== 'opcion') return [];
  const fijas = opcionesPorNombre(control.opciones).map((o) => ({ valor: o.valor, texto: o.etiqueta }));
  return [{ valor: null, texto: textoHeredado.value }, ...fijas];
});
/** El valor de una variable de texto o de fecha; las de número usan `CampoNumero`. */
const textoGuardado = computed(() => (typeof valor.value === 'string' ? valor.value : ''));
/** Un texto largo (por ejemplo, el mensaje del aviso de pago) se edita en varias líneas. */
const esTextoLargo = computed(() => String(props.variable.predeterminado ?? '').length > 80);
</script>

<template>
  <component :is="Editor" v-if="Editor" v-model="valor" :variable="variable" :nivel="nivel" />
  <CampoInterruptor
    v-else-if="variable.control.tipo === 'si_no'"
    :model-value="Boolean(valor ?? heredado)"
    :etiqueta="etiqueta"
    :descripcion="nota"
    @update:model-value="valor = $event"
  />
  <CampoSelector
    v-else-if="variable.control.tipo === 'opcion'"
    :model-value="(valor as string | number | null) ?? null"
    :etiqueta="etiqueta"
    :opciones="opciones"
    @update:model-value="valor = $event"
  />
  <CasillasDeNivel
    v-else-if="variable.control.tipo === 'opciones'"
    v-model="valor"
    :etiqueta="etiqueta"
    :opciones="variable.control.opciones"
    :heredado="heredado"
    :nota="nota"
  />
  <CampoNumero
    v-else-if="variable.control.tipo === 'numero'"
    :model-value="(valor as string | number | null) ?? null"
    :etiqueta="etiqueta"
    paso="any"
    :placeholder="textoHeredado"
    @update:model-value="valor = $event"
  />
  <CampoTexto
    v-else-if="variable.control.tipo !== 'otro'"
    :model-value="textoGuardado"
    :etiqueta="etiqueta"
    :tipo="variable.control.tipo === 'fecha' ? 'date' : 'text'"
    :multilinea="esTextoLargo"
    :placeholder="textoHeredado"
    @update:model-value="valor = $event"
  />
  <p v-else class="text-sm text-tierra-600 dark:text-tierra-300">{{ TEXTOS_CONFIGURACION.soloLectura }}</p>
</template>
