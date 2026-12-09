<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeAnimal from '../componentes/animales/CamposDeAnimal.vue';
import { tituloDeAnimal } from '../composables/animales/filtros-del-hato';
import { usarFormularioDeAnimal } from '../composables/animales/usar-formulario-de-animal';
import { VENTANAS_GANADERIA } from '../textos';

/** Alta y corrección de un animal en página completa; sin `animalId` es un animal nuevo. */
const props = defineProps<{ animalId?: string }>();

const router = useRouter();
const formulario = usarFormularioDeAnimal(props.animalId ?? null);
const { edicion, catalogos, errores, enviando, esNuevo } = formulario;
const volver = props.animalId
  ? { texto: 'Volver a la ficha', ruta: { name: 'ganaderia.animales.ficha', params: { animalId: props.animalId } } }
  : { texto: 'Volver al hato', ruta: { name: 'ganaderia.hato' } };

async function guardar(): Promise<void> {
  const id = await formulario.guardar();
  if (id) await router.push({ name: 'ganaderia.animales.ficha', params: { animalId: id } });
}

/** Deja el formulario listo para el siguiente animal de la tanda y devuelve el foco al primer campo. */
async function guardarYSeguir(): Promise<void> {
  if (await formulario.guardar(true)) document.querySelector<HTMLInputElement>('form input')?.focus();
}
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardar">
    <EncabezadoPagina
      :titulo="esNuevo ? VENTANAS_GANADERIA.animales.nuevo : VENTANAS_GANADERIA.animales.editar"
      :descripcion="esNuevo ? undefined : tituloDeAnimal(edicion)"
      :volver="volver"
    />
    <p v-if="formulario.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <template v-else>
      <CamposDeAnimal v-model="edicion" :errores="errores" :catalogos="catalogos" :es-nuevo="esNuevo" />
      <div class="flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
        <BotonBase variante="secundario" @click="router.back()">Cancelar</BotonBase>
        <BotonBase v-if="esNuevo" variante="secundario" :cargando="enviando" @click="guardarYSeguir">
          Guardar y registrar otro
        </BotonBase>
        <BotonBase tipo="submit" :cargando="enviando">Guardar</BotonBase>
      </div>
    </template>
  </form>
</template>
