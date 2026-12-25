import { computed, onMounted, ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { aFechaIso } from '@/modulos/core/utilidades/periodos-de-reporte';
import { apiDineroGuardado } from '../../servicios/dinero-guardado.api';
import { apiReportesDeVentas, type CobradoSinCajaNiBanco } from '../../servicios/reportes-de-ventas.api';
import { PERMISOS_DEL_DINERO } from '../../textos-de-dinero-guardado';
import { usarListaPaginada } from './usar-lista-paginada';

export type PestanaDelDinero = 'salidas' | 'conteos';

/** Lo que debe haber hoy, para quien ve los saldos; si falla, la tarjeta no sale. */
function usarSaldoDeHoy(puedeVer: boolean) {
  const saldo = ref<{ efectivo: string; cheques: string } | null>(null);
  async function cargar(): Promise<void> {
    if (!puedeVer) return;
    const hoy = aFechaIso(new Date());
    try {
      const consulta = { desde: hoy, hasta: hoy };
      const reporte = await apiReportesDeVentas.ver<CobradoSinCajaNiBanco>('cobrado-sin-caja-ni-banco', consulta);
      saldo.value = reporte.dineroGuardado.saldoFinal;
    } catch {
      saldo.value = null;
    }
  }
  onMounted(cargar);
  return { saldo, cargar };
}

/** La pantalla «Dinero guardado»: sus pestañas, las dos listas y el saldo de hoy. */
export function usarDineroGuardado() {
  const sesion = usarSesion();
  const veSalidas = sesion.puede(PERMISOS_DEL_DINERO.verSalidas);
  const veConteos = sesion.puede(PERMISOS_DEL_DINERO.verConteos);
  const salidas = usarListaPaginada((pagina, limite) => apiDineroGuardado.salidas(pagina, limite), veSalidas);
  const conteos = usarListaPaginada((pagina, limite) => apiDineroGuardado.conteos(pagina, limite), veConteos);
  const saldo = usarSaldoDeHoy(sesion.puede(PERMISOS_DEL_DINERO.verSaldo));
  const pestanas = computed<PestanaDelDinero[]>(() => [
    ...(veSalidas ? (['salidas'] as const) : []),
    ...(veConteos ? (['conteos'] as const) : []),
  ]);
  const pestana = ref<PestanaDelDinero>(veSalidas ? 'salidas' : 'conteos');
  const alCambiarElDinero = (): Promise<unknown> => Promise.all([salidas.cargar(), conteos.cargar(), saldo.cargar()]);
  return { salidas, conteos, saldo: saldo.saldo, pestanas, pestana, alCambiarElDinero };
}
