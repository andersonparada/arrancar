import { computed, ref, watch } from 'vue';
import { aCentavos, centavosATexto } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiSaldos } from '../../servicios/saldos.api';
import type { AjusteDeSaldo } from '../../servicios/tipos-de-saldos';
import type { DocumentoPorCobrar } from '../../servicios/tipos';
import { usarVentanaDeAccion } from '../usar-ventana-de-accion';
import { usarAnularAjuste } from './usar-anular-ajuste';
import { usarPermisosDeSaldos } from './usar-permisos-de-saldos';

/**
 * Lo más que se le puede perdonar a una factura: el tope de la empresa menos lo ya perdonado, sin pasar lo que debe. En
 * centavos.
 */
export function maximoPorPerdonar(saldo: string, ajustes: AjusteDeSaldo[], topeCentavos: number): number {
  const ajustado = ajustes
    .filter(({ estado }) => estado === 'vigente')
    .reduce((suma, { monto }) => suma + (aCentavos(monto) ?? 0), 0);
  return Math.max(Math.min(aCentavos(saldo) ?? 0, topeCentavos - ajustado), 0);
}

function errorDelMonto(monto: string, maximo: number): string | undefined {
  const centavos = aCentavos(monto);
  if (centavos === null || centavos <= 0) return 'Escriba un monto mayor que cero, con hasta dos decimales.';
  if (centavos > maximo) return `No puede pasar de ${formatearMonto(centavosATexto(maximo))}.`;
  return undefined;
}

/** Las diferencias ya perdonadas de la factura; si no se pueden traer, ninguna. */
function usarListaDeAjustes(ficha: () => DocumentoPorCobrar | null) {
  const ajustes = ref<AjusteDeSaldo[]>([]);
  async function cargar(): Promise<void> {
    const documento = ficha();
    ajustes.value =
      documento?.clase === 'cargo' ? await apiSaldos.ajustesDelDocumento(documento.id).catch(() => []) : [];
  }
  watch(() => [ficha()?.id, ficha()?.saldo], cargar, { immediate: true });
  return { ajustes, cargar };
}

/** La ventana «Perdonar diferencia»: propone lo máximo y pide el motivo. */
function usarDiferenciaNueva(documentoId: () => string, maximo: () => number, alTerminar: () => Promise<unknown>) {
  return usarVentanaDeAccion<{ monto: string; motivo: string }, unknown>({
    inicial: () => ({ monto: centavosATexto(maximo()), motivo: '' }),
    validar: ({ monto, motivo }) => {
      const errores: Record<string, string> = {};
      const error = errorDelMonto(monto, maximo());
      if (error) errores.monto = error;
      if (!motivo.trim()) errores.motivo = 'Escriba el motivo: queda registrado en la auditoría.';
      return errores;
    },
    enviar: ({ monto, motivo }) =>
      apiSaldos.registrarAjuste({ documentoId: documentoId(), monto: monto.trim(), motivo: motivo.trim() }),
    exito: 'Diferencia perdonada.',
    alTerminar,
  });
}

/** Las diferencias menores de la factura: verlas, perdonar otra o anular una. */
export function usarAjustesDelDocumento(ficha: () => DocumentoPorCobrar | null, alTerminar: () => Promise<unknown>) {
  const permisos = usarPermisosDeSaldos();
  const { ajustes, cargar } = usarListaDeAjustes(ficha);
  const recargar = async (): Promise<void> => {
    await alTerminar();
    await cargar();
  };
  const maximo = computed(() => {
    const documento = ficha();
    if (documento?.clase !== 'cargo' || documento.estado !== 'vigente') return 0;
    return maximoPorPerdonar(documento.saldo, ajustes.value, permisos.topeCentavos.value);
  });
  const nuevo = usarDiferenciaNueva(
    () => ficha()!.id,
    () => maximo.value,
    recargar,
  );
  return { ajustes, maximo, permisos, nuevo, anular: usarAnularAjuste(recargar) };
}

export type AjustesDelDocumento = ReturnType<typeof usarAjustesDelDocumento>;
