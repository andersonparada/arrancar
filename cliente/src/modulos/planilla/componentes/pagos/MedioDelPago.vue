<script setup lang="ts">
import { computed } from 'vue';
import { RouterLink } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionBuscable } from '@/modulos/core/utilidades/busqueda-de-opciones';
import { AYUDA_DE_LO_GUARDADO } from '../../composables/pagos/nombre-de-lo-guardado';
import { avisoSinPermisoDeMedios } from '../../composables/pagos/opciones-de-medios';
import { fechaDeHoy } from '../../composables/cifras/fecha-de-hoy';
import { numeroDelRetiro } from '../../composables/pagos/detalles-de-pago';
import { ETIQUETA_DE_LA_FECHA, type EdicionDePago } from '../../composables/pagos/edicion-de-pago';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { Retiro } from '../../servicios/pagos.tipos';

/** De dónde sale el dinero según la forma: cuenta, chequera, retiro abierto, o quién paga el efectivo. */
const props = defineProps<{
  cuentas: OpcionBuscable<string>[];
  chequeras: OpcionBuscable<string>[];
  retiros: Retiro[];
  errores: Record<string, string>;
  puedeVerCuentas: boolean;
  puedeVerChequeras: boolean;
}>();
const edicion = defineModel<EdicionDePago>({ required: true });
const { puede } = usarSesion();
const registraRetiros = puede('planilla.pagos.ver') && puede('planilla.pagos.pagar');
const hoy = fechaDeHoy();

const opcionesDeRetiros = computed<OpcionBuscable<string>[]>(() =>
  [...props.retiros]
    .sort((a, b) => a.custodio.localeCompare(b.custodio, 'es', { sensitivity: 'base' }) || a.numero - b.numero)
    .map((r) => ({
      valor: r.id,
      texto: `${numeroDelRetiro(r)} · ${r.custodio} · ${formatearFecha(r.fecha)}${r.disponible === null ? '' : ` · por repartir ${formatearMonto(r.disponible)}`}`,
    })),
);
const sinPermiso = computed(() =>
  avisoSinPermisoDeMedios(edicion.value.forma, {
    cuentas: props.puedeVerCuentas,
    chequeras: props.puedeVerChequeras,
  }),
);
const vacio = computed(() => {
  const forma = edicion.value.forma;
  if (forma === 'transferencia') return props.cuentas.length === 0;
  if (forma === 'cheques') return props.chequeras.length === 0;
  return forma === 'retiro' && props.retiros.length === 0;
});
</script>

<template>
  <div class="space-y-3">
    <CampoSelector
      v-if="edicion.forma === 'transferencia'"
      v-model="edicion.cuentaBancariaId"
      etiqueta="Cuenta de la que sale el dinero"
      requerido
      :opciones="cuentas"
      texto-vacio="Elija la cuenta"
      :error="errores.cuentaBancariaId"
    />
    <CampoSelector
      v-else-if="edicion.forma === 'cheques'"
      v-model="edicion.chequeraId"
      etiqueta="Chequera"
      requerido
      :opciones="chequeras"
      texto-vacio="Elija la chequera"
      :error="errores.chequeraId"
    />
    <CampoSelector
      v-else-if="edicion.forma === 'retiro'"
      v-model="edicion.retiroId"
      etiqueta="Retiro de efectivo"
      requerido
      :opciones="opcionesDeRetiros"
      texto-vacio="Elija el retiro"
      :error="errores.retiroId"
    />
    <CampoTexto
      v-else
      v-model="edicion.pagador"
      etiqueta="Quién paga el efectivo"
      requerido
      :longitud-maxima="150"
      ayuda="Su nombre queda en el pago. En efectivo no hay otro control: conviene que la persona firme o ponga huella."
      :error="errores.pagador"
    />
    <CampoTexto
      v-model="edicion.fecha"
      :etiqueta="ETIQUETA_DE_LA_FECHA[edicion.forma]"
      tipo="date"
      :maximo="hoy"
      ayuda="Si la deja vacía es hoy."
      :error="errores.fecha"
    />
    <p v-if="edicion.forma === 'guardado'" class="text-sm text-tierra-700 dark:text-tierra-200">
      {{ AYUDA_DE_LO_GUARDADO }}
    </p>
    <CampoTexto
      v-if="edicion.forma === 'transferencia'"
      v-model="edicion.referencia"
      etiqueta="Referencia del lote"
      :longitud-maxima="100"
      ayuda="Opcional. Sirve para encontrar la transferencia al conciliar con el banco."
      :error="errores.referencia"
    />
    <p v-if="vacio" class="text-sm text-tierra-700 dark:text-tierra-200" role="status">
      <template v-if="edicion.forma === 'retiro'">
        No hay retiros abiertos.
        <template v-if="registraRetiros">
          Registre uno primero y vuelva aquí:
          <RouterLink
            :to="{ name: 'planilla.pagos' }"
            class="font-medium text-campo-700 underline underline-offset-2 dark:text-campo-300"
            >ir a «Pagos y retiros»</RouterLink
          >.
        </template>
        <template v-else>Pida a quien paga las planillas que registre uno en «Pagos y retiros».</template>
      </template>
      <template v-else-if="sinPermiso">{{ sinPermiso }}</template>
      <template v-else>
        No hay {{ edicion.forma === 'cheques' ? 'chequeras con cheques disponibles' : 'cuentas bancarias activas' }}.
        Créelas en
        <RouterLink
          :to="edicion.forma === 'cheques' ? '/bancos/chequeras' : '/bancos/cuentas-bancarias'"
          class="font-medium underline underline-offset-2"
          >{{ edicion.forma === 'cheques' ? 'Chequeras' : 'Cuentas bancarias' }}</RouterLink
        >.
      </template>
    </p>
  </div>
</template>
