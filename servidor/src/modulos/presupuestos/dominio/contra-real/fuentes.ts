import type { FuenteDelReal } from '../presupuesto.js';
import type { MedidaDeRubro } from '../rubro.js';
import type { Fuentes, RubroDelReporte } from './entrada.js';
import type { MotivoSinComparar } from './salida.js';

/**
 * Lo que se fijó al aprobar manda mientras su módulo siga encendido; si no (o en un borrador), lo que la cuenta tenga
 * hoy. Lo fijado es del gasto: el ingreso sale de Contabilidad siempre que esté encendida, y las compras y las
 * inversiones, del Libro de compras.
 */
export function fuentesSegun(fijada: FuenteDelReal | null, activos: ReadonlySet<string>): Fuentes {
  const contabilidad = activos.has('contabilidad') ? 'contabilidad' : null;
  const libro = activos.has('libro-de-compras') ? 'libro' : null;
  const delGasto = fijada === 'libro_de_compras' && libro ? libro : (contabilidad ?? libro);
  return { gasto: delGasto, ingreso: contabilidad, compra: libro, inversion: libro };
}

type Motivo = (rubro: RubroDelReporte, fuentes: Fuentes) => MotivoSinComparar | null;

const porCuenta: Motivo = (rubro) => (rubro.cuentaIds.length > 0 ? null : 'sin_cuenta');
const porConcepto: Motivo = (rubro) => (rubro.conceptoIds.length > 0 ? null : 'sin_concepto');

const delLibro =
  (medida: 'compra' | 'inversion'): Motivo =>
  (rubro, fuentes) =>
    fuentes[medida] ? porConcepto(rubro, fuentes) : 'sin_fuente';

const POR_MEDIDA: Record<MedidaDeRubro, Motivo> = {
  solo_dinero: () => 'solo_dinero',
  ingreso: (rubro, fuentes) => (fuentes.ingreso ? porCuenta(rubro, fuentes) : 'sin_contabilidad'),
  gasto: (rubro, fuentes) => {
    if (!fuentes.gasto) return 'sin_fuente';
    return fuentes.gasto === 'contabilidad' ? porCuenta(rubro, fuentes) : porConcepto(rubro, fuentes);
  },
  compra: delLibro('compra'),
  inversion: delLibro('inversion'),
};

/** Por qué un rubro no se compara, o `null` si sí. Nunca se muestra un cero donde no hay con qué medir. */
export function motivoSinComparar(rubro: RubroDelReporte, fuentes: Fuentes): MotivoSinComparar | null {
  return POR_MEDIDA[rubro.mide](rubro, fuentes);
}
