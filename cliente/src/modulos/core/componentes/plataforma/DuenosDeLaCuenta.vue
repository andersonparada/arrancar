<script setup lang="ts">
import { computed, ref } from 'vue';
import { usarDuenos } from '../../composables/plataforma/usar-duenos';
import type { CuentaPlataforma } from '../../servicios/plataforma.api';
import { formatearFechaHora } from '../../utilidades/formato';
import { conPuntoFinal } from '../../utilidades/frases';
import BotonBase from '../BotonBase.vue';
import CampoSelector from '../CampoSelector.vue';
import CampoTexto from '../CampoTexto.vue';
import VentanaModal from '../VentanaModal.vue';

/** Soporte → la cuenta → la empresa: quién es el dueño o representante legal. */
const duenos = usarDuenos();
const motivoDeRetiro = ref('');
const personas = computed(() =>
  duenos.vista.value.candidatos.map(({ id, nombre, usuario }) => ({ valor: id, texto: `${nombre} (${usuario})` })),
);
defineExpose({ abrir: (cuenta: CuentaPlataforma) => duenos.abrir(cuenta) });
</script>

<template>
  <VentanaModal :abierta="!!duenos.cuenta.value" titulo="Dueños" ancha @cerrar="duenos.cerrar">
    <div class="space-y-5">
      <CampoSelector
        :model-value="duenos.empresaId.value"
        etiqueta="Empresa"
        :opciones="duenos.opcionesDeEmpresa.value"
        @update:model-value="duenos.elegir($event ?? null)"
      />
      <p v-if="!duenos.vista.value.duenos.length" class="text-sm">Esta empresa no tiene dueño nombrado.</p>
      <ul v-else class="space-y-2">
        <li v-for="dueno in duenos.vista.value.duenos" :key="dueno.id" class="space-y-2 text-sm">
          <p class="font-semibold">{{ dueno.nombre }} ({{ dueno.usuario }})</p>
          <p class="wrap-anywhere">
            Desde {{ conPuntoFinal(formatearFechaHora(dueno.designadoEn)) }} {{ dueno.motivo }}
          </p>
          <BotonBase
            variante="secundario"
            pequeno
            :cargando="duenos.enviando.value"
            @click="duenos.retirar(dueno.id, motivoDeRetiro)"
          >
            Retirar
          </BotonBase>
        </li>
      </ul>
      <CampoTexto
        v-if="duenos.vista.value.duenos.length"
        v-model="motivoDeRetiro"
        etiqueta="Motivo para retirar"
        :error="duenos.errores.value.motivo"
      />
      <form class="space-y-3" novalidate @submit.prevent="duenos.nombrar">
        <p class="text-sm font-semibold">Nombrar un dueño</p>
        <CampoSelector
          v-model="duenos.nuevo.value.usuarioId"
          etiqueta="Persona"
          :opciones="personas"
          :error="duenos.errores.value.usuarioId"
        />
        <CampoTexto
          v-model="duenos.nuevo.value.motivo"
          etiqueta="Quién lo pidió y con qué se comprobó"
          ayuda="Por ejemplo: patente de comercio o nombramiento del representante legal."
          :error="duenos.errores.value.motivo"
        />
        <BotonBase tipo="submit" :cargando="duenos.enviando.value">Nombrar</BotonBase>
      </form>
    </div>
  </VentanaModal>
</template>
