import { computed, watch, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCortesDeTarjeta, type CorteDeTarjeta } from '../../servicios/cortes-de-tarjeta.api';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { usarBajaDeRegistro } from '../comunes/usar-baja-de-registro';
import { usarEdicionDeCorte } from './usar-edicion-de-corte';

/**
 * Los cortes de la cuenta elegida (solo se piden si es una tarjeta de crédito): la lista, la ventana de registrar o
 * corregir y la de eliminar con motivo. `alCambiar` recarga lo que depende de los cortes (las conciliaciones).
 */
export function usarCortesDeTarjeta(cuenta: Ref<CuentaBancaria | null>, alCambiar: () => Promise<void>) {
  const esTarjeta = computed(() => cuenta.value?.tipo === 'tarjeta_de_credito');
  const {
    datos: cortes,
    cargando,
    fallo,
    cargar,
  } = usarCarga(
    () => (cuenta.value && esTarjeta.value ? apiCortesDeTarjeta.listar(cuenta.value.id) : Promise.resolve([])),
    [] as CorteDeTarjeta[],
    'No se pudieron cargar los cortes de la tarjeta.',
  );
  watch(() => cuenta.value?.id, cargar);

  const recargar = async (): Promise<void> => {
    await Promise.all([cargar(), alCambiar()]);
  };
  const edicion = usarEdicionDeCorte(cuenta, () => cortes.value[0]?.fechaDeCorte ?? null, recargar);
  const eliminacion = usarBajaDeRegistro<CorteDeTarjeta>({
    ejecutar: (corte, { motivo }) => apiCortesDeTarjeta.eliminar(corte.id, motivo),
    aviso: 'Corte eliminado.',
    alTerminar: recargar,
  });

  return { esTarjeta, cortes, cargando, fallo, cargar, edicion, eliminacion };
}
