<script setup lang="ts">
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AutorizacionParaSubirTopes from '../componentes/controles/AutorizacionParaSubirTopes.vue';
import CamposDeControles from '../componentes/controles/CamposDeControles.vue';
import { usarControles } from '../composables/controles/usar-controles';
import { VENTANAS_CUENTAS_POR_COBRAR } from '../textos';

const ventana = VENTANAS_CUENTAS_POR_COBRAR.controles;
const sesion = usarSesion();
const { edicion, cargando, fallo, cargar, enviando, errores, guardar, motivo, autorizacion, topes } = usarControles();
</script>

<template>
  <form class="space-y-4" @submit.prevent="guardar">
    <EncabezadoPagina :titulo="ventana.titulo" :descripcion="ventana.descripcion" />

    <p v-if="cargando" class="text-sm text-tierra-500">Cargando…</p>
    <div v-else-if="fallo" class="flex items-center gap-3" role="alert">
      <p class="text-sm">No se pudieron leer los controles.</p>
      <BotonBase variante="secundario" @click="cargar">Reintentar</BotonBase>
    </div>
    <template v-else>
      <CamposDeControles
        v-model="edicion"
        :errores="errores"
        :con-bancos="sesion.moduloActivo('bancos')"
        :con-inventarios="sesion.moduloActivo('inventarios')"
      />
      <TarjetaBase>
        <CampoTexto
          v-model="motivo"
          etiqueta="Motivo del cambio"
          ayuda="Obligatorio si cambia un tope, el crédito o los lotes vencidos. Queda en la auditoría."
          :error="errores.motivo"
        />
      </TarjetaBase>
      <AutorizacionParaSubirTopes
        v-if="autorizacion.pedida && topes.length"
        v-model="autorizacion"
        :topes="topes"
        :errores="errores"
      />
      <div class="flex justify-end gap-2">
        <BotonBase tipo="submit" :cargando="enviando">Guardar controles</BotonBase>
      </div>
    </template>
  </form>
</template>
