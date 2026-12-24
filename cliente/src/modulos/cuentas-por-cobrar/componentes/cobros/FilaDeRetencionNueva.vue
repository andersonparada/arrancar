<script setup lang="ts">
import { Trash2 } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { RetencionNuevaEditada } from '../../composables/cobros/edicion-de-cobro';
import type { AvisoDeRetencion } from '../../composables/cobros/retencion-parecida';
import type { ReglaDeRetencionInformada } from '../../servicios/tipos-de-cobros';
import { NOMBRES_DE_REGLA } from '../../textos-de-cobros';

/** Una retención que el cliente descontó y que se informa aquí: a qué factura, de qué clase, sobre qué base y cuánto. */
defineProps<{
  facturas: { valor: string | null; texto: string }[];
  numero: number;
  aviso?: AvisoDeRetencion | null;
}>();
const retencion = defineModel<RetencionNuevaEditada>({ required: true });
defineEmits<{ quitar: [] }>();
const reglas: { valor: ReglaDeRetencionInformada | null; texto: string }[] = [
  { valor: null, texto: 'Elija la clase de retención' },
  ...(Object.keys(NOMBRES_DE_REGLA) as ReglaDeRetencionInformada[])
    .map((valor) => ({ valor, texto: NOMBRES_DE_REGLA[valor] }))
    .sort((a, b) => a.texto.localeCompare(b.texto, 'es')),
];
</script>

<template>
  <li class="space-y-3 rounded-xl p-3 ring-1 ring-tierra-200 dark:ring-tierra-700">
    <div class="grid grid-cols-1 gap-3 sm:grid-cols-2">
      <CampoSelector
        v-model="retencion.cargoId"
        :etiqueta="`Factura de la retención ${numero}`"
        :opciones="facturas"
        requerido
      />
      <CampoSelector v-model="retencion.regla" etiqueta="Clase de retención" :opciones="reglas" requerido />
      <CampoTexto
        v-model="retencion.base"
        etiqueta="Base sobre la que retuvo"
        ayuda="La base es la del documento completo, aunque solo quede un saldo."
        modo-de-entrada="decimal"
        requerido
      />
      <CampoTexto v-model="retencion.monto" etiqueta="Monto retenido" modo-de-entrada="decimal" requerido />
      <CampoTexto
        v-model="retencion.motivo"
        class="sm:col-span-2"
        etiqueta="Motivo (opcional)"
        :longitud-maxima="300"
      />
    </div>
    <p
      v-if="aviso"
      role="status"
      class="text-sm"
      :class="aviso.grave ? 'text-red-700 dark:text-red-400' : 'text-amber-700 dark:text-amber-400'"
    >
      {{ aviso.texto }}
    </p>
    <div class="flex justify-end">
      <BotonBase variante="fantasma" pequeno :icono="Trash2" @click="$emit('quitar')">Quitar esta retención</BotonBase>
    </div>
  </li>
</template>
