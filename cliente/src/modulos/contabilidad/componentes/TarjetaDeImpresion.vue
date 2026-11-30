<script setup lang="ts">
import { computed } from 'vue';
import { Ban, Download, FileDown } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import InsigniaBase from '@/modulos/core/componentes/InsigniaBase.vue';
import TarjetaDeRegistro from '@/modulos/core/componentes/TarjetaDeRegistro.vue';
import { formatearFechaHora } from '@/modulos/core/utilidades/formato';
import { descripcionDelRango, textoDeFolios } from '../composables/edicion-de-impresion';
import type { Impresion } from '../servicios/impresiones.api';
import { MODOS_DE_IMPRESION } from '../textos';

/** Una impresión en definitiva: sus folios, sus archivos y, si se dañó una hoja, anularla. */
const props = defineProps<{ impresion: Impresion; descargando: boolean }>();
const emit = defineEmits<{ pdf: []; anexo: []; constancia: []; anular: [] }>();
const detalles = computed(() => {
  const i = props.impresion;
  const lista = [
    { etiqueta: 'Meses', valor: descripcionDelRango(i), largo: true },
    { etiqueta: 'Folios', valor: `${textoDeFolios(i.folioDesde, i.folioHasta)} (${i.paginas} hojas)` },
    { etiqueta: 'Impresa', valor: formatearFechaHora(i.creadoEn) },
  ];
  if (i.libro === 'diario') lista.push({ etiqueta: 'Modo', valor: MODOS_DE_IMPRESION[i.modo], largo: false });
  if (i.motivo) lista.push({ etiqueta: 'Motivo de la anulación', valor: i.motivo, largo: true });
  return lista;
});
</script>

<template>
  <TarjetaDeRegistro
    :titulo="impresion.nombreDelLibro"
    :detalles="detalles"
    permiso="contabilidad.impresiones.ver"
    sin-editar
  >
    <template #acciones-extra>
      <BotonBase variante="fantasma" pequeno :icono="Download" :deshabilitado="descargando" @click="emit('pdf')">
        PDF
      </BotonBase>
      <BotonBase
        v-if="impresion.tieneAnexo"
        variante="fantasma"
        pequeno
        :icono="FileDown"
        :deshabilitado="descargando"
        @click="emit('anexo')"
      >
        Anexo
      </BotonBase>
      <BotonBase
        v-if="impresion.anulada && impresion.tieneConstancia"
        variante="fantasma"
        pequeno
        :icono="FileDown"
        :deshabilitado="descargando"
        @click="emit('constancia')"
      >
        Constancia
      </BotonBase>
      <span v-if="!impresion.anulada" v-permiso="'contabilidad.impresiones.anular'" class="contents">
        <BotonBase variante="fantasma" pequeno :icono="Ban" @click="emit('anular')">Anular</BotonBase>
      </span>
    </template>
    <template v-if="impresion.anulada" #destacado>
      <InsigniaBase tono="rojo" class="mt-1">Anulada</InsigniaBase>
    </template>
  </TarjetaDeRegistro>
</template>
