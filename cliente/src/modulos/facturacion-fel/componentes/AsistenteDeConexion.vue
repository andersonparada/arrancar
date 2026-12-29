<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { TITULOS_DE_PASO, type EdicionDeConexion } from '../composables/edicion-de-conexion';
import type { Certificador } from '../servicios/conexiones.api';
import PasoDeDatosDelCertificador from './PasoDeDatosDelCertificador.vue';
import PasoDeElegirCertificador from './PasoDeElegirCertificador.vue';

const props = defineProps<{ certificadores: Certificador[]; errores: Record<string, string>; enviando: boolean }>();
const edicion = defineModel<EdicionDeConexion>({ required: true });
const emit = defineEmits<{ continuar: []; cerrar: [] }>();

const BOTON = { certificador: 'Continuar', datos: 'Guardar y continuar', probar: 'Probar' };
const elegido = computed(() => props.certificadores.find((uno) => uno.clave === edicion.value.certificador));
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" :titulo="TITULOS_DE_PASO[edicion.paso]" @cerrar="emit('cerrar')">
    <form id="asistente-de-conexion" @submit.prevent="emit('continuar')">
      <PasoDeElegirCertificador
        v-if="edicion.paso === 'certificador'"
        v-model="edicion"
        :certificadores="certificadores"
        :errores="errores"
      />
      <PasoDeDatosDelCertificador
        v-else-if="edicion.paso === 'datos'"
        v-model="edicion"
        :certificador="elegido"
        :errores="errores"
      />
      <p v-else class="text-sm" role="status">
        {{ edicion.prueba?.mensaje ?? 'Toque «Probar» para comprobar que su certificador responde.' }}
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">
        {{ edicion.prueba?.correcta ? 'Listo' : 'Cancelar' }}
      </BotonBase>
      <BotonBase v-if="certificadores.length" :cargando="enviando" @click="emit('continuar')">
        {{ BOTON[edicion.paso] }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
