<script setup lang="ts">
import { computed } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { Wallet } from 'lucide-vue-next';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import CampoTexto from '@/modulos/core/componentes/CampoTexto.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import CargosDeApertura from '../componentes/saldos-iniciales/CargosDeApertura.vue';
import { totalDeApertura } from '../composables/saldos-iniciales/edicion-de-apertura';
import { usarApertura } from '../composables/saldos-iniciales/usar-apertura';
import { VENTANAS_DE_SALDOS_INICIALES as TEXTOS } from '../textos-de-saldos-iniciales';

const P = 'cuentas-por-cobrar';
const router = useRouter();
const { puede } = usarSesion();
const consulta = useRoute().query.clienteId;
const pantalla = usarApertura({
  clienteInicial: typeof consulta === 'string' ? consulta : null,
  alRegistrar: (id) => puede(`${P}.cobros.ver`) && router.push({ name: `${P}.cobros.ficha`, params: { id } }),
});
const { edicion, carga } = pantalla;
const volver = puede(`${P}.saldos-iniciales.ver`)
  ? { texto: TEXTOS.titulo, ruta: { name: `${P}.saldos-iniciales` } }
  : undefined;
const inicio = computed(() => carga.value?.fechaDeInicio ?? null);
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina :titulo="TEXTOS.apertura" :descripcion="TEXTOS.descripcionDeApertura" :volver="volver" />
    <CampoSelector v-model="pantalla.clienteId.value" etiqueta="Cliente" :opciones="pantalla.clientes.opciones.value" />
    <p v-if="pantalla.cargando.value" class="text-sm text-tierra-500" role="status">Cargando…</p>
    <EstadoVacio
      v-else-if="!pantalla.clienteId.value || !pantalla.cargos.value.length"
      :icono="Wallet"
      :titulo="pantalla.clienteId.value ? 'No hay saldos iniciales por cobrar' : 'Elija un cliente'"
      descripcion="Aquí aparecen los documentos de saldo inicial que el cliente todavía debe."
    />
    <form v-else class="space-y-4" novalidate @submit.prevent="pantalla.guardar">
      <p v-if="carga && !carga.cerrada" class="text-sm text-tierra-600 dark:text-tierra-300" role="note">
        Con la carga abierta solo se aplica a saldos que ya tienen cobros u otros movimientos; lo demás se corrige en
        Saldos iniciales. <span v-if="inicio">Se fecha el {{ formatearFecha(inicio) }}.</span>
      </p>
      <CargosDeApertura
        v-model="edicion.montos"
        :cargos="pantalla.cargos.value"
        :errores="pantalla.errores.value"
        :carga-abierta="carga ? !carga.cerrada : false"
      />
      <CampoTexto
        v-if="carga?.cerrada"
        v-model="edicion.fecha"
        etiqueta="Fecha"
        tipo="date"
        ayuda="Si la deja vacía es hoy. No puede ser anterior a la fecha de inicio."
        :error="pantalla.errores.value.fecha"
      />
      <CampoTexto
        v-model="edicion.motivo"
        etiqueta="Motivo"
        multilinea
        requerido
        ayuda="Por qué ya estaba cobrado; queda registrado en la auditoría."
        :error="pantalla.errores.value.motivo"
      />
      <div class="flex flex-wrap items-center justify-between gap-3">
        <p class="font-semibold" aria-live="polite">Total: {{ formatearMonto(totalDeApertura(edicion.montos)) }}</p>
        <BotonBase tipo="submit" :cargando="pantalla.enviando.value">Aplicar</BotonBase>
      </div>
    </form>
  </div>
</template>
