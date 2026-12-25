import { computed, ref, watch, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import type { Empresa } from '../servicios/empresas.api';
import { apiDatosDeEmpresa, type CargaInicial, type DatosFiscales } from '../servicios/datos-de-empresa.api';
import { detallesDeCargaInicial, detallesDeEmpresa } from './detalles-de-empresa';
import { estadoDeFichaDeEmpresa } from './estado-de-ficha-de-empresa';
import { usarEmpresas } from './usar-empresas';

const estadoDeLaFicha = (
  pantalla: Pick<ReturnType<typeof usarEmpresas>, 'cargando' | 'fallo'>,
  empresa: Ref<Empresa | null>,
) =>
  computed(() =>
    estadoDeFichaDeEmpresa({
      cargando: pantalla.cargando.value,
      fallo: pantalla.fallo.value,
      hayEmpresa: empresa.value !== null,
    }),
  );

/** La carga inicial y los datos fiscales de la ficha; se vuelven a traer al cerrar la ventana de edición, que pudo cambiarlos. */
function usarDatosDeLaFicha(empresaId: string, edicion: Ref<{ abierta: boolean }>) {
  const carga = usarCarga<CargaInicial | null>(
    () => apiDatosDeEmpresa.obtenerCargaInicial(empresaId),
    null,
    'No se pudo cargar la carga inicial de la empresa.',
  );
  const fiscales = usarCarga<DatosFiscales | null>(
    () => apiDatosDeEmpresa.obtenerDatosFiscales(empresaId),
    null,
    'No se pudieron cargar los datos fiscales de la empresa.',
  );
  watch(
    () => edicion.value.abierta,
    (abierta) => {
      if (!abierta) void Promise.all([carga.cargar(), fiscales.cargar()]);
    },
  );
  return { carga: carga.datos, fiscales: fiscales.datos };
}

/** Quien llega con el enlace para editar (a cerrar la carga inicial) encuentra la ventana abierta, si puede editar. */
function abrirAlLlegar(empresa: Ref<Empresa | null>, abrir: (empresa: Empresa) => void): void {
  if (!usarSesion().puede('empresas.editar')) return;
  let pendiente = true;
  watch(
    empresa,
    (cargada) => {
      if (!cargada || !pendiente) return;
      pendiente = false;
      abrir(cargada);
    },
    { immediate: true },
  );
}

/** Quien llega a cerrar la carga inicial va derecho al botón, una sola vez: al cerrar la ventana se olvida. */
function usarLlegadaAlCierre(pedido: boolean, edicion: Ref<{ abierta: boolean }>): Ref<boolean> {
  const irAlCierre = ref(pedido);
  watch(
    () => edicion.value.abierta,
    (abierta) => {
      if (!abierta) irAlCierre.value = false;
    },
  );
  return irAlCierre;
}

/** La ficha de una empresa: sus datos, la fecha de inicio y la ventana de edición, que es la misma de la lista. */
export function usarFichaDeEmpresa(empresaId: string, { editarAlLlegar = false, cerrarAlLlegar = false } = {}) {
  const pantalla = usarEmpresas();
  const { carga, fiscales } = usarDatosDeLaFicha(empresaId, pantalla.edicion);
  const empresa = computed(() => pantalla.empresas.value.find(({ id }) => id === empresaId) ?? null);
  const detalles = computed(() => [
    ...(empresa.value ? detallesDeEmpresa(empresa.value, fiscales.value) : []),
    ...(carga.value ? detallesDeCargaInicial(carga.value) : []),
  ]);
  const estado = estadoDeLaFicha(pantalla, empresa);
  if (editarAlLlegar) abrirAlLlegar(empresa, pantalla.abrir);
  const irAlCierre = usarLlegadaAlCierre(cerrarAlLlegar, pantalla.edicion);
  return { ...pantalla, empresa, detalles, estado, irAlCierre };
}
