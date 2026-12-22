<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { AYUDA_DE_AJUSTE_DE_NETO, type EdicionDeAjuste } from '../../composables/planillas/edicion-de-ajuste';

/** Cambiar a mano el monto de una línea de un recibo: queda con su motivo y recalcula los aportes y el neto de la persona. */
defineProps<{ errores: Record<string, string>; enviando: boolean }>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAjuste>({ required: true });
</script>

<template>
  <VentanaModal :abierta="edicion.abierta" titulo="Ajustar una línea" @cerrar="emit('cerrar')">
    <form id="form-ajuste" class="space-y-4" @submit.prevent="emit('guardar')">
      <p class="text-sm text-tierra-700 dark:text-tierra-200">
        {{ edicion.nombreDelConcepto }} de <strong>{{ edicion.nombreDelTrabajador }}</strong
        >: hoy vale {{ formatearMonto(edicion.montoActual) }}. Si vuelve a calcular la planilla, este ajuste se pierde.
      </p>
      <p v-if="edicion.esAjusteDeNeto" class="text-sm text-tierra-700 dark:text-tierra-200" role="note">
        {{ AYUDA_DE_AJUSTE_DE_NETO }}
      </p>
      <p v-if="edicion.saldoDesconocido" class="text-sm text-trigo-800 dark:text-trigo-200">
        Confirme el saldo con el acreedor antes de ajustar.
      </p>
      <CampoTexto
        v-model="edicion.monto"
        etiqueta="Monto nuevo (Q)"
        requerido
        modo-de-entrada="decimal"
        :error="errores.monto"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        :longitud-maxima="300"
        :error="errores.motivo"
        ayuda="Por ejemplo: acuerdo con la persona por horas pagadas de más el mes pasado."
      />
      <CampoTexto
        v-if="edicion.pidePeticion"
        v-model="edicion.peticionDePagoAnticipado"
        etiqueta="Número o fecha del papel en que pidió pagar antes"
        requerido
        :longitud-maxima="60"
        :error="errores.peticionDePagoAnticipado"
        ayuda="Solo se cobra más que la cuota si la persona lo pidió por escrito. Queda en la línea y en la auditoría."
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-ajuste" :cargando="enviando">Ajustar</BotonBase>
    </template>
  </VentanaModal>
</template>
