<script setup lang="ts">
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoNumero from '@/modulos/core/componentes/CampoNumero.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import { opcionesDeLista } from '@/modulos/core/utilidades/edicion';
import {
  OPCIONES_AL_EXCEDER_EL_LIMITE,
  OPCIONES_DE_ARQUEO_CIEGO,
  OPCIONES_DE_LOTE_VENCIDO,
  OPCIONES_SIN_EXISTENCIA,
  type EdicionDeControles,
} from '../../composables/controles/edicion-de-controles';
import CamposDeDevoluciones from './CamposDeDevoluciones.vue';

/**
 * Los controles de ventas y caja, agrupados por lo que cuidan: descuentos, cobro sin caja ni banco, caja, mostrador, existencias y crédito. Los de
 * caja solo salen con Bancos y los de existencias, con Inventarios; lo guardado se manda igual.
 */
defineProps<{ errores: Record<string, string>; conBancos: boolean; conInventarios: boolean }>();
const edicion = defineModel<EdicionDeControles>({ required: true });
</script>

<template>
  <div class="space-y-4">
    <TarjetaBase class="space-y-4">
      <h2 class="font-semibold">Descuentos</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoTexto
          v-model="edicion.topeDeDescuentoSinPermiso"
          etiqueta="Descuento sin permiso (%)"
          tipo="number"
          paso="any"
          modo-de-entrada="decimal"
          requerido
          ayuda="Lo que cualquier vendedor puede descontar (o rebajar de un precio) sin pedir autorización."
          :error="errores.topeDeDescuentoSinPermiso"
        />
        <CampoTexto
          v-model="edicion.topeMaximoDeDescuento"
          etiqueta="Descuento máximo (%)"
          tipo="number"
          paso="any"
          modo-de-entrada="decimal"
          requerido
          ayuda="Lo más que se puede descontar o rebajar de un precio, aun con permiso."
          :error="errores.topeMaximoDeDescuento"
        />
      </div>
    </TarjetaBase>

    <TarjetaBase class="space-y-4">
      <h2 class="font-semibold">Cobro sin caja ni banco</h2>
      <CampoNumero
        v-model="edicion.topeDeCobroDirecto"
        class="sm:max-w-xs"
        etiqueta="Sin otra persona, hasta (Q)"
        paso="any"
        modo-de-entrada="decimal"
        requerido
        ayuda="Hasta este monto, un cobro sin caja ni banco no pide a otra persona. Con 0, siempre se pide. Un monto alto equivale a quitar el control. Si vende animales u otra cosa cara, piense en lo que recibe por uno."
        :error="errores.topeDeCobroDirecto"
      />
    </TarjetaBase>

    <CamposDeDevoluciones v-model="edicion" :errores="errores" />

    <TarjetaBase v-if="conBancos" class="space-y-4">
      <h2 class="font-semibold">Caja</h2>
      <div class="grid gap-4 sm:grid-cols-2">
        <CampoNumero
          v-model="edicion.topeDeGasto"
          etiqueta="Gasto que pide comprobante (Q)"
          paso="any"
          modo-de-entrada="decimal"
          requerido
          ayuda="Desde este monto, un gasto de caja necesita comprobante y una segunda persona."
          :error="errores.topeDeGasto"
        />
        <CampoNumero
          v-model="edicion.toleranciaDeCierre"
          etiqueta="Diferencia aceptada al cerrar (Q)"
          paso="any"
          modo-de-entrada="decimal"
          requerido
          ayuda="Hasta este monto de diferencia no se pide motivo. Máximo Q100.00."
          :error="errores.toleranciaDeCierre"
        />
      </div>
      <CampoSelector
        v-model="edicion.arqueoCiego"
        etiqueta="Arqueo ciego al cerrar"
        :opciones="opcionesDeLista(OPCIONES_DE_ARQUEO_CIEGO, false)"
        requerido
        :error="errores.arqueoCiego"
      />
    </TarjetaBase>

    <TarjetaBase class="space-y-4">
      <h2 class="font-semibold">{{ conInventarios ? 'Mostrador, existencias y crédito' : 'Mostrador y crédito' }}</h2>
      <CampoTexto
        v-model="edicion.minutosDeBloqueo"
        etiqueta="Bloquear el mostrador tras (minutos)"
        tipo="number"
        modo-de-entrada="numeric"
        requerido
        ayuda="Minutos sin usarse antes de que el mostrador se bloquee. De 1 a 60."
        :error="errores.minutosDeBloqueo"
      />
      <CampoSelector
        v-if="conInventarios"
        v-model="edicion.sinExistencia"
        etiqueta="Al vender algo sin existencia"
        :opciones="opcionesDeLista(OPCIONES_SIN_EXISTENCIA, false)"
        requerido
        :error="errores.sinExistencia"
      />
      <CampoSelector
        v-if="conInventarios"
        v-model="edicion.loteVencido"
        etiqueta="Lotes vencidos"
        :opciones="opcionesDeLista(OPCIONES_DE_LOTE_VENCIDO, false)"
        requerido
        ayuda="Un lote vencido no se vende al público, ni con autorización. Solo puede venderse como alimento para animales, para reproceso o para reciclaje. Si se va a botar o lo usará la empresa, regístrelo en Inventarios."
        :error="errores.loteVencido"
      />
      <CampoSelector
        v-model="edicion.alExcederElLimiteDeCredito"
        etiqueta="Cuando un cliente pasa su límite de crédito"
        :opciones="opcionesDeLista(OPCIONES_AL_EXCEDER_EL_LIMITE, false)"
        requerido
        :error="errores.alExcederElLimiteDeCredito"
      />
    </TarjetaBase>
  </div>
</template>
