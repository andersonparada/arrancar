<script setup lang="ts">
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { escribirEnTarjeta, type DiaEnEdicion, type TarjetaEnEdicion } from '../../composables/dia/edicion-del-dia';
import { malEscrito } from '../../composables/dia/numeros-del-dia';
import { enPlural } from '../../composables/dia/textos-del-dia';
import type { FormaDeLaPantalla, ModoDeCantidad } from '../../servicios/dias-de-cuadrilla.tipos';
import OpcionesDelDia from './OpcionesDelDia.vue';
import RepetirATodos from './RepetirATodos.vue';

/** A destajo: cada uno lo suyo o un total que reparte el sistema. Por hora, las mismas horas de un solo golpe. */
const props = defineProps<{ tarjeta: TarjetaEnEdicion; dia: DiaEnEdicion; forma: FormaDeLaPantalla }>();
const MODOS: Record<ModoDeCantidad, string> = { por_persona: 'Cada uno lo suyo', total_del_grupo: 'Total del grupo' };

const cambiarTotal = (valor: string | number | null | undefined) =>
  escribirEnTarjeta(props.tarjeta, { total: String(valor ?? '') });
const cambiarModo = (modo: ModoDeCantidad) => escribirEnTarjeta(props.tarjeta, { modo });
</script>

<template>
  <div class="space-y-2">
    <template v-if="forma.forma === 'destajo'">
      <OpcionesDelDia etiqueta="Cómo se cuenta" :opciones="MODOS" :elegida="tarjeta.modo" @elegir="cambiarModo" />
      <CampoTexto
        v-if="tarjeta.modo === 'total_del_grupo'"
        :model-value="tarjeta.total"
        :etiqueta="`Total del grupo (${enPlural(forma.unidad ?? 'tarea', 2)})`"
        modo-de-entrada="decimal"
        ayuda="El sistema lo reparte entre quienes están en la labor. Puede dejarlo en blanco y completarlo después."
        :error="malEscrito(tarjeta.total) ? 'Escriba un número como 180 o 12.50.' : undefined"
        @update:model-value="cambiarTotal"
      />
    </template>
    <RepetirATodos
      v-if="
        tarjeta.renglones.length > 1 &&
        (forma.forma === 'hora' || (forma.forma === 'destajo' && tarjeta.modo === 'por_persona'))
      "
      :tarjeta="tarjeta"
      :dia="dia"
      :forma="forma"
    />
  </div>
</template>
