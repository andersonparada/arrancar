import { computed, ref, watch } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiSolicitudes, type PaginaDeSolicitudes, type Solicitud } from '../../servicios/solicitudes.api';
import {
  conLasAprobablesPrimero,
  filtroDePestana,
  totalDePaginas,
  type ClaveDePestana,
} from './pestanas-de-solicitudes';
import { conMonedaSiSeConoce } from '../comunes/moneda-de-la-cuenta';
import { usarReferenciasDeCuenta } from '../cuentas-bancarias/referencias-de-cuenta';
import type { SolicitudConMoneda } from './detalles-de-solicitud';
import { usarResolucionesDeSolicitud } from './usar-resoluciones-de-solicitud';

const PAGINA_VACIA: PaginaDeSolicitudes = { solicitudes: [], total: 0, pagina: 1, porPagina: 50, avisos: [] };

const ordenarLaBandeja = (pestana: ClaveDePestana, solicitudes: Solicitud[]): Solicitud[] =>
  pestana === 'pendientes' ? conLasAprobablesPrimero(solicitudes) : solicitudes;

function abrirReferencia(resoluciones: ReturnType<typeof usarResolucionesDeSolicitud>, solicitud: Solicitud): void {
  resoluciones.referencia.abrir(solicitud);
  resoluciones.referencia.motivo = '';
}

/** La bandeja de solicitudes: la pestaña y la página elegidas, la lista con lo que se puede aprobar primero y las acciones. */
export function usarBandejaDeSolicitudes() {
  const pestana = ref<ClaveDePestana>('pendientes');
  const pagina = ref(1);
  const { datos, cargando, cargar } = usarCarga(
    () => apiSolicitudes.listar(filtroDePestana(pestana.value, pagina.value)),
    PAGINA_VACIA,
    'No se pudieron cargar las solicitudes.',
  );
  const resoluciones = usarResolucionesDeSolicitud(cargar);
  const ficha = ref<SolicitudConMoneda | null>(null);
  const { cuentasBancarias } = usarReferenciasDeCuenta(usarSesion().puede('bancos.cuentas-bancarias.ver'));
  watch(pestana, () => {
    pagina.value = 1;
    void cargar();
  });
  watch(pagina, cargar);
  const solicitudes = computed(() =>
    conMonedaSiSeConoce(ordenarLaBandeja(pestana.value, datos.value.solicitudes), cuentasBancarias.value),
  );
  const paginas = computed(() => totalDePaginas(datos.value.total, datos.value.porPagina));

  const pedirReferencia = (solicitud: Solicitud): void => abrirReferencia(resoluciones, solicitud);

  return { pestana, pagina, paginas, datos, solicitudes, cargando, ficha, resoluciones, pedirReferencia };
}
