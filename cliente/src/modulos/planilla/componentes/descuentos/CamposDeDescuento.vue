<script setup lang="ts">
import { usarConceptosElegibles } from '../../composables/descuentos/conceptos-elegibles';
import { computed, watch } from 'vue';
import { Info } from 'lucide-vue-next';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { aumentoDeLaDeuda, cambiaElSubtipo } from '../../composables/descuentos/cambios-del-monto';
import { formasDeLaClase, textoDeLaAutorizacion } from '../../composables/descuentos/campos-de-la-clase';
import { usarConfiguracionDeDescuentos } from '../../composables/descuentos/configuracion-de-descuentos';
import { camposDeLaClase, type EdicionDeDescuento } from '../../composables/descuentos/edicion-de-descuento';
import {
  AYUDA_DE_CLASE,
  ayudaDeLaFechaDeInicio,
  AYUDA_DE_FORMA,
  NOMBRES_DE_FORMA,
} from '../../composables/descuentos/textos-de-descuentos';
import type { ClaseDeDescuento } from '../../servicios/descuentos.tipos';
import CamposDeConstancia from './CamposDeConstancia.vue';
import CamposDelPapel from './CamposDelPapel.vue';
import CamposDelEmbargo from './CamposDelEmbargo.vue';
import SelectorDeBeneficiario from './SelectorDeBeneficiario.vue';

/** Los datos de un descuento. Lo que no aplica a la clase elegida no se muestra. */
defineProps<{
  errores: Record<string, string>;
  opcionesDePersonas: OpcionDeRegistro[];
  opcionesDeClase: { valor: ClaseDeDescuento; texto: string }[];
  /** La persona ya viene elegida (se abrió desde su ficha): no se vuelve a pedir. */
  personaFija: boolean;
}>();
const edicion = defineModel<EdicionDeDescuento>({ required: true });

const campos = computed(() => camposDeLaClase(edicion.value.clase, edicion.value.subtipoDeDeuda));
const conceptos = usarConceptosElegibles(computed(() => edicion.value.clase));
// El concepto de una clase no vale para otra.
watch(
  () => edicion.value.clase,
  () => {
    if (!edicion.value.id) edicion.value.conceptoId = null;
  },
);
const esPorDanos = computed(() => edicion.value.subtipoDeDeuda === 'danos');
// En un descuento nuevo, lo marcado para una clase o un subtipo no vale para otro.
watch(
  () => [edicion.value.clase, edicion.value.subtipoDeDeuda],
  () => {
    if (!edicion.value.id) edicion.value.autorizacionEscrita = false;
  },
);
const { valesDelPeriodo, exigeConstanciaDelAumento } = usarConfiguracionDeDescuentos();
const formas = computed(() =>
  formasDeLaClase(edicion.value.clase, { vales: valesDelPeriodo, actual: edicion.value.forma }).map((valor) => ({
    valor,
    texto: NOMBRES_DE_FORMA[valor],
  })),
);
// Al cambiar de clase, el vale deja de existir.
watch(
  () => edicion.value.clase,
  (clase) => {
    if (clase !== 'anticipo' && edicion.value.forma === 'vale_del_periodo') edicion.value.forma = 'cuota';
  },
);
const textoDeAutorizacion = computed(() => textoDeLaAutorizacion(campos.value.autorizacion, esPorDanos.value));
const sube = computed(() => aumentoDeLaDeuda(edicion.value) > 0);
const puedeBuscarPersonas = usarSesion().puede('terceros.ver');
const esDeCondonar = computed(() => campos.value.montoTotalObligatorio);
const cambiaSubtipo = computed(() => cambiaElSubtipo(edicion.value));
</script>

