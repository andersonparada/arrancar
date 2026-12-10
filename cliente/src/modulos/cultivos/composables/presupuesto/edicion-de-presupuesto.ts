import { textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import type { DatosDeRenglon, RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import type { TipoDeLabor } from '../../servicios/tipos-de-labor.api';

/** Lo que muestra cada campo de la ventana mientras se anota o se edita un renglón del presupuesto. */
export interface EdicionDeRenglon {
  abierta: boolean;
  id: string | null;
  rubroId: string | null;
  tipoDeLaborId: string | null;
  concepto: string;
  /** El mes como lo da el campo de mes: `AAAA-MM`. */
  mes: string;
  cantidad: string | number;
  unidad: string;
  costoUnitario: string | number;
  monto: string | number;
}

/** Un renglón nuevo; el mes arranca en el de la siembra planeada si ya se conoce. */
export const renglonDePresupuestoNuevo = (mes = ''): EdicionDeRenglon => ({
  abierta: true,
  id: null,
  rubroId: null,
  tipoDeLaborId: null,
  concepto: '',
  mes,
  cantidad: '',
  unidad: '',
  costoUnitario: '',
  monto: '',
});

/** La ventana abierta con lo que ya tiene el renglón. */
export const edicionDeRenglon = (renglon: RenglonDePresupuesto): EdicionDeRenglon => ({
  abierta: true,
  id: renglon.id,
  rubroId: renglon.rubroId,
  tipoDeLaborId: renglon.tipoDeLaborId,
  concepto: renglon.concepto,
  mes: renglon.mes.slice(0, 7),
  cantidad: textoDeEdicion(renglon.cantidad),
  unidad: textoDeEdicion(renglon.unidad),
  costoUnitario: textoDeEdicion(renglon.costoUnitario),
  monto: renglon.cantidad !== null && renglon.costoUnitario !== null ? '' : renglon.monto,
});

/** Si hay cantidad y costo unitario, el monto lo calcula el servidor: no se manda el que haya quedado escrito. */
export const montoSeCalcula = (edicion: Pick<EdicionDeRenglon, 'cantidad' | 'costoUnitario'>): boolean =>
  textoONulo(edicion.cantidad) !== null && textoONulo(edicion.costoUnitario) !== null;

/** Lo que se manda al guardar el renglón. */
export const datosDeRenglon = (edicion: EdicionDeRenglon): DatosDeRenglon => ({
  rubroId: edicion.rubroId ?? '',
  tipoDeLaborId: edicion.tipoDeLaborId,
  articuloId: null,
  concepto: edicion.concepto.trim(),
  mes: edicion.mes ? `${edicion.mes}-01` : '',
  cantidad: textoONulo(edicion.cantidad),
  unidad: textoONulo(edicion.unidad),
  costoUnitario: textoONulo(edicion.costoUnitario),
  monto: montoSeCalcula(edicion) ? null : textoONulo(edicion.monto),
});

/** Al elegir un tipo de labor, el renglón se carga al rubro de esa labor; sin tipo, queda el rubro que había. */
export function rubroDelTipoDeLabor(tipoId: string | null, tipos: TipoDeLabor[], actual: string | null): string | null {
  return tipos.find(({ id }) => id === tipoId)?.rubroId ?? actual;
}

/** El renglón después de que el usuario elige una labor (o la quita): toma el rubro de la labor y no cambia lo demás. */
export function elegirTipoDeLabor(
  edicion: EdicionDeRenglon,
  tipoId: string | null,
  tipos: TipoDeLabor[],
): EdicionDeRenglon {
  return { ...edicion, tipoDeLaborId: tipoId, rubroId: rubroDelTipoDeLabor(tipoId, tipos, edicion.rubroId) };
}

const ESCALA_DE_CANTIDAD = 10_000n;
const ESCALA_DE_COSTO = 1_000_000n;

/** Un decimal escrito como texto en enteros a esa escala; `null` si no es un número no negativo con tantos decimales. */
function aEscala(texto: string, decimales: number): bigint | null {
  const limpio = texto.trim();
  if (!new RegExp(`^\\d{1,12}(\\.\\d{1,${decimales}})?$`).test(limpio)) return null;
  const [enteros = '0', fraccion = ''] = limpio.split('.');
  return BigInt(enteros + fraccion.padEnd(decimales, '0'));
}

/** Los centavos enteros de un monto como texto (`"1250.50"` → `125050`); es solo para sumar y mostrar. */
export function aCentavos(monto: string): number {
  const negativo = monto.startsWith('-');
  const [enteros = '0', fraccion = ''] = monto.replace('-', '').split('.');
  const centavos = Number(enteros) * 100 + Number(fraccion.padEnd(2, '0').slice(0, 2));
  return negativo ? -centavos : centavos;
}

/** Centavos enteros como texto con dos decimales. */
export function deCentavos(centavos: number): string {
  const signo = centavos < 0 ? '-' : '';
  const digitos = String(Math.abs(centavos)).padStart(3, '0');
  return `${signo}${digitos.slice(0, -2)}.${digitos.slice(-2)}`;
}

/**
 * Lo que daría cantidad por costo unitario, redondeado a centavos, para mostrarlo mientras se escribe. El que guarda
 * es el servidor. `null` si falta alguno o no es un número.
 */
export function montoVistaPrevia(cantidad: string | number, costoUnitario: string | number): string | null {
  const [porCantidad, porCosto] = [aEscala(textoDeEdicion(cantidad), 4), aEscala(textoDeEdicion(costoUnitario), 6)];
  if (porCantidad === null || porCosto === null) return null;
  const divisor = ESCALA_DE_CANTIDAD * ESCALA_DE_COSTO;
  const centavos = (porCantidad * porCosto * 100n * 2n + divisor) / (divisor * 2n);
  return deCentavos(Number(centavos));
}

/** Una fila de la tabla: un rubro con lo presupuestado en cada mes. */
export interface FilaDePresupuesto {
  rubroId: string;
  rubroNombre: string;
  porMes: Record<string, number>;
  total: number;
  renglones: RenglonDePresupuesto[];
}

/** La tabla rubro × mes con sus totales, en centavos. */
export interface TablaDePresupuesto {
  meses: string[];
  filas: FilaDePresupuesto[];
  totalPorMes: Record<string, number>;
  total: number;
}

const mesDe = (renglon: RenglonDePresupuesto): string => renglon.mes.slice(0, 7);

/** Agrupa los renglones por rubro y por mes: los meses de menor a mayor y los rubros por nombre. */
export function tablaDePresupuesto(renglones: RenglonDePresupuesto[]): TablaDePresupuesto {
  const filas = new Map<string, FilaDePresupuesto>();
  const totalPorMes: Record<string, number> = {};
  for (const renglon of renglones) {
    const fila = filas.get(renglon.rubroId) ?? {
      rubroId: renglon.rubroId,
      rubroNombre: renglon.rubroNombre,
      porMes: {},
      total: 0,
      renglones: [],
    };
    const [mes, centavos] = [mesDe(renglon), aCentavos(renglon.monto)];
    fila.porMes[mes] = (fila.porMes[mes] ?? 0) + centavos;
    fila.total += centavos;
    fila.renglones.push(renglon);
    totalPorMes[mes] = (totalPorMes[mes] ?? 0) + centavos;
    filas.set(renglon.rubroId, fila);
  }
  return {
    meses: Object.keys(totalPorMes).sort(),
    filas: [...filas.values()].sort((a, b) => a.rubroNombre.localeCompare(b.rubroNombre, 'es')),
    totalPorMes,
    total: Object.values(totalPorMes).reduce((suma, centavos) => suma + centavos, 0),
  };
}

const MESES = ['ene', 'feb', 'mar', 'abr', 'may', 'jun', 'jul', 'ago', 'sep', 'oct', 'nov', 'dic'];

/** «2027-03» como «mar 2027», para los encabezados y las tarjetas. */
export function nombreDelMes(mes: string): string {
  const [anio = '', numero = ''] = mes.slice(0, 7).split('-');
  return `${MESES[Number(numero) - 1] ?? numero} ${anio}`;
}
