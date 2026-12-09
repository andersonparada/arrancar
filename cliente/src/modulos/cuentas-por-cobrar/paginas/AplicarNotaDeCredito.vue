<script setup lang="ts">
import { FileMinus2 } from 'lucide-vue-next';
import { useRoute, useRouter } from 'vue-router';
import BotonBase from '@/modulos/core/componentes/BotonBase.vue';
import CampoSelector from '@/modulos/core/componentes/CampoSelector.vue';
import EncabezadoPagina from '@/modulos/core/componentes/EncabezadoPagina.vue';
import EstadoVacio from '@/modulos/core/componentes/EstadoVacio.vue';
import TarjetaBase from '@/modulos/core/componentes/TarjetaBase.vue';
import AplicacionesDeLaNota from '../componentes/aplicaciones/AplicacionesDeLaNota.vue';
import BarraDeAplicacion from '../componentes/aplicaciones/BarraDeAplicacion.vue';
import FacturasParaAplicar from '../componentes/aplicaciones/FacturasParaAplicar.vue';
import NotasConSaldo from '../componentes/aplicaciones/NotasConSaldo.vue';
import VentanaDeMotivo from '../componentes/VentanaDeMotivo.vue';
import { opcionesDeClientes } from '../composables/cobros/usar-datos-del-cobro';
import { usarAplicarNota } from '../composables/aplicaciones/usar-aplicar-nota';
import { VENTANAS_DE_APLICACIONES } from '../textos-de-aplicaciones';
import { resumenDeQuitar } from '../composables/aplicaciones/usar-quitar-aplicacion';

/** Aplicar nota de crédito: cliente, nota con saldo, facturas que rebaja y cuánto; y lo ya aplicado, que se puede quitar. */
const route = useRoute();
const router = useRouter();
const texto = (valor: unknown): string | null => (typeof valor === 'string' ? valor : null);
const pantalla = usarAplicarNota(texto(route.query.clienteId), texto(route.query.notaId));
const { aplicacion, quitar, saldos, reparto } = pantalla;
const volver = { texto: 'Documentos por cobrar', ruta: { name: 'cuentas-por-cobrar.documentos' } };
</script>

<template>
  <div class="space-y-4">
    <EncabezadoPagina
      :titulo="VENTANAS_DE_APLICACIONES.titulo"
      :descripcion="VENTANAS_DE_APLICACIONES.descripcion"
      :volver="volver"
    />
    <form class="space-y-4" novalidate @submit.prevent="aplicacion.aplicar">
      <TarjetaBase class="space-y-4">
        <CampoSelector
          v-model="pantalla.clienteId.value"
          etiqueta="Cliente"
          :opciones="opcionesDeClientes(pantalla.clientes.clientes.value)"
          requerido
        />
        <p v-if="saldos.cargando.value" class="text-sm text-tierra-500" role="status">
          Buscando las notas del cliente…
        </p>
        <div
          v-else-if="saldos.fallo.value"
          class="flex flex-wrap items-center justify-between gap-2 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
          role="alert"
        >
          <span>No se pudo traer lo que debe el cliente: {{ saldos.fallo.value }}</span>
          <BotonBase variante="secundario" pequeno @click="saldos.recargar">Reintentar</BotonBase>
        </div>
        <NotasConSaldo
          v-else-if="pantalla.notas.value.length > 0"
          v-model="pantalla.notaId.value"
          :notas="pantalla.notas.value"
          :error="aplicacion.errores.value.nota"
        />
      </TarjetaBase>

      <EstadoVacio
        v-if="
          pantalla.clienteId.value && saldos.datos.value && pantalla.notas.value.length === 0 && !pantalla.notaId.value
        "
        :icono="FileMinus2"
        titulo="Este cliente no tiene notas con saldo"
        descripcion="Las notas de crédito y de abono se aplican solas a su factura al registrarse. Aquí aparece el saldo que les sobre."
      />

      <template v-if="pantalla.nota.value">
        <TarjetaBase>
          <FacturasParaAplicar
            v-model="pantalla.montos.value"
            :compatibles="reparto.compatibles"
            :incompatibles="reparto.incompatibles"
            :errores="aplicacion.errores.value"
            @repartir="aplicacion.repartir"
          />
          <p
            v-if="aplicacion.errores.value.aplicaciones"
            class="mt-3 rounded-lg bg-red-50 p-3 text-sm text-red-800 dark:bg-red-950/40 dark:text-red-300"
            role="alert"
          >
            {{ aplicacion.errores.value.aplicaciones }}
          </p>
        </TarjetaBase>
        <BarraDeAplicacion
          :resumen="pantalla.resumen.value"
          :enviando="aplicacion.enviando.value"
          @cancelar="router.back()"
        />
      </template>
      <TarjetaBase v-if="pantalla.notaId.value">
        <AplicacionesDeLaNota
          :aplicaciones="pantalla.aplicadas.datos.value"
          :cargando="pantalla.aplicadas.cargando.value"
          :fallo="pantalla.aplicadas.fallo.value"
          @quitar="quitar.pedir"
        />
      </TarjetaBase>
    </form>
    <VentanaDeMotivo
      v-model="quitar.edicion.value"
      :abierta="quitar.abierta.value"
      titulo="Quitar la aplicación"
      :resumen="quitar.elegida.value ? resumenDeQuitar(quitar.elegida.value) : ''"
      texto-del-boton="Quitar la aplicación"
      :enviando="quitar.enviando.value"
      :errores="quitar.errores.value"
      @cerrar="quitar.cerrar"
      @guardar="quitar.guardar"
    />
  </div>
</template>
