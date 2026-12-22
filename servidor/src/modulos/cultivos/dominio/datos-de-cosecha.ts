import { esFechaValida } from './datos-de-ciclo.js';
import { CosechaInvalida, FechaDeCosechaInvalida } from './errores-de-cosechas.js';
import type { PapelDeProducto } from './productos-de-cultivo.js';

/** El máximo de renglones (productos y calidades) de una cosecha. */
export const MAXIMO_DE_RENGLONES_DE_COSECHA = 50;

export const METODOS_DE_MEDICION = ['bascula', 'volumen', 'conteo', 'estimado'] as const;
export type MetodoDeMedicion = (typeof METODOS_DE_MEDICION)[number];

/**
 * Con qué valor entra la cosecha: al costo del ciclo, a valor de referencia en una plantación en formación (CU-P13), o a
 * su valor neto realizable como «otros ingresos» (subproducto de un ciclo ya cerrado, CU-7f).
 */
export type ValuacionDeCosecha = 'costo' | 'valor_de_referencia' | 'otros_ingresos';

/** Lo que entró a bodega por un producto, con lo que respondió Inventarios (§5.13). Las cantidades van en la unidad base. */
export interface RenglonDeCosechaDatos {
  articuloId: string;
  papel: PapelDeProducto;
  /** Copia del precio de referencia vigente en la fecha (base del reparto conjunto). */
  precioDeReferencia: string | null;
  /** Copia de los costos de venta estimados del producto (%), que rebajan el valor de un subproducto. */
  costosDeVentaEstimados: string | null;
  /** Copia de si el producto cuenta en la producción del ciclo (el principal y las calidades con precio). */
  cuentaEnProduccion: boolean;
  loteId: string | null;
  cantidad: string;
  calidad: string | null;
  costoUnitarioProvisional: string;
  costoCentavos: number;
  movimientoId: string;
  metodoDeMedicion: MetodoDeMedicion;
  volumenM3: string | null;
  densidadTM3: string | null;
  mermaNormalPct: string | null;
  /** Lo medido antes de la merma normal; nulo si no hubo merma. */
  cantidadBruta: string | null;
  humedadPct: string | null;
  boletaDeBascula: string | null;
}

/** Lo que se sabe de una cosecha al registrarla: dónde, cuándo y qué productos entraron. */
export interface DatosDeCosecha {
  cicloId: string;
  /** La parcela del ciclo de donde salió la cosecha; nulo si no se sabe o salió de varias. */
  parcelaId: string | null;
  localidadId: string;
  fecha: string;
  bodegaId: string;
  documentoDeInventarioId: string;
  valuacion: ValuacionDeCosecha;
  /** La cuenta de resultados que Contabilidad acredita; solo con la valuación `otros_ingresos`. */
  cuentaDeOtrosIngresosId: string | null;
  /** Entró como subproducto con el ciclo ya cerrado (CU-7f): no forma parte del cierre y se anula sin reabrir el ciclo. */
  recibidaTrasCierre: boolean;
  /** Se cosechó antes de la carencia de algún insumo aplicado y vigente. */
  avisoDeCarencia: boolean;
  observaciones: string | null;
  renglones: RenglonDeCosechaDatos[];
}

/**
 * La fecha de la cosecha existe, no es futura y no es anterior a la fecha de inicio de la empresa.
 * @throws FechaDeCosechaInvalida si no cumple.
 */
export function exigirFechaDeCosecha(fecha: string, limites: { hoy: string; inicio: string | null }): void {
  if (!esFechaValida(fecha)) throw new FechaDeCosechaInvalida('La fecha de la cosecha no es válida.');
  if (fecha > limites.hoy) throw new FechaDeCosechaInvalida('La cosecha no puede tener fecha futura.');
  if (limites.inicio !== null && fecha < limites.inicio)
    throw new FechaDeCosechaInvalida(
      `La cosecha no puede ser anterior a la fecha de inicio de la empresa (${limites.inicio}).`,
    );
}

function exigirTexto(texto: string | null, campo: string, maximo: number): void {
  if (texto !== null && (texto.length < 1 || texto.length > maximo))
    throw new CosechaInvalida(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
}

function exigirPorcentaje(valor: string | null, campo: string, maximo: number): void {
  if (valor !== null && !(Number(valor) >= 0 && Number(valor) <= maximo))
    throw new CosechaInvalida(`"${campo}" va entre 0 y ${maximo}.`);
}

function exigirVolumenCompleto(volumenM3: string | null, densidadTM3: string | null): void {
  if (volumenM3 === null || densidadTM3 === null)
    throw new CosechaInvalida('Medir por volumen pide el volumen y la densidad.');
  if (!(Number(volumenM3) > 0)) throw new CosechaInvalida('El volumen debe ser mayor que cero.');
  if (Number(densidadTM3) < 0.1 || Number(densidadTM3) > 2)
    throw new CosechaInvalida('La densidad va entre 0.1 y 2 toneladas por m³.');
}

function exigirVolumen(renglon: RenglonDeCosechaDatos): void {
  const { metodoDeMedicion, volumenM3, densidadTM3 } = renglon;
  if (metodoDeMedicion === 'volumen') return exigirVolumenCompleto(volumenM3, densidadTM3);
  if (volumenM3 !== null || densidadTM3 !== null)
    throw new CosechaInvalida('El volumen y la densidad solo van cuando se mide por volumen.');
}

function exigirRenglon(renglon: RenglonDeCosechaDatos): void {
  if (!(Number(renglon.cantidad) > 0)) throw new CosechaInvalida('Cada producto lleva una cantidad mayor que cero.');
  if (renglon.costoCentavos < 0) throw new CosechaInvalida('El costo de un producto no puede ser negativo.');
  if (renglon.cantidadBruta !== null && Number(renglon.cantidadBruta) < Number(renglon.cantidad))
    throw new CosechaInvalida('La cantidad medida no puede ser menor que la que entra a la bodega.');
  exigirTexto(renglon.calidad, 'Calidad', 40);
  exigirTexto(renglon.boletaDeBascula, 'Boleta de báscula', 40);
  exigirPorcentaje(renglon.mermaNormalPct, 'Merma normal', 90);
  exigirPorcentaje(renglon.humedadPct, 'Humedad', 100);
  exigirVolumen(renglon);
}

/** @throws CosechaInvalida si los datos no cumplen las reglas de §5.13. */
export function exigirCosechaValida(datos: DatosDeCosecha): void {
  const { renglones } = datos;
  if (renglones.length === 0) throw new CosechaInvalida('Escriba al menos un producto.');
  if (renglones.length > MAXIMO_DE_RENGLONES_DE_COSECHA)
    throw new CosechaInvalida(`Una cosecha lleva hasta ${MAXIMO_DE_RENGLONES_DE_COSECHA} productos.`);
  renglones.forEach(exigirRenglon);
  exigirTexto(datos.observaciones, 'Observaciones', 300);
  if ((datos.valuacion === 'otros_ingresos') !== (datos.cuentaDeOtrosIngresosId !== null))
    throw new CosechaInvalida('La cuenta de otros ingresos va solo cuando la cosecha entra como otros ingresos.');
}