<template>
  <div class="space-y-4">
    <p v-if="edicion.id || personaFija" class="text-sm font-semibold">
      {{ edicion.trabajadorNombre
      }}<span v-if="edicion.id" class="font-normal text-tierra-600 dark:text-tierra-300">
        · la persona y la clase no se cambian: anule y registre otro</span
      >
    </p>
    <CampoSelector
      v-else
      v-model="edicion.trabajadorId"
      etiqueta="Persona"
      requerido
      :opciones="opcionesDePersonas"
      :error="errores.trabajadorId"
    />
    <CampoSelector
      v-if="!edicion.id"
      v-model="edicion.clase"
      etiqueta="Clase de descuento"
      requerido
      :opciones="[{ valor: null, texto: 'Elija la clase' }, ...opcionesDeClase]"
      :error="errores.clase"
    />
    <p
      v-if="edicion.clase"
      class="flex gap-2 rounded-xl bg-tierra-50 p-3 text-sm text-tierra-700 dark:bg-tierra-800/60 dark:text-tierra-200"
    >
      <Info class="mt-0.5 size-4 shrink-0" aria-hidden="true" />
      {{ AYUDA_DE_CLASE[edicion.clase] }}
    </p>
    <template v-if="edicion.clase">
      <CampoSelector
        v-if="conceptos.hayDondeElegir.value"
        v-model="edicion.conceptoId"
        etiqueta="Concepto en el recibo"
        :opciones="[{ valor: null, texto: 'El de siempre para esta clase' }, ...conceptos.opciones.value]"
      />
      <CampoSelector v-model="edicion.forma" etiqueta="Cómo se descuenta" requerido :opciones="formas" />
      <p class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">{{ AYUDA_DE_FORMA[edicion.forma] }}</p>
      <div class="grid gap-3 sm:grid-cols-2">
        <CampoTexto
          v-if="edicion.forma === 'porcentaje'"
          v-model="edicion.porcentaje"
          etiqueta="Porcentaje"
          requerido
          modo-de-entrada="decimal"
          placeholder="10"
          :error="errores.porcentaje"
        />
        <CampoTexto
          v-else-if="edicion.forma !== 'vale_del_periodo'"
          v-model="edicion.cuota"
          :etiqueta="edicion.forma === 'cuota' ? 'Cuota de cada planilla' : 'Tope por mes'"
          requerido
          modo-de-entrada="decimal"
          placeholder="0.00"
          :error="errores.cuota"
        />
        <CampoTexto
          v-model="edicion.montoTotal"
          etiqueta="Monto total"
          :requerido="campos.montoTotalObligatorio"
          modo-de-entrada="decimal"
          placeholder="0.00"
          :ayuda="
            campos.montoTotalObligatorio
              ? 'Lo que debe en total: de aquí sale el saldo.'
              : 'Opcional: deja de descontar al cubrirlo.'
          "
          :error="errores.montoTotal"
        />
      </div>
      <p v-if="sube" class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="status">
        Está subiendo la deuda.
        {{
          exigeConstanciaDelAumento
            ? 'Anote abajo el número o la fecha del documento que respalda el aumento: reemplaza al anterior, que queda en la auditoría.'
            : 'Guarde el documento que respalda el aumento.'
        }}
      </p>
      <CampoTexto
        v-model="edicion.fechaDeInicio"
        etiqueta="Se descuenta desde"
        tipo="date"
        requerido
        :ayuda="ayudaDeLaFechaDeInicio({ ...edicion, clase: edicion.clase })"
        :error="errores.fechaDeInicio"
      />
      <CamposDelEmbargo
        v-if="campos.esEmbargo"
        v-model="edicion"
        :errores="errores"
        :es-alimentos="campos.esAlimentos"
      />
      <CamposDeConstancia v-if="campos.conConstancia" v-model="edicion" :errores="errores" />
      <CamposDelPapel v-if="campos.papel" v-model="edicion" :tipo="campos.papel" :errores="errores" />
      <SelectorDeBeneficiario
        v-if="campos.tieneBeneficiario && !campos.esEmbargo && puedeBuscarPersonas"
        v-model="edicion.beneficiarioTerceroId"
        etiqueta="Quién recibe lo descontado"
        :ayuda="
          edicion.beneficiarioNombre
            ? `Hoy lo recibe ${edicion.beneficiarioNombre}; busque otro solo para cambiarlo.`
            : 'Obligatorio: la financiera, cooperativa o sindicato a quien se le entrega. Debe estar en Clientes.'
        "
        :error="errores.beneficiarioTerceroId"
      />
      <p v-else-if="campos.tieneBeneficiario && !campos.esEmbargo" class="text-sm text-amber-800 dark:text-amber-200">
        Para elegir quién recibe lo descontado necesita permiso de ver Clientes. Pida que otra persona lo registre.
      </p>
      <CampoInterruptor
        v-if="campos.autorizacion !== 'no' && edicion.forma !== 'vale_del_periodo'"
        v-model="edicion.autorizacionEscrita"
        :etiqueta="textoDeAutorizacion.etiqueta"
        :descripcion="textoDeAutorizacion.descripcion"
      />
      <p v-if="errores.autorizacionEscrita" class="text-sm text-red-600" role="alert">
        {{ errores.autorizacionEscrita }}
      </p>
      <CampoTexto
        v-if="edicion.id && (esDeCondonar || cambiaSubtipo)"
        v-model="edicion.motivo"
        etiqueta="Motivo del cambio"
        multilinea
        :longitud-maxima="300"
        ayuda="Obligatorio si baja el monto total (se condona esa parte) o si cambia de qué es la deuda."
        :error="errores.motivo"
      />
    </template>
  </div>
</template>
