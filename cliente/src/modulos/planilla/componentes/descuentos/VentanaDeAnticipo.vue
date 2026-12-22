<script setup lang="ts">
import { computed } from 'vue';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import VentanaModal from '@/modulos/core/componentes/VentanaModal.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { planillasDelAnticipo, type EdicionDeAnticipo } from '../../composables/descuentos/edicion-de-anticipo';
import CamposDelPagoDeAnticipo from './CamposDelPagoDeAnticipo.vue';

/** Registrar un anticipo y pagarlo en el mismo paso; antes de pagar se muestra qué va a pasar con el dinero. */
defineProps<{
  errores: Record<string, string>;
  enviando: boolean;
  opcionesDePersonas: OpcionDeRegistro[];
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  bancosActivo: boolean;
  personaFija: boolean;
  nombreDeLaPersona: string;
  /** La empresa tiene activados los vales del período. */
  conVales: boolean;
}>();
const emit = defineEmits<{ cerrar: []; guardar: [] }>();
const edicion = defineModel<EdicionDeAnticipo>({ required: true });

const planillas = computed(() => planillasDelAnticipo(edicion.value.monto, edicion.value.cuota));
</script>

<template>
  <VentanaModal
    :abierta="edicion.abierta"
    :titulo="edicion.paraQueOtroPague ? 'Registrar un anticipo' : 'Registrar y pagar un anticipo'"
    ancha
    @cerrar="emit('cerrar')"
  >
    <form id="form-anticipo" class="space-y-4" @submit.prevent="emit('guardar')">
      <p v-if="personaFija" class="text-sm font-semibold">{{ nombreDeLaPersona }}</p>
      <CampoSelector
        v-else
        v-model="edicion.trabajadorId"
        etiqueta="Persona"
        requerido
        :opciones="opcionesDePersonas"
        :error="errores.trabajadorId"
      />
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.monto"
          etiqueta="Monto del anticipo"
          requerido
          modo-de-entrada="decimal"
          placeholder="0.00"
          :error="errores.monto"
        />
        <CampoTexto
          v-if="!edicion.valeDelPeriodo"
          v-model="edicion.cuota"
          etiqueta="Cuota de cada planilla"
          modo-de-entrada="decimal"
          placeholder="0.00"
          :ayuda="
            planillas
              ? `Se descuenta en ${planillas} ${planillas === 1 ? 'planilla' : 'planillas'}.`
              : 'Vacía: el sistema reparte el monto según el plazo mínimo de la empresa (CT art. 99) y se lo muestra antes de confirmar. Para descontar en menos planillas hace falta que el trabajador lo pida por escrito (marque la autorización).'
          "
          :error="errores.cuota"
        />
      </div>
      <CampoInterruptor
        v-if="conVales"
        v-model="edicion.valeDelPeriodo"
        etiqueta="Vale del período"
        descripcion="Se descuenta completo en la planilla de su fecha, sin cuota."
      />
      <CampoInterruptor
        v-if="!edicion.valeDelPeriodo"
        v-model="edicion.autorizacionEscrita"
        etiqueta="La persona pidió por escrito descontarlo en menos períodos del mínimo"
        descripcion="Solo si la cuota es mayor que la que da el plazo mínimo de la empresa; guarde el documento firmado."
      />
      <CampoInterruptor
        v-model="edicion.paraQueOtroPague"
        etiqueta="Registrar para que otra persona lo pague"
        descripcion="No se pide el medio de pago. Queda por pagar y no se descuenta hasta que alguien con acceso a Bancos o a la caja entregue el dinero."
      />
      <CamposDelPagoDeAnticipo
        v-if="!edicion.paraQueOtroPague"
        v-model="edicion"
        :errores="errores"
        :cuentas="cuentas"
        :chequeras="chequeras"
        :bancos-activo="bancosActivo"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo (opcional)"
        multilinea
        :longitud-maxima="300"
        ayuda="Si usted registra y paga a la vez, aquí puede dejar la razón; queda en el rastro."
        :error="errores.motivo"
      />
    </form>
    <template #pie>
      <BotonBase variante="secundario" @click="emit('cerrar')">Cancelar</BotonBase>
      <BotonBase tipo="submit" form="form-anticipo" :cargando="enviando">
        {{ edicion.paraQueOtroPague ? 'Revisar y registrar' : 'Revisar y pagar' }}
      </BotonBase>
    </template>
  </VentanaModal>
</template>
