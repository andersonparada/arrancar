import { aEscalado, dividirRedondeando } from '../../dominio/formula/escala.js';
import type { GoceDeLaLinea, LineaImprimible } from '../dto/impresion.dto.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';
import {
  cantidadEscrita,
  centavosDeLaCuenta,
  conSuUnidad,
  daElImporte,
  porPrecio,
  sinCerosDeSobra,
  tal,
  type Explicacion,
  type LineaConCantidad,
} from './escritura-de-la-cuenta.js';
import { explicacionDeLaComision } from './explicacion-de-la-comision.js';
import { delAsueto, delSeptimo } from './explicacion-de-la-semana.js';
import { deLaBonificacion, delPermisoConGoce, delSalario } from './explicacion-por-dias.js';

export { cantidadEscrita, centavosDeLaCuenta, conSuUnidad, sinCerosDeSobra, type Explicacion };

/**
 * De dónde sale la cifra de un renglón del recibo de pago. Regla única: «cantidad × valor» se imprime solo si,
 * redondeado al centavo, da el importe; si no, la cantidad con su unidad y una nota que explica la cuenta. De un monto
 * ajustado a mano no se deduce ni se multiplica nada. No calcula nada del pago: solo escribe lo que las líneas guardan.
 */

const AJUSTADO = 'Monto ajustado por la empresa';
export const INCLUYE_AJUSTADO = 'Incluye un monto ajustado por la empresa';

const horasExtra = (linea: LineaConCantidad): Explicacion => ({
  detalle: conSuUnidad(linea.cantidad, 'hora'),
  nota: 'Incluye el recargo de la hora extra',
});

/** Las líneas cuyo valor no es un precio por unidad: cada una dice lo suyo. */
function sinPrecioPorUnidad(linea: LineaConCantidad): Explicacion {
  if (linea.naturaleza === 'salario_extraordinario') return horasExtra(linea);
  if (linea.origen === 'condicion') return delSalario(linea) ?? { detalle: conSuUnidad(linea.cantidad, 'día') };
  if (linea.origen === 'sistema' && linea.novedadId !== null) {
    const nota = `El ${sinCerosDeSobra(linea.valor!)} % de su salario por día`;
    return { detalle: conSuUnidad(linea.cantidad, 'día'), nota };
  }
  return { detalle: cantidadEscrita(linea.cantidad) };
}

const esDeLaSemana = (linea: LineaImprimible): boolean =>
  linea.origen === 'sistema' && linea.semanaDesde !== null && linea.base !== null;

/** El ingreso de salario que el sistema pone sin novedad, semana, fecha ni base: el permiso con goce. */
const esPermisoConGoce = (linea: LineaImprimible): boolean =>
  linea.tipo === 'ingreso' &&
  linea.origen === 'sistema' &&
  linea.naturaleza === 'salario_ordinario' &&
  [linea.novedadId, linea.semanaDesde, linea.fecha, linea.base].every((dato) => dato === null);

/** Sin precio guardado: la hora extra dice su unidad y su recargo; lo demás, su cantidad. */
const sinValor = (linea: LineaConCantidad): Explicacion =>
  linea.naturaleza === 'salario_extraordinario' ? horasExtra(linea) : tal(linea);

/** La cuenta de la línea que nadie tocó, según de dónde sale su importe. */
function segunSuClase(linea: LineaConCantidad, horasSemanales: string | null): Explicacion {
  if (esDeLaSemana(linea)) return linea.valor === null ? delAsueto(linea) : delSeptimo(linea);
  if (esPermisoConGoce(linea)) return delPermisoConGoce(linea);
  if (linea.valor === null) return sinValor(linea);
  if (linea.naturaleza === 'bonificacion_incentivo' && linea.origen === 'sistema') {
    return deLaBonificacion(linea, horasSemanales);
  }
  return daElImporte(linea) ? tal(linea) : sinPrecioPorUnidad(linea);
}

