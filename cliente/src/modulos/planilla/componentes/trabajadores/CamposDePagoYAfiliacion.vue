<script setup lang="ts">
import CampoInterruptor from '@/modulos/core/componentes/CampoInterruptor.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import type { EdicionDeTrabajador } from '../../composables/trabajadores/edicion-de-trabajador';
import {
  OPCIONES_DE_FORMA_DE_PAGO,
  OPCIONES_DE_TIPO_DE_CUENTA,
  opcionesPorTexto,
} from '../../composables/trabajadores/opciones-de-trabajador';

/**
 * Cómo se le paga y, al registrar, su afiliación al IGSS (después se cambia aparte, con motivo). La cuenta bancaria solo
 * la ve y la escribe quien tiene `planilla.trabajadores.cuenta-bancaria`.
 */
defineProps<{ errores: Record<string, string>; conAfiliacion: boolean; verCuenta: boolean }>();
const trabajador = defineModel<EdicionDeTrabajador>({ required: true });

const formas = opcionesPorTexto(OPCIONES_DE_FORMA_DE_PAGO);
const tipos = [{ valor: null, texto: 'Sin elegir' }, ...opcionesPorTexto(OPCIONES_DE_TIPO_DE_CUENTA)];
</script>

<template>
  <div class="space-y-4">
    <template v-if="conAfiliacion">
      <CampoInterruptor
        v-model="trabajador.afiliadoIgss"
        etiqueta="Afiliado al IGSS"
        descripcion="Si todavía no tiene número, déjelo vacío: queda en trámite."
      />
      <CampoTexto
        v-if="trabajador.afiliadoIgss"
        v-model="trabajador.numeroDeAfiliacion"
        etiqueta="Número de afiliación"
        sin-correccion
        :error="errores.numeroDeAfiliacion"
      />
      <template v-else>
        <p class="rounded-xl bg-trigo-300/30 p-3 text-sm dark:bg-trigo-500/10" role="note">
          Trabajar sin afiliación al IGSS es un incumplimiento, no un régimen: queda registrado en la ficha y en cada
          recibo, y el reporte de contingencia lo lista.
        </p>
        <CampoTexto
          v-model="trabajador.motivoSinIgss"
          etiqueta="Motivo"
          requerido
          multilinea
          contar
          :longitud-maxima="300"
          ayuda="De 10 a 300 letras: por qué no está afiliado."
          :error="errores.motivoSinIgss"
        />
      </template>
    </template>

    <CampoSelector
      v-model="trabajador.formaDePago"
      etiqueta="Cómo se le paga"
      requerido
      :opciones="formas"
      :error="errores.formaDePago"
    />
    <div v-if="verCuenta" class="grid gap-4 sm:grid-cols-3">
      <CampoTexto v-model="trabajador.banco" etiqueta="Banco" :error="errores['cuenta.banco']" />
      <CampoSelector
        v-model="trabajador.tipoDeCuenta"
        etiqueta="Tipo de cuenta"
        :opciones="tipos"
        :error="errores['cuenta.tipoDeCuenta']"
      />
      <CampoTexto
        v-model="trabajador.numeroDeCuenta"
        etiqueta="Número de cuenta"
        modo-de-entrada="numeric"
        sin-correccion
        :error="errores['cuenta.numeroDeCuenta']"
      />
    </div>
    <p v-if="verCuenta" class="-mt-2 text-xs text-tierra-600 dark:text-tierra-300">
      Una persona sin DPI no puede tener cuenta: se le paga en efectivo o con cheque. Para quitar la cuenta, borre los
      tres datos.
    </p>
  </div>
</template>
