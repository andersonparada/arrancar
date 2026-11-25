import { computed, ref, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { preguntaDeElegir } from '../metodo-de-costeo/textos-de-politica';
import { apiMetodoDeCosteo, type MetodoDeCosteo } from '../../servicios/metodo-de-costeo.api';
import { apiSaldosIniciales, type PantallaDeSaldos, type SaldoInicial } from '../../servicios/saldos-iniciales.api';
import { agruparPorBodega } from './agrupar-saldos';
import { estadoDeLaCarga, mensajeDeEliminar, type EstadoDeLaCarga } from './textos-de-saldos';

const PERMISO_DE_COSTOS = 'inventarios.costos.ver';

/** Elegir el método de costeo sin salir de la pantalla: sin él no se puede cargar el primer saldo. */
function usarMetodoDeLaPantalla(recargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const elegido = ref<MetodoDeCosteo | null>(null);
  const enviando = ref(false);

  async function guardar(): Promise<void> {
    const metodo = elegido.value;
    if (!metodo) return;
    const mensaje = preguntaDeElegir(metodo);
    if (!(await avisos.confirmar({ titulo: 'Elegir método de costeo', mensaje, textoConfirmar: 'Guardar método' }))) {
      return;
    }
    enviando.value = true;
    try {
      await apiMetodoDeCosteo.elegir(metodo);
      avisos.exito('Método de costeo guardado.');
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo guardar el método de costeo.');
    } finally {
      enviando.value = false;
    }
  }

  return { elegido, enviandoMetodo: enviando, guardarMetodo: guardar };
}

/** Eliminar un renglón: confirma con lo que va a pasar y recarga la lista. */
function usarEliminacion(recargar: () => Promise<void>) {
  const avisos = usarAvisos();

  return async function eliminar(saldo: SaldoInicial): Promise<void> {
    const confirmado = await avisos.confirmar({
      titulo: 'Eliminar renglón del saldo inicial',
      mensaje: mensajeDeEliminar(saldo),
      textoConfirmar: 'Eliminar',
      peligroso: true,
    });
    if (!confirmado) return;
    try {
      await apiSaldosIniciales.eliminar(saldo.id);
      avisos.exito('Renglón eliminado.');
      await recargar();
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo eliminar el renglón.');
    }
  };
}

/** Qué se puede hacer: el servidor dice si la carga está abierta; además hace falta ver costos para capturarlos. */
function usarPermisosDeLaPantalla(estado: Ref<EstadoDeLaCarga | null>) {
  const puedeVerCostos = usarSesion().puede(PERMISO_DE_COSTOS);
  return {
    puedeVerCostos,
    sePuedeCapturar: computed(() => estado.value === 'abierta' && puedeVerCostos),
    /** Qué se puede hacer en cada renglón: con la carga abierta y sin ver costos, solo quitar. */
    modo: computed(() => {
      if (estado.value !== 'abierta') return 'lectura' as const;
      return puedeVerCostos ? ('completo' as const) : ('solo_eliminar' as const);
    }),
  };
}

/**
 * La pantalla «Saldos iniciales de inventario»: lo que cargó la empresa, agrupado por bodega, y qué se puede hacer
 * según el estado de la carga. Sin `costos.ver` no se capturan montos, así que tampoco se agrega, corrige ni importa.
 */
export function usarSaldosIniciales() {
  const { datos, cargando, cargar } = usarCarga(
    () => apiSaldosIniciales.obtener(),
    null as PantallaDeSaldos | null,
    'No se pudieron cargar los saldos.',
  );
  const busqueda = ref('');
  const estado = computed(() => (datos.value ? estadoDeLaCarga(datos.value) : null));

  return {
    datos,
    cargando,
    recargar: cargar,
    busqueda,
    estado,
    ...usarPermisosDeLaPantalla(estado),
    grupos: computed(() => agruparPorBodega(datos.value?.saldos ?? [], busqueda.value)),
    conFechaDeCapa: computed(() => datos.value?.metodo.metodo === 'peps'),
    intercambio: usarIntercambio(apiSaldosIniciales.intercambio, cargar),
    eliminar: usarEliminacion(cargar),
    ...usarMetodoDeLaPantalla(cargar),
  };
}
