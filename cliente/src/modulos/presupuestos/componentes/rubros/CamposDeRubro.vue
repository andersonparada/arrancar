<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import DetallePlegable from '@/modulos/core/componentes/DetallePlegable.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { OPCIONES_DE_MIDE } from '../../composables/presupuestos/medidas';
import { admitePlanilla, cambiaElDinero, type EdicionDeRubro } from '../../composables/rubros/edicion-de-rubro';

/** Lo necesario a la vista (nombre y qué es); el resto, en «Más opciones», ya viene llenado. */
defineProps<{ errores: Record<string, string> }>();
const edicion = defineModel<EdicionDeRubro>({ required: true });
const sesion = usarSesion();
const SENTIDOS = [
  { valor: 'entra', texto: 'Entra (un préstamo que recibe)' },
  { valor: 'sale', texto: 'Sale (un retiro o una cuota)' },
];
</script>

<template>
  <div class="space-y-4">
    <CampoTexto
      v-model="edicion.nombre"
      etiqueta="Nombre"
      requerido
      :error="errores.nombre"
      ayuda="Por ejemplo «Luz», «Fertilizantes» o «Ventas»."
    />
    <CampoSelector
      v-model="edicion.mide"
      etiqueta="¿Qué es?"
      :opciones="opcionesDeLista(OPCIONES_DE_MIDE, false)"
      requerido
      :error="errores.mide"
    />
    <CampoSelector
      v-if="edicion.mide === 'solo_dinero'"
      v-model="edicion.sentido"
      etiqueta="¿El dinero entra o sale?"
      :opciones="SENTIDOS"
      :error="errores.sentido"
    />
    <CampoInterruptor
      v-if="admitePlanilla(edicion.mide) && sesion.moduloActivo('planilla')"
      v-model="edicion.esDePlanilla"
      etiqueta="Es el de la planilla"
      descripcion="Los sueldos y jornales aprobados se descuentan de este rubro. Aguinaldo y Bono 14 no."
    />
    <DetallePlegable :abrir="!!(errores.grupo || errores.orden || errores.motivo)">
      <summary class="cursor-pointer text-sm font-medium">Más opciones</summary>
      <div class="mt-3 space-y-4">
        <CampoTexto v-model="edicion.grupo" etiqueta="Grupo" :error="errores.grupo" />
        <CampoNumero v-model="edicion.orden" etiqueta="Orden en la lista" requerido :error="errores.orden" />
        <CampoInterruptor
          v-model="edicion.mueveDinero"
          etiqueta="Mueve dinero"
          descripcion="Apáguelo si se consume de lo que ya está en bodega."
        />
        <CampoInterruptor
          v-model="edicion.pagaIva"
          etiqueta="Paga IVA"
          descripcion="Apáguelo en lo que no lleva IVA, como los intereses."
        />
        <CampoTexto
          v-if="cambiaElDinero(edicion)"
          v-model="edicion.motivo"
          etiqueta="Motivo del cambio"
          ayuda="Obligatorio si el rubro ya está en un presupuesto en uso."
          :longitud-maxima="300"
          :error="errores.motivo"
        />
        <CampoInterruptor v-model="edicion.activo" etiqueta="Activo" />
      </div>
    </DetallePlegable>
  </div>
</template>
