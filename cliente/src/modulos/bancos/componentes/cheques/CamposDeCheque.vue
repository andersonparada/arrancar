<script setup lang="ts">
import CondicionesDelCheque from '@/modulos/core/componentes/CondicionesDelCheque.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import { computed } from 'vue';
import CampoDeTercero from '../comunes/CampoDeTercero.vue';
import AvisoDeFecha from '../comunes/AvisoDeFecha.vue';
import TipoDeCambioDeLaCuenta from '../comunes/TipoDeCambioDeLaCuenta.vue';
import { monedaDeLaCuenta } from '../../composables/comunes/moneda-de-la-cuenta';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { SugerenciaDeMovimiento } from '../../servicios/sugerencias.api';
import SugerenciaAlCapturar from '../sugerencias/SugerenciaAlCapturar.vue';
import type { EdicionDeCheque } from '../../composables/cheques/edicion-de-cheque';

/** Los campos para emitir un cheque: cuenta, número (propuesto), fecha, monto, beneficiario y observaciones. */
const props = defineProps<{
  errores: Record<string, string>;
  referencias: { cuentaBancariaId: OpcionDeRegistro[] };
  opcionesDeCheque: OpcionDeRegistro[];
  opcionesDeConcepto: OpcionDeRegistro[];
  sugerencia: SugerenciaDeMovimiento | null;
}>();
const edicion = defineModel<EdicionDeCheque>({ required: true });
const moneda = computed(() => monedaDeLaCuenta(props.referencias.cuentaBancariaId, edicion.value.cuentaBancariaId));
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.cuentaBancariaId"
      etiqueta="Cuenta"
      :opciones="referencias.cuentaBancariaId"
      requerido
      :error="errores.cuentaBancariaId"
    />
    <CampoSelector
      v-model="edicion.chequeId"
      etiqueta="Número de cheque"
      :opciones="opcionesDeCheque"
      requerido
      :deshabilitado="!edicion.cuentaBancariaId"
      :error="errores.chequeId"
    />
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <AvisoDeFecha :fecha="edicion.fecha" cheque />
    <CampoNumero
      v-model="edicion.monto"
      :etiqueta="moneda === 'GTQ' ? 'Monto' : `Monto en ${moneda}`"
      paso="any"
      requerido
      :error="errores.monto"
    />
    <TipoDeCambioDeLaCuenta
      v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
      :cuentas="referencias.cuentaBancariaId"
      :cuenta-id="edicion.cuentaBancariaId"
      :fecha="edicion.fecha"
      :monto="edicion.monto"
    />
    <CampoTexto v-model="edicion.beneficiario" etiqueta="Beneficiario" requerido :error="errores.beneficiario" />
    <CampoSelector
      v-model="edicion.conceptoId"
      etiqueta="Concepto"
      :opciones="opcionesDeConcepto"
      requerido
      :error="errores.conceptoId"
    />
    <SugerenciaAlCapturar :sugerencia="sugerencia" @usar="edicion.conceptoId = $event" />
    <CampoDeTercero v-model="edicion.terceroId" :concepto-id="edicion.conceptoId" :error="errores.terceroId" />
    <CondicionesDelCheque
      v-model:no-negociable="edicion.noNegociable"
      v-model:para-abono-en-cuenta="edicion.paraAbonoEnCuenta"
    />
    <CampoTexto v-model="edicion.referencia" etiqueta="Referencia" :error="errores.referencia" />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
  </div>
</template>
