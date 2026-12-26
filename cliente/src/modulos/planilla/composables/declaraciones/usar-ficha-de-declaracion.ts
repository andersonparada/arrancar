import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiDeclaraciones } from '../../servicios/declaraciones.api';
import type { AvisoDeDeclaracion, Declaracion } from '../../servicios/declaraciones.tipos';
import { usarAnulacionDePago } from '../pagos/usar-anulacion-de-pago';
import { usarMediosDePago } from '../pagos/usar-medios-de-pago';
import { accionesDeLaDeclaracion } from './acciones-de-declaracion';
import { tituloDeLaDeclaracion } from './detalles-de-declaracion';
import { cambianLosRecargos, datosDePagoDeLaBoleta, problemaDeLosRecargos } from './edicion-de-declaracion';
import { consecuenciasDeAnularLaDeclaracion, resumenDePagar } from './resumenes-de-declaracion';
import { usarPagoABanco } from './usar-pago-a-banco';
import { montoAPagar } from './cuota-minima';
import { usarCuotaMinima } from './usar-cuota-minima';
import { usarPermisosDeDeclaraciones } from './usar-permisos-de-declaraciones';
import { usarPresentacion } from './usar-presentacion';

/** Pagar la boleta del IGSS: lo que avisa Bancos al pagar se guarda para mostrarlo junto a la ficha. */
function usarPagoDeLaBoleta(declaracion: () => Declaracion | null, recargar: () => Promise<void>) {
  const medios = usarMediosDePago();
  const avisos = ref<AvisoDeDeclaracion[]>([]);
  const pago = usarPagoABanco({
    medios,
    resumen: (cuenta, { recargos }) => {
      const actual = declaracion()!;
      const monto = montoAPagar(actual, recargos);
      return resumenDePagar({ destino: 'de cuotas al IGSS', mes: actual.mes, monto, cuenta });
    },
    inicial: () => ({ recargos: declaracion()!.recargos ?? '' }),
    armarDatos: datosDePagoDeLaBoleta,
    problemasPropios: (edicion) => problemaDeLosRecargos(declaracion()!.recargos, edicion),
    enviar: (datos) => apiDeclaraciones.pagar(declaracion()!.id, datos),
    exito: 'Boleta pagada: la declaración quedó pagada.',
    alTerminar: async (pagada) => {
      avisos.value = pagada.avisos;
      await recargar();
    },
  });
  const cifras = cifrasDeLoEscrito(declaracion, () => pago.edicion.value.recargos);
  return { medios, avisosDelPago: avisos, pago, ...cifras };
}

/** Lo que se va a pagar con los recargos escritos, y si por ellos hace falta un motivo. */
function cifrasDeLoEscrito(declaracion: () => Declaracion | null, recargos: () => string) {
  const montoQueSePaga = computed(() => {
    const actual = declaracion();
    return actual ? montoAPagar(actual, recargos()) : null;
  });
  const pideMotivoDeRecargos = computed(() => {
    const actual = declaracion();
    return !!actual && cambianLosRecargos(actual.recargos, recargos());
  });
  return { montoQueSePaga, pideMotivoDeRecargos };
}

/** Anular la declaración: lo que pasa depende de en qué estado esté. */
function usarAnulacionDeLaDeclaracion(declaracion: () => Declaracion | null, recargar: () => Promise<void>) {
  const anulacion = usarAnulacionDePago({
    enviar: (datos) => apiDeclaraciones.anular(declaracion()!.id, datos),
    exito: 'Declaración anulada: el mes quedó libre.',
    alTerminar: recargar,
  });
  const consecuencias = computed(() => {
    const actual = declaracion();
    return actual ? consecuenciasDeAnularLaDeclaracion(actual.estado) : [];
  });
  return { anulacion, consecuencias };
}

/** La ficha de una declaración: sus cifras y fechas, presentarla, pagar la boleta del IGSS y anularla. */
export function usarFichaDeDeclaracion(declaracionId: string) {
  const carga = usarCarga(
    () => apiDeclaraciones.obtener(declaracionId),
    null as Declaracion | null,
    'No se pudo cargar la declaración.',
  );
  const declaracion = carga.datos;
  const { medios, ...boleta } = usarPagoDeLaBoleta(() => declaracion.value, carga.cargar);
  const anular = usarAnulacionDeLaDeclaracion(() => declaracion.value, carga.cargar);
  const permisos = usarPermisosDeDeclaraciones(medios.bancosActivo && medios.puedeVerCuentas);
  return {
    declaracion,
    cargando: carga.cargando,
    ...boleta,
    medios,
    titulo: computed(() => (declaracion.value ? tituloDeLaDeclaracion(declaracion.value.mes) : '')),
    acciones: computed(() => (declaracion.value ? accionesDeLaDeclaracion(declaracion.value, permisos) : null)),
    consecuenciasDeAnular: anular.consecuencias,
    cuotaMinima: usarCuotaMinima(declaracion),
    presentacion: usarPresentacion(() => declaracion.value, carga.cargar),
    anulacion: anular.anulacion,
  };
}
