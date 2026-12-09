<script setup lang="ts">
import { useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDeAplicacion from '../componentes/aplicaciones/CamposDeAplicacion.vue';
import AplicacionRegistrada from '../componentes/aplicaciones/AplicacionRegistrada.vue';
import { usarRegistroDeAplicacion } from '../composables/aplicaciones/usar-registro-de-aplicacion';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.aplicarInsumos;
const registro = usarRegistroDeAplicacion();
const { registrada, enviando, errores } = registro;
const router = useRouter();
const campo = { texto: `Volver a ${VENTANAS_CULTIVOS.campo.titulo}`, ruta: { name: 'cultivos.campo' } };
const irAlCampo = () => router.push(campo.ruta);
</script>

<template>
  <div class="mx-auto max-w-xl">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="campo" />
    <AplicacionRegistrada
      v-if="registrada"
      :aplicacion="registrada"
      @otra-igual="registro.otraIgual"
      @ir-al-campo="irAlCampo"
    />
    <form v-else class="space-y-5" novalidate @submit.prevent="registro.guardar">
      <CamposDeAplicacion :registro="registro" />
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
      <div
        class="sticky bottom-0 -mx-4 flex gap-2 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:p-0 dark:bg-tierra-900/95"
      >
        <BotonBase tipo="submit" class="flex-1 sm:flex-none" :cargando="enviando">Guardar aplicación</BotonBase>
        <BotonBase variante="secundario" @click="irAlCampo">Cancelar</BotonBase>
      </div>
    </form>
  </div>
</template>
