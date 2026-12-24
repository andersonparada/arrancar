<script setup lang="ts">
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import { MAXIMO_DEL_MOTIVO_DE_RECHAZO, type EdicionDeRechazo } from '../../composables/cobros/edicion-de-rechazo';
import DebitoDelRechazo from './DebitoDelRechazo.vue';
import PreguntaDeLaCaja from './PreguntaDeLaCaja.vue';

/** El banco rechazó el cheque: fecha, motivo, qué hizo el banco y el resumen de lo que va a pasar. */
defineProps<{
  abierta: boolean;
  enviando: boolean;
  errores: Record<string, string>;
  resumen: string[];
  impedimento: string | null;
  pideDebito: boolean;
  cuentas: { valor: string | null; texto: string }[];
  avisoDeCuentas: string | null;
  /** Con nombre, el cheque puede seguir en la caja de ese responsable y hay que preguntar. */
  responsableDeLaCaja: string | null;
  avisoDeLaCaja: string | null;
  /** Ya se sabe en cuántos recibos salió el cheque y qué se devolvió; antes no se puede confirmar. */
  preparada: boolean;
  /** La cuenta lleva Bancos: ahí se anota la comisión que cobre el banco. */
  conBancos: boolean;
  /** El cheque se cobró sin caja ni banco. */
  directo: boolean;
  hoy: string;
}>();
const edicion = defineModel<EdicionDeRechazo>({ required: true });
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
</script>

<template>
  <VentanaModal :abierta="abierta" titulo="El banco rechazó el cheque" @cerrar="emit('cerrar')">
    <p v-if="impedimento" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ impedimento }}</p>
    <form v-else id="formulario-de-rechazo" class="space-y-4" novalidate @submit.prevent="emit('guardar')">
      <CampoTexto
        v-model="edicion.fecha"
        etiqueta="Fecha en que lo rechazó"
        tipo="date"
        :maximo="hoy"
        requerido
        :error="errores.fecha"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo del rechazo"
        placeholder="Sin fondos"
        requerido
        :longitud-maxima="MAXIMO_DEL_MOTIVO_DE_RECHAZO"
        ayuda="Se ve en el recibo y queda en la auditoría."
        :error="errores.motivo"
      />
      <p v-if="avisoDeLaCaja" class="text-sm text-red-700 dark:text-red-400" role="alert">{{ avisoDeLaCaja }}</p>
      <PreguntaDeLaCaja
        v-if="responsableDeLaCaja"
        v-model="edicion"
        :responsable="responsableDeLaCaja"
        :error="errores.yaSalioDeLaCaja"
      />
      <DebitoDelRechazo
        v-if="pideDebito"
        v-model="edicion"
        :cuentas="cuentas"
        :aviso-de-cuentas="avisoDeCuentas"
        :errores="errores"
        :directo="directo"
      />
      <div class="rounded-lg bg-red-50 p-3 text-sm text-red-900 dark:bg-red-950 dark:text-red-200" role="note">
        <ul class="list-disc space-y-1 pl-4">
          <li v-for="frase in resumen" :key="frase">{{ frase }}</li>
        </ul>
      </div>
      <p class="text-sm text-tierra-600 dark:text-tierra-300">
        Guarde el cheque con la razón del banco. Entrégueselo al cliente solo cuando pague. Si le cobra un recargo al
        cliente, emita una nota de débito.
        <template v-if="conBancos">La comisión que le cobre el banco anótela en la cuenta.</template>
      </p>
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase
        v-if="!impedimento"
        variante="peligro"
        tipo="submit"
        form="formulario-de-rechazo"
        :cargando="enviando"
        :deshabilitado="!preparada"
      >
        Registrar el rechazo
      </BotonBase>
    </template>
  </VentanaModal>
</template>
