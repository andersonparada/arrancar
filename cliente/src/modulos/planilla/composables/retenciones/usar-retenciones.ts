import { computed, ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiRetenciones, type RetencionesPorEntregar } from '../../servicios/retenciones.api';
import { agrupar, filtrarLineas, type FiltroDeRetenciones } from './grupos-de-retencion';

const NOMBRES: Record<FiltroDeRetenciones, string> = {
  todo: 'Todo lo pendiente',
  por_pagar: 'Por pagar',
  en_disputa: 'En disputa',
  por_aclarar: 'Por aclarar',
  sin_beneficiario: 'Sin beneficiario',
  sin_comprobante: 'Sin comprobante',
  falta_informar: 'Falta informar',
};

/** Lo que pasó de otra orden sale en el grupo de la que lo recibió, mientras haya algo que pagar. */
function gruposDe(datos: RetencionesPorEntregar, filtro: FiltroDeRetenciones) {
  const conTraslados = filtro === 'todo' || filtro === 'por_pagar';
  return agrupar(filtrarLineas(datos.lineas, filtro), conTraslados ? datos.reasignaciones : []);
}

function opcionesDeFiltro(datos: RetencionesPorEntregar | null) {
  const cuantos = (filtro: FiltroDeRetenciones): number => {
    if (!datos) return 0;
    if (filtro === 'sin_comprobante') return datos.sinComprobante.length;
    if (filtro === 'falta_informar') return datos.faltaInformar.length;
    return gruposDe(datos, filtro).length;
  };
  return (Object.keys(NOMBRES) as FiltroDeRetenciones[]).map((valor) => ({
    valor,
    texto: `${NOMBRES[valor]} (${cuantos(valor)})`,
  }));
}

/** Lo retenido por entregar, con sus filtros. */
export function usarRetenciones() {
  const filtro = ref<FiltroDeRetenciones>('todo');
  const { datos, cargando, fallo, cargar } = usarCarga<RetencionesPorEntregar | null>(
    () => apiRetenciones.porEntregar(),
    null,
    'No se pudo cargar lo retenido.',
  );
  const grupos = computed(() => (datos.value ? gruposDe(datos.value, filtro.value) : []));
  const filtros = computed(() => opcionesDeFiltro(datos.value));
  return { filtro, filtros, datos, grupos, cargando, fallo, cargar };
}
