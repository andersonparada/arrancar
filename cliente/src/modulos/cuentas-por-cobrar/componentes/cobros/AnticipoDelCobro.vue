<script setup lang="ts" generic="T extends CamposDelAnticipo">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import type { CamposDelAnticipo } from '../../composables/cobros/edicion-de-cobro';
import { NOMBRES_DE_NATURALEZA } from '../../textos-de-cobros';
import type { NaturalezaDeAnticipo } from '../../servicios/tipos-de-cobros';

/**
 * Lo que se pide cuando el dinero no cubre ninguna factura (un anticipo): si es por un bien o por un servicio y, en un
 * servicio, el contrato, la fecha pactada y el recibo de anticipo si ya se emitió. El servidor dice qué avisos aplican.
 */
defineProps<{ errores: Record<string, string>; explicacion?: string }>();
const edicion = defineModel<T>({ required: true });
const naturalezas: { valor: NaturalezaDeAnticipo | null; texto: string }[] = [
  { valor: null, texto: 'Elija si es un bien o un servicio' },
  { valor: 'bien', texto: NOMBRES_DE_NATURALEZA.bien },
  { valor: 'servicio', texto: NOMBRES_DE_NATURALEZA.servicio },
];
</script>

<template>
  <TarjetaBase class="space-y-4">
    <div>
      <h2 class="font-semibold">Este dinero es un anticipo</h2>
      <p class="mt-1 text-sm text-tierra-600 dark:text-tierra-300">
        {{
          explicacion ??
          'No cubre ninguna factura, así que queda a favor del cliente. Cuéntenos de qué es para dejarlo bien registrado.'
        }}
      </p>
    </div>
    <div class="grid grid-cols-1 gap-4 sm:grid-cols-2">
      <CampoSelector
        v-model="edicion.naturaleza"
        etiqueta="¿Se adelantó un bien o un servicio?"
        :opciones="naturalezas"
        requerido
        :error="errores.naturaleza"
      />
      <template v-if="edicion.naturaleza === 'servicio'">
        <CampoTexto v-model="edicion.referenciaDeContrato" etiqueta="Contrato o referencia" :longitud-maxima="100" />
        <CampoTexto
          v-model="edicion.fechaPactada"
          etiqueta="Fecha en que se prestará el servicio"
          tipo="date"
          requerido
          :error="errores.fechaPactada"
        />
        <CampoTexto
          v-model="edicion.autorizacionDelRecibo"
          etiqueta="Autorización del recibo de anticipo"
          ayuda="Solo si ya emitió el recibo de anticipo: escriba también su serie y número."
          sin-correccion
        />
        <CampoTexto v-model="edicion.serieDelRecibo" etiqueta="Serie del recibo de anticipo" :longitud-maxima="30" />
        <CampoTexto v-model="edicion.numeroDelRecibo" etiqueta="Número del recibo de anticipo" :longitud-maxima="30" />
      </template>
    </div>
  </TarjetaBase>
</template>
