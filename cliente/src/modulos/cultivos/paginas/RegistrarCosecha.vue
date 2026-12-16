<script setup lang="ts">
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeCosecha from '../componentes/cosechas/CamposDeCosecha.vue';
import CosechaRegistrada from '../componentes/cosechas/CosechaRegistrada.vue';
import { usarRegistroDeCosecha } from '../composables/cosechas/usar-registro-de-cosecha';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.registrarCosecha;
const registro = usarRegistroDeCosecha();
const { registrada, enviando, errores } = registro;
const router = useRouter();
const sesion = usarSesion();
const campo = { texto: 'Volver a Campo', ruta: { name: 'cultivos.campo' } };
const lista = sesion.puede('cultivos.cosechas.ver')
  ? { texto: `Volver a ${VENTANAS_CULTIVOS.cosechas.titulo}`, ruta: { name: 'cultivos.cosechas' } }
  : campo;
const irALaLista = () => router.push(lista.ruta);
const volverACampo = () => router.push(campo.ruta);
</script>

<template>
  <div class="mx-auto max-w-xl">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="lista" />
    <CosechaRegistrada
      v-if="registrada"
      :cosecha="registrada"
      @otra-igual="registro.otraIgual"
      @ir-a-la-lista="irALaLista"
      @volver-a-campo="volverACampo"
    />
    <form v-else class="space-y-5" novalidate @submit.prevent="registro.guardar">
      <CamposDeCosecha :registro="registro" />
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
      <div
        class="sticky bottom-0 -mx-4 flex gap-2 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:p-0 dark:bg-tierra-900/95"
      >
        <BotonBase tipo="submit" class="flex-1 sm:flex-none" :cargando="enviando">Guardar cosecha</BotonBase>
        <BotonBase variante="secundario" @click="irALaLista">Cancelar</BotonBase>
      </div>
    </form>
  </div>
</template>
