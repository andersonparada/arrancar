import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  EstadoBuscadoDeRetencion,
  EstadoVisibleDeRetencion,
  FiltroDeRetenciones,
  RetencionRecibida,
} from '../../servicios/retenciones.api';
import { SELECCION_DE_RETENCIONES, VENTANA_DE_RETENCIONES } from '../../textos-de-retenciones';
import { etiquetaDePeriodo } from '../documentos/filtros-de-documentos';
import { sumarMontos } from '../comunes/dinero';
import { cuentaSoloConConstancia, esDeFacturaEspecial } from './mes-de-la-retencion';

/** Lo que el usuario escoge en la lista; el texto vacío significa «todos». El período va como `AAAA-MM`. */
export interface FiltrosDeRetenciones {
  periodo: string;
  clienteId: string;
  constancia: '' | 'con' | 'sin';
  estado: EstadoBuscadoDeRetencion;
}

/** Al abrir: todo lo vigente, para no esconder lo que falta por documentar. */
export const filtrosDeRetencionesIniciales = (): FiltrosDeRetenciones => ({
  periodo: '',
  clienteId: '',
  constancia: '',
  estado: 'vigente',
});

/** Lo que se manda al servidor: el período como el primer día del mes y nada de lo que quedó en «todos». */
export function consultaDeRetenciones(filtros: FiltrosDeRetenciones): FiltroDeRetenciones {
  return {
    periodo: filtros.periodo ? `${filtros.periodo}-01` : undefined,
    clienteId: filtros.clienteId || undefined,
    constancia: filtros.constancia || undefined,
    estado: filtros.estado,
  };
}

/** Cuántos filtros distintos de «todos» hay (el estado cuenta solo si no es el de omisión). */
export function cantidadDeFiltrosDeRetenciones(filtros: FiltrosDeRetenciones): number {
  const puestos = [filtros.periodo, filtros.clienteId, filtros.constancia];
  return puestos.filter(Boolean).length + (filtros.estado === 'vigente' ? 0 : 1);
}

const ESTADOS_EDITABLES: readonly EstadoVisibleDeRetencion[] = ['esperada', 'informada'];
/** La descontada también se ampara: el papel llega después del descuento. */
const ESTADOS_CON_CONSTANCIA_POSIBLE: readonly EstadoVisibleDeRetencion[] = [...ESTADOS_EDITABLES, 'descontada'];

/** Qué acciones muestra una retención, según el estado que deduce el servidor. */
export function accionesDeLaRetencion(
  retencion: Pick<RetencionRecibida, 'estadoVisible' | 'regla' | 'constanciaId' | 'estado'>,
) {
  const sinTocar = ESTADOS_EDITABLES.includes(retencion.estadoVisible);
  return {
    ajustar: sinTocar,
    anular: sinTocar,
    constancia: ESTADOS_CON_CONSTANCIA_POSIBLE.includes(retencion.estadoVisible),
    // En el IVA sin constancia el cambio no tendría efecto: el mes se calcula de nuevo al anotarla.
    periodo:
      retencion.estadoVisible !== 'anulada' && !esDeFacturaEspecial(retencion.regla) && !esperaConstancia(retencion),
  };
}

/** Por qué una retención no se puede marcar para una constancia con las ya marcadas; `null` si se puede. */
export function motivoDeNoMarcar(candidata: RetencionRecibida, marcadas: readonly RetencionRecibida[]): string | null {
  if (!accionesDeLaRetencion(candidata).constancia) return null;
  const [primera] = marcadas;
  if (!primera || primera.id === candidata.id) return null;
  const mismoGrupo = primera.clienteId === candidata.clienteId && primera.impuesto === candidata.impuesto;
  return mismoGrupo ? null : SELECCION_DE_RETENCIONES.otroClienteOImpuesto;
}

/** Las que se pueden amparar con una constancia: ni anuladas ni con constancia (la descontada sí). */
export const sinConstanciaPosible = (retenciones: readonly RetencionRecibida[]): RetencionRecibida[] =>
  retenciones.filter((retencion) => accionesDeLaRetencion(retencion).constancia);

/** Las que comparten cliente e impuesto con `modelo` y se pueden marcar. */
export const delMismoGrupo = (
  modelo: RetencionRecibida,
  retenciones: readonly RetencionRecibida[],
): RetencionRecibida[] =>
  sinConstanciaPosible(retenciones).filter((r) => r.clienteId === modelo.clienteId && r.impuesto === modelo.impuesto);

/** Quita de la selección lo que ya no está en la lista (se recargó o se filtró). */
export const depurarSeleccion = (ids: readonly string[], lista: readonly RetencionRecibida[]): string[] => {
  const posibles = new Set(sinConstanciaPosible(lista).map((r) => r.id));
  return ids.filter((id) => posibles.has(id));
};

/** Agrega o quita un id de la selección. */
export const alternarId = (ids: readonly string[], id: string): string[] =>
  ids.includes(id) ? ids.filter((marcado) => marcado !== id) : [...ids, id];

export const marcadasDe = (ids: readonly string[], lista: readonly RetencionRecibida[]): RetencionRecibida[] =>
  lista.filter((retencion) => ids.includes(retencion.id));

export const totalDeLaSeleccion = (marcadas: readonly RetencionRecibida[]): string =>
  sumarMontos(marcadas.map((retencion) => retencion.monto));

/** «Noviembre de 2026» a partir del primer día del mes. */
export function periodoEnLetras(periodo: string): string {
  const texto = etiquetaDePeriodo(periodo);
  return texto.charAt(0).toUpperCase() + texto.slice(1);
}

export const SIN_CONSTANCIA_NO_SE_RESTA = 'Sin constancia: todavía no se resta';

/** El IVA sin constancia no entra en ninguna declaración: no se le anuncia un mes. */
export const esperaConstancia = (retencion: Pick<RetencionRecibida, 'regla' | 'constanciaId' | 'estado'>): boolean =>
  retencion.estado === 'vigente' && retencion.constanciaId === null && cuentaSoloConConstancia(retencion.regla);

/** Lo que muestra cada tarjeta, además del cliente y la regla. */
export function detallesDeRetencion(retencion: RetencionRecibida): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Retenido', valor: formatearMonto(retencion.monto) },
    { etiqueta: 'Base', valor: formatearMonto(retencion.base) },
    {
      etiqueta: 'Cuenta en',
      valor: esperaConstancia(retencion) ? SIN_CONSTANCIA_NO_SE_RESTA : periodoEnLetras(retencion.periodoDeAplicacion),
    },
  ];
  if (retencion.porcentaje) detalles.splice(2, 0, { etiqueta: 'Porcentaje', valor: `${retencion.porcentaje} %` });
  if (retencion.descontadaEn) {
    detalles.push({ etiqueta: 'Descontada el', valor: formatearFecha(retencion.descontadaEn) });
  }
  if (retencion.referenciaDeSaldoInicial) {
    detalles.push({ etiqueta: VENTANA_DE_RETENCIONES.saldoInicial, valor: retencion.referenciaDeSaldoInicial });
  }
  if (retencion.motivoDelAjuste)
    detalles.push({ etiqueta: 'Motivo del ajuste', valor: retencion.motivoDelAjuste, largo: true });
  return detalles;
}

export const textoDeCantidad = (cantidad: number, singular: string, plural: string): string =>
  `${cantidad} ${cantidad === 1 ? singular : plural}`;
