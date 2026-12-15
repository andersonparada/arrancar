import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiCargaDeLaEmpresa, type CargaDeLaEmpresa } from '../../servicios/carga-de-la-empresa.api';
import { apiSaldosIniciales, type SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { estadoDeLaCarga, sePuedeCapturar } from './estado-de-la-carga';
import { filtrarSaldos, mensajeDeEliminar } from './textos-de-saldos';
import { usarTotalesDeSaldos } from './usar-totales-de-saldos';

const SIN_SALDOS: SaldoInicial[] = [];

/** La carga de la empresa, si el usuario puede verla; si no, o si falla, queda sin saber y el servidor decide. */
async function traerLaCarga(): Promise<CargaDeLaEmpresa | null> {
  const sesion = usarSesion();
  if (!sesion.empresa || !sesion.puede('empresas.ver')) return null;
  try {
    return await apiCargaDeLaEmpresa.obtener(sesion.empresa.id);
  } catch {
    return null;
  }
}

/** Eliminar el saldo de una persona: confirma con lo que va a pasar y recarga la lista. */
function usarEliminacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();

  return async function eliminar(saldo: SaldoInicial): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar saldo inicial',
      mensaje: mensajeDeEliminar(saldo),
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado) return;
    try {
      await apiSaldosIniciales.eliminar(saldo.id);
      avisos.exito('Saldo inicial eliminado.');
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar el saldo inicial.');
    }
  };
}

/** Trae los saldos junto con la carga de la empresa, que se guarda en `carga`. */
function usarListaYCarga() {
  const carga = ref<CargaDeLaEmpresa | null>(null);
  const lista = usarCarga(
    async () => {
      const [saldos, delaEmpresa] = await Promise.all([apiSaldosIniciales.listar(), traerLaCarga()]);
      carga.value = delaEmpresa;
      return saldos;
    },
    SIN_SALDOS,
    'No se pudieron cargar los saldos iniciales.',
  );
  return { carga, ...lista };
}

/** La pantalla «Saldos iniciales» de Planilla: lo cargado por persona y qué se puede hacer según la carga de la empresa. */
export function usarSaldosIniciales() {
  const { carga, datos, cargando, cargar: cargarLista } = usarListaYCarga();
  const { totales, recargarTotales, exportarTotales } = usarTotalesDeSaldos();
  const cargar = async (): Promise<void> => {
    await Promise.all([cargarLista(), recargarTotales()]);
  };
  const busqueda = ref('');
  const estado = computed(() => estadoDeLaCarga(carga.value));

  return {
    saldos: datos,
    totales,
    exportarTotales,
    cargando,
    recargar: cargar,
    busqueda,
    estado,
    carga,
    sePuedeCapturar: computed(() => sePuedeCapturar(estado.value)),
    visibles: computed(() => filtrarSaldos(datos.value, busqueda.value)),
    intercambio: usarIntercambio(apiSaldosIniciales.intercambio, cargar),
    eliminar: usarEliminacion(cargar),
  };
}
