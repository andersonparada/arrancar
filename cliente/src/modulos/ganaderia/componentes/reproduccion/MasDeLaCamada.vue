<script setup lang="ts">
import { computed } from 'vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import type { EdicionDeCamada } from '../../composables/reproduccion/edicion-de-camada';
import { opcionesDeServicios, servicioDelParto } from '../../composables/reproduccion/servicio-del-parto';
import { NOMBRES_DE_TIPO_DE_PARTO, opcionesDeBotones } from '../../composables/reproduccion/textos-de-reproduccion';
import SelectorDeOpciones from './SelectorDeOpciones.vue';

/** Lo que no siempre se anota del parto de una cerda: muertos, momias, peso, cómo fue y de qué servicio viene. */
const props = defineProps<{ errores: Record<string, string>; unidad: string }>();
const edicion = defineModel<EdicionDeCamada>({ required: true });
const TIPOS = opcionesDeBotones({ ...NOMBRES_DE_TIPO_DE_PARTO, nacido_muerto: 'Nacieron muertos' });
const conError = computed(() =>
  ['criasMuertas', 'criasMomificadas', 'pesoTotalKg', 'tipo', 'servicioId'].some((campo) => props.errores[campo]),
);
const servicios = computed(() => {
  const { historia, fecha } = edicion.value;
  return historia ? opcionesDeServicios(historia, fecha) : [];
});
const servicio = computed<string | null>({
  get: () => {
    const { historia, fecha, servicioElegido } = edicion.value;
    return historia ? servicioDelParto(historia, fecha, servicioElegido) : null;
  },
  set: (valor) => (edicion.value.servicioElegido = valor),
});
</script>

<template>
  <DetallePlegable :abrir="conError">
    <summary class="min-h-11 cursor-pointer py-2 text-sm font-medium">Más: muertos, momias, peso</summary>
    <div class="space-y-4 pt-2">
      <div class="grid grid-cols-2 gap-3">
        <CampoTexto
          v-model="edicion.criasMuertas"
          etiqueta="Nacidos muertos"
          modo-de-entrada="numeric"
          autocompletar="off"
          :error="errores.criasMuertas"
        />
        <CampoTexto
          v-model="edicion.criasMomificadas"
          etiqueta="Momias"
          modo-de-entrada="numeric"
          autocompletar="off"
          :error="errores.criasMomificadas"
        />
      </div>
      <CampoTexto
        v-model="edicion.pesoTotalKg"
        :etiqueta="`Peso de toda la camada (${unidad}, opcional)`"
        modo-de-entrada="decimal"
        autocompletar="off"
        :error="errores.pesoTotalKg"
      />
      <SelectorDeOpciones v-model="edicion.tipo" leyenda="Cómo fue" nombre="tipo-de-camada" :opciones="TIPOS" />
      <CampoSelector
        v-if="servicios.length > 1"
        v-model="servicio"
        etiqueta="De qué servicio viene"
        :opciones="servicios"
        :error="errores.servicioId"
      />
    </div>
  </DetallePlegable>
</template>
