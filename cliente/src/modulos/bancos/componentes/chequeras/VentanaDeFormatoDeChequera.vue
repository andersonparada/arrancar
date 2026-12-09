<script setup lang="ts">
import { RouterLink } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { EdicionDelAjusteFino } from '../../composables/chequeras/ajuste-fino';
import { rangoDeChequera } from '../../composables/chequeras/detalles-de-chequera';
import type { Chequera } from '../../servicios/chequeras.api';
import type { FormatoDeLaChequeraDetalle } from '../../servicios/tipos-de-formatos-de-cheque';
import SeccionDeAjusteFino from './SeccionDeAjusteFino.vue';
import SeccionDePruebaDeChequera from './SeccionDePruebaDeChequera.vue';

/** El estado del ajuste fino de la chequera abierta (lo arma `usarFormatoDeChequera`). */
interface AjusteFino {
  detalle: FormatoDeLaChequeraDetalle | null;
  cargando: boolean;
  cambio: boolean;
  problemas: string[];
}

/**
 * El formato de impresión de una chequera: con qué se imprime, su ajuste fino y su prueba de alineación. El ajuste y la
 * prueba solo se ofrecen sobre el formato que la chequera ya tiene guardado.
 */
defineProps<{
  chequera: Chequera | null;
  opciones: OpcionBuscable<string>[];
  enviando: boolean;
  errores: Record<string, string>;
  ajuste: AjusteFino;
  ajustable: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: []; 'quitar-ajuste': [] }>();
const valor = defineModel<string>({ required: true });
const edicion = defineModel<EdicionDelAjusteFino | null>('edicion', { required: true });
</script>

<template>
  <VentanaModal
    :abierta="!!chequera"
    ancha
    :titulo="`Formato de impresión de la chequera ${chequera ? rangoDeChequera(chequera) : ''}`"
    @cerrar="emit('cerrar')"
  >
    <form id="form-formato-de-chequera" class="space-y-4" @submit.prevent="emit('guardar')">
      <CampoSelector
        v-model="valor"
        etiqueta="Se imprimen con"
        :opciones="opciones"
        :error="errores.formatoDeChequeId ?? errores.plantillaDeCheque"
      />
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        El formato dice dónde cae cada dato en el papel. Sin formato no se pueden imprimir los cheques de esta chequera.
        Cambiarlo no afecta a los cheques ya impresos: su historia guarda el formato que se usó.
      </p>
      <p v-if="ajuste.cargando" class="text-sm text-tierra-500" role="status">Leyendo el ajuste y la prueba…</p>
      <template v-else-if="ajuste.detalle && edicion">
        <p v-if="!ajustable" class="rounded-lg bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
          Cambió el formato: guárdelo primero y luego podrá ajustarlo y probarlo.
        </p>
        <template v-else>
          <SeccionDeAjusteFino
            v-model="edicion"
            :detalle="ajuste.detalle"
            :problemas="ajuste.problemas"
            @quitar-todo="emit('quitar-ajuste')"
          />
          <SeccionDePruebaDeChequera :detalle="ajuste.detalle" :hay-cambios="ajuste.cambio" />
        </template>
      </template>
      <RouterLink
        v-permiso="'bancos.formatos-de-cheque.ver'"
        :to="{ name: 'bancos.formatos-de-cheque' }"
        class="text-sm font-medium text-campo-700 hover:underline dark:text-campo-400"
      >
        Administrar los formatos de cheque
      </RouterLink>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-formato-de-chequera" :cargando="enviando">Guardar</BotonBase>
    </template>
  </VentanaModal>
</template>
