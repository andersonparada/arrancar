<script setup lang="ts">
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import CamposDePerdida from '../componentes/perdidas/CamposDePerdida.vue';
import PerdidaRegistrada from '../componentes/perdidas/PerdidaRegistrada.vue';
import VentanaDeActaDePerdida from '../componentes/perdidas/VentanaDeActaDePerdida.vue';
import { usarRegistroDePerdida } from '../composables/perdidas/usar-registro-de-perdida';
import { VENTANAS_CULTIVOS } from '../textos';

const ventana = VENTANAS_CULTIVOS.registrarPerdida;
const registro = usarRegistroDePerdida();
const { registrada, enviando, errores, acta } = registro;
const router = useRouter();
const sesion = usarSesion();
const campo = { texto: 'Volver a Campo', ruta: { name: 'cultivos.campo' } };
const lista = sesion.puede('cultivos.perdidas.ver')
  ? { texto: `Volver a ${VENTANAS_CULTIVOS.perdidas.titulo}`, ruta: { name: 'cultivos.perdidas' } }
  : campo;
const irALaLista = () => router.push(lista.ruta);
const volverACampo = () => router.push(campo.ruta);
</script>

<template>
  <div class="mx-auto max-w-xl">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" :volver="lista" />
    <PerdidaRegistrada
      v-if="registrada"
      :perdida="registrada"
      @otra="registro.otra"
      @ir-a-la-lista="irALaLista"
      @volver-a-campo="volverACampo"
      @adjuntar="registrada && acta.abrir(registrada)"
    />
    <form v-else class="space-y-5" novalidate @submit.prevent="registro.guardar">
      <CamposDePerdida :registro="registro" />
      <p v-if="errores.general" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ errores.general }}</p>
      <div
        class="sticky bottom-0 -mx-4 flex gap-2 bg-white/95 px-4 py-3 backdrop-blur sm:static sm:mx-0 sm:p-0 dark:bg-tierra-900/95"
      >
        <BotonBase tipo="submit" class="flex-1 sm:flex-none" :cargando="enviando">Guardar pérdida</BotonBase>
        <BotonBase variante="secundario" @click="irALaLista">Cancelar</BotonBase>
      </div>
    </form>
    <VentanaDeActaDePerdida
      v-model="acta.edicion.value"
      :errores="acta.errores.value"
      :enviando="acta.enviando.value"
      @cerrar="acta.cerrar"
      @guardar="acta.guardar"
    />
  </div>
</template>
