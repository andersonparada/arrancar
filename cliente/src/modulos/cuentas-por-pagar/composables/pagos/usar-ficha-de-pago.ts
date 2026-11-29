import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarAccionConMotivo } from '../usar-baja-con-motivo';
import { resumenDeDesligar } from './ficha-de-pago';
import { apiPagos, type FichaDePago } from '../../servicios/pagos.api';
import { watch } from 'vue';
import { usarAnulacionDePago, usarSaldarDiferencia } from './usar-acciones-del-pago';
import { usarAvisoDePago } from './usar-aviso-de-pago';
import { usarReaplicacionDePago } from './usar-reaplicacion-de-pago';

/** La ficha de un pago y sus acciones (anular, reaplicar, desligar del cheque de apertura, saldar una diferencia) y su aviso por correo; cada acción recarga la ficha. */
export function usarFichaDePago(id: () => string) {
  const {
    datos: ficha,
    cargando,
    cargar,
  } = usarCarga<FichaDePago | null>(() => apiPagos.obtener(id()), null, 'No se pudo cargar el pago.');
  watch(id, cargar);
  const desligar = usarAccionConMotivo(
    (pagoId, motivo) => apiPagos.desligar(pagoId, motivo),
    'Pago desligado: el cheque sigue en Bancos sin clasificar y los documentos volvieron a quedar pendientes. Clasifique el cheque o ligúelo a las facturas correctas.',
    cargar,
  );
  return {
    desligar: {
      ...desligar,
      abrir: () => ficha.value && desligar.abrir(ficha.value.id, resumenDeDesligar(ficha.value)),
    },
    ficha,
    cargando,
    anular: usarAnulacionDePago(ficha, cargar),
    reaplicar: usarReaplicacionDePago(ficha, cargar),
    saldar: usarSaldarDiferencia(ficha, cargar),
    aviso: usarAvisoDePago(id, ficha),
  };
}
