<script setup lang="ts">
import { Ban, Scale } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import {
  detallesDeConteo,
  marcaDelConteo,
  seAnuloSuAjuste,
  seOfreceAjustar,
  textoDelAjuste,
  tituloDeConteo,
} from '../../composables/dinero-guardado/vista-del-dinero';
import type { AjusteDeConteo, ConteoDeDinero } from '../../servicios/tipos-de-dinero-guardado';
import { PERMISOS_DEL_DINERO, TEXTOS_DE_AJUSTE } from '../../textos-de-dinero-guardado';

/** Un conteo con lo que se ve de él según el permiso, sus ajustes y lo que se puede hacer. */
defineProps<{ conteo: ConteoDeDinero; esElUltimo: boolean }>();
const emit = defineEmits<{ ajustar: []; anular: [ajuste: AjusteDeConteo] }>();
</script>

<template>
  <TarjetaDeRegistro
    :titulo="tituloDeConteo(conteo)"
    :detalles="detallesDeConteo(conteo)"
    :permiso="PERMISOS_DEL_DINERO.ajustar"
    :insignia="marcaDelConteo(conteo) ?? undefined"
    sin-editar
  >
    <template #acciones-extra>
      <div class="w-full space-y-2">
        <div v-for="ajuste in conteo.ajustes" :key="ajuste.id" class="space-y-1 text-sm">
          <p class="wrap-break-word">{{ textoDelAjuste(ajuste) }}</p>
          <div v-if="ajuste.estado === 'vigente'" v-permiso="PERMISOS_DEL_DINERO.anularAjuste" class="text-right">
            <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular', ajuste)">
              Anular el ajuste
            </BotonBase>
          </div>
        </div>
        <p v-if="seAnuloSuAjuste(conteo)" class="text-xs text-tierra-500">{{ TEXTOS_DE_AJUSTE.anuladoYa }}</p>
        <div v-if="seOfreceAjustar(conteo, esElUltimo)" v-permiso="PERMISOS_DEL_DINERO.ajustar" class="text-right">
          <BotonBase variante="secundario" pequeno :icono="Scale" @click="emit('ajustar')">
            Explicar la diferencia
          </BotonBase>
        </div>
      </div>
    </template>
  </TarjetaDeRegistro>
</template>
