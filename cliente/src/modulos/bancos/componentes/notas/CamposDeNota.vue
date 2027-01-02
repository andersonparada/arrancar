<script setup lang="ts">
import { computed } from 'vue';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import CampoDeTercero from '../comunes/CampoDeTercero.vue';
import AvisoDeFecha from '../comunes/AvisoDeFecha.vue';
import TipoDeCambioDeLaCuenta from '../comunes/TipoDeCambioDeLaCuenta.vue';
import CamposDeIntereses from './CamposDeIntereses.vue';
import SugerenciaAlCapturar from '../sugerencias/SugerenciaAlCapturar.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import { monedaDeLaCuenta } from '../../composables/comunes/moneda-de-la-cuenta';
import { proveedoresEnCuentasPorPagar } from '../../composables/conceptos/compras-pagadas-en-el-libro';
import { ofreceCasillaDeMarca } from '../../composables/notas/marca-de-nota';
import { OPCIONES_DE_TIPO } from '../../composables/notas/edicion-de-nota';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import type { SugerenciaDeMovimiento } from '../../servicios/sugerencias.api';
import type { EdicionDeNota } from '../../composables/notas/edicion-de-nota';

/** Los campos de la nota; al corregir (con `id`) la cuenta se ve pero no se cambia. */
const props = defineProps<{
  errores: Record<string, string>;
  referencias: Record<'cuentaBancariaId', OpcionDeRegistro[]>;
  opcionesDeConcepto: OpcionDeRegistro[];
  /** El concepto elegido pide interés bruto e ISR retenido (H8): el monto pasa a ser el neto. */
  pideIntereses: boolean;
  sugerencia: SugerenciaDeMovimiento | null;
}>();
const edicion = defineModel<EdicionDeNota>({ required: true });
const sesion = usarSesion();
const moneda = computed(() => monedaDeLaCuenta(props.referencias.cuentaBancariaId, edicion.value.cuentaBancariaId));
const conCasilla = computed(() => ofreceCasillaDeMarca(edicion.value, proveedoresEnCuentasPorPagar(sesion)));
</script>

<template>
  <div class="space-y-4">
    <CampoSelector
      v-model="edicion.cuentaBancariaId"
      etiqueta="Cuenta"
      :opciones="referencias.cuentaBancariaId"
      requerido
      :deshabilitado="!!edicion.id"
      :error="errores.cuentaBancariaId"
    />
    <CampoSelector
      v-model="edicion.tipo"
      etiqueta="Tipo"
      :opciones="opcionesDeLista(OPCIONES_DE_TIPO, false)"
      requerido
      :error="errores.tipo"
    />
    <CampoTexto v-model="edicion.fecha" etiqueta="Fecha" tipo="date" requerido :error="errores.fecha" />
    <AvisoDeFecha :fecha="edicion.fecha" />
    <CampoNumero
      v-model="edicion.monto"
      :etiqueta="`${pideIntereses ? 'Monto acreditado (neto)' : 'Monto'}${moneda === 'GTQ' ? '' : ` en ${moneda}`}`"
      paso="any"
      requerido
      :solo-lectura="pideIntereses"
      :ayuda="pideIntereses ? 'Es el interés bruto menos el ISR retenido.' : undefined"
      :error="errores.monto"
    />
    <TipoDeCambioDeLaCuenta
      v-model:confirmar-tipo-anterior="edicion.confirmarTipoAnterior"
      :cuentas="referencias.cuentaBancariaId"
      :cuenta-id="edicion.cuentaBancariaId"
      :fecha="edicion.fecha"
      :monto="edicion.monto"
    />
    <CampoTexto
      v-model="edicion.referencia"
      etiqueta="Referencia (boleta o autorización)"
      :error="errores.referencia"
    />
    <CampoTexto v-model="edicion.beneficiario" etiqueta="Beneficiario u origen" :error="errores.beneficiario" />
    <CampoInterruptor
      v-if="conCasilla"
      v-model="edicion.marcarParaCuentasPorPagar"
      etiqueta="Pago a proveedor para Cuentas por pagar"
      descripcion="Queda marcada con el concepto «Pago a proveedores» para aplicarla a facturas de un proveedor."
    />
    <CampoSelector
      v-if="!(conCasilla && edicion.marcarParaCuentasPorPagar)"
      v-model="edicion.conceptoId"
      etiqueta="Concepto"
      :opciones="opcionesDeConcepto"
      requerido
      :error="errores.conceptoId"
    />
    <SugerenciaAlCapturar
      v-if="!edicion.marcarParaCuentasPorPagar"
      :sugerencia="sugerencia"
      @usar="edicion.conceptoId = $event"
    />
    <CampoDeTercero
      v-if="!(conCasilla && edicion.marcarParaCuentasPorPagar)"
      v-model="edicion.terceroId"
      :concepto-id="edicion.conceptoId"
      :guardado="{ id: edicion.terceroGuardado, nombre: edicion.terceroNombre }"
      :error="errores.terceroId"
    />
    <CamposDeIntereses v-if="pideIntereses" v-model="edicion" :errores="errores" :moneda="moneda" />
    <CampoTexto v-model="edicion.observaciones" etiqueta="Observaciones" multilinea :error="errores.observaciones" />
  </div>
</template>