/** Los días pagados (con su diario si da el importe), los hábiles que se restan y las fechas del goce. */
function delGoce(linea: LineaConCantidad, goce: GoceDeLaLinea): Explicacion {
  const cuantos = daElImporte(linea)
    ? porPrecio(linea.cantidad, 'día', linea.valor!)
    : conSuUnidad(linea.cantidad, 'día');
  const habiles = conSuUnidad(goce.diasHabiles, 'día');
  const fechas = `${ddmmaaaaConBarras(goce.primerDia)} al ${ddmmaaaaConBarras(goce.ultimoDia)}`;
  return { detalle: `${cuantos}; ${habiles} de trabajo`, nota: `Vacaciones del ${fechas}` };
}

/** El complemento de un goce «con su sueldo»: sin días, que ya van en el sueldo. */
const delComplemento = (goce: GoceDeLaLinea): Explicacion => ({
  detalle: '',
  nota: `Lo que falta a las vacaciones del ${ddmmaaaaConBarras(goce.primerDia)} al ${ddmmaaaaConBarras(goce.ultimoDia)}`,
});

/** Qué se escribe junto al importe de una línea que no se agrupa. */
export function explicarLinea(linea: LineaImprimible, horasSemanales: string | null): Explicacion {
  if (linea.motivoDeAjuste !== null) return { detalle: '', nota: AJUSTADO };
  if (linea.cantidad === null) {
    return linea.goce ? delComplemento(linea.goce) : (explicacionDeLaComision(linea) ?? { detalle: '' });
  }
  if (linea.goce) return delGoce(linea as LineaConCantidad, linea.goce);
  return segunSuClase(linea as LineaConCantidad, horasSemanales);
}

/** Uno de los renglones que una fila agrupada junta. */
export interface RenglonAgrupado {
  cantidad: string;
  /** Vacío si la línea no lo guarda: se deduce de su importe. */
  precio: string;
  unidad: string;
  /** Centavos. */
  monto: number;
  /** La oficina fijó su monto a mano. */
  ajustado: boolean;
}

const precioDeducido = ({ cantidad, monto }: RenglonAgrupado): string => {
  const c = aEscalado(cantidad);
  if (c === null || c === 0n) return '';
  return (Number(dividirRedondeando(BigInt(monto) * 1_000_000n, c)) / 10_000).toFixed(4);
};

const sumaDeCantidades = (renglones: readonly RenglonAgrupado[]): string =>
  (renglones.reduce((suma, r) => suma + Math.round(Number(r.cantidad) * 10_000), 0) / 10_000).toFixed(4);

/** El único precio de todos los renglones, si cantidad por precio da la suma; `null` si no. */
function precioComun(renglones: readonly RenglonAgrupado[], total: string): string | null {
  const precios = new Set(renglones.map((r) => sinCerosDeSobra(r.precio || precioDeducido(r))));
  const [precio] = precios;
  const monto = renglones.reduce((suma, r) => suma + r.monto, 0);
  return precios.size === 1 && centavosDeLaCuenta(total, precio!) === monto ? precio! : null;
}

/** La cuenta de varios renglones de un concepto: se multiplica solo si todos son de la misma unidad y precio. */
export function explicarGrupo(renglones: readonly RenglonAgrupado[]): Explicacion {
  const unidades = new Set(renglones.map(({ unidad }) => unidad));
  const [unidad] = unidades;
  const total = sumaDeCantidades(renglones).replace(/00$/, '');
  const solo = unidades.size === 1 ? conSuUnidad(total, unidad!) : '';
  if (renglones.some(({ ajustado }) => ajustado)) return { detalle: solo, nota: INCLUYE_AJUSTADO };
  const precio = unidades.size === 1 ? precioComun(renglones, total) : null;
  if (precio !== null) return { detalle: porPrecio(total, unidad!, precio) };
  return { detalle: solo, nota: 'Vea el detalle de lo trabajado' };
}
