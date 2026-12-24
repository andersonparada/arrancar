import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { aEscalado, dividirRedondeando } from '../../dominio/formula/escala.js';
import type { LineaImprimible } from '../dto/impresion.dto.js';

/**
 * De dónde sale la cifra de un renglón del recibo de pago. Regla única: «cantidad × valor» se imprime solo si,
 * redondeado al centavo, da el importe; si no, la cantidad con su unidad y una nota que explica la cuenta. No calcula
 * nada del pago: solo escribe lo que las líneas ya guardan.
 */
export interface Explicacion {
  detalle: string;
  nota?: string;
}

const DIVISORES_DEL_SALARIO = [
  [30, 'al mes'],
  [15, 'por quincena'],
  [7, 'por semana'],
  [31, 'al mes'],
  [29, 'al mes'],
  [28, 'al mes'],
] as const;

/** Los días con que el motor divide la bonificación: 30, o los del mes si es más corto. */
const DIVISORES_DE_LA_BONIFICACION = [30, 29, 28] as const;

/** Horas semanales de la jornada diurna: contra ellas prorratea el motor la bonificación parcial. */
const HORAS_SEMANALES_DE_REFERENCIA = 44;

/** `110.0000` se lee `110.00`; los demás decimales se conservan. */
export const sinCerosDeSobra = (cifra: string): string => cifra.replace(/(\.\d\d)00$/, '$1');

/** `5.00` se lee `5`; `0.50` se queda como está. */
export const cantidadEscrita = (cifra: string): string => sinCerosDeSobra(cifra).replace(/\.00$/, '');

/** Cantidad por precio, en centavos redondeados; `null` si alguno no es un número de hasta cuatro decimales. */
export function centavosDeLaCuenta(cantidad: string, precio: string): number | null {
  const [c, p] = [aEscalado(cantidad), aEscalado(precio)];
  return c === null || p === null ? null : Number(dividirRedondeando(c * p, 1_000_000n));
}

/** La unidad como se dice de esa cantidad: `23 cajas`, `1 día`, `3 horas extra`, `2 quintales`. */
export function conSuUnidad(cantidad: string, unidad: string): string {
  const texto = /^[A-ZÁÉÍÓÚ][a-záéíóú ]+$/.test(unidad) ? unidad.toLowerCase() : unidad;
  return `${cantidadEscrita(cantidad)} ${Number(cantidad) === 1 ? texto : enPlural(texto)}`;
}

/** Las abreviaturas (`lb`, `qq`, `m²`) y los nombres de varias palabras se quedan como están. */
function enPlural(unidad: string): string {
  if (unidad === 'hora extra') return 'horas extra';
  if (unidad.length <= 2 || !/^[a-záéíóúñü]+$/i.test(unidad) || unidad.endsWith('s')) return unidad;
  if (unidad.endsWith('z')) return `${unidad.slice(0, -1)}ces`;
  if (unidad.endsWith('ón')) return `${unidad.slice(0, -2)}ones`;
  return /[aeiouáéó]$/i.test(unidad) ? `${unidad}s` : `${unidad}es`;
}

const quetzales = (centavos: number): string => `Q ${montoParaElPdf(centavos)}`;

const porPrecio = (cantidad: string, unidad: string, precio: string): string =>
  `${conSuUnidad(cantidad, unidad)} × ${sinCerosDeSobra(precio)}`;

interface LineaConCantidad extends LineaImprimible {
  cantidad: string;
}

const montoDe = (linea: LineaImprimible): number => aCentavos(linea.monto ?? '0');

const daElImporte = (linea: LineaConCantidad): boolean =>
  linea.valor !== null && centavosDeLaCuenta(linea.cantidad, linea.valor) === montoDe(linea);

/** La cuenta tal cual, para la línea cuyo producto sí da el importe (o no hay otra cosa que decir). */
const tal = (linea: LineaConCantidad): Explicacion => ({
  detalle:
    linea.valor === null
      ? sinCerosDeSobra(linea.cantidad)
      : `${sinCerosDeSobra(linea.cantidad)} × ${sinCerosDeSobra(linea.valor)}`,
});

/** Lo ganado en la semana entre el divisor de la empresa o, si trabajó de más, entre sus días. */
function delSeptimo(linea: LineaConCantidad): Explicacion {
  const base = aCentavos(linea.base!);
  const divisor = Number(linea.valor);
  const monto = montoDe(linea);
  const da = (entre: number): boolean => Math.round(base / entre) === monto;
  const detalle = porPrecio('1', 'día', sinCerosDeSobra((monto / 100).toFixed(2)));
  const nota = `Lo ganado en la semana, ${quetzales(base)} ÷`;
  if (da(divisor)) return { detalle, nota: `${nota} ${divisor}` };
  if (da(Number(linea.cantidad))) return { detalle, nota: `${nota} ${cantidadEscrita(linea.cantidad)} días` };
  return { detalle: '', nota: 'Diferencia de la semana' };
}

/**
 * El asueto: su parte del día por lo que vale el día. El día se guarda redondeado al centavo, así que la mitad puede
 * quedar un centavo lejos de lo pagado sin que haya ninguna diferencia.
 */
function delAsueto(linea: LineaConCantidad): Explicacion {
  const centavosDelDia = aCentavos(linea.base!);
  const diario = (centavosDelDia / 100).toFixed(2);
  const cuenta = centavosDeLaCuenta(linea.cantidad, diario)!;
  if (cuenta === montoDe(linea)) return { detalle: porPrecio(linea.cantidad, 'día', diario) };
  const esMedioDia = Number(linea.cantidad) < 1 && Math.abs(cuenta - montoDe(linea)) === 1;
  const nota = esMedioDia ? `Medio día de ${quetzales(centavosDelDia)}` : 'Diferencia de la semana';
  return { detalle: conSuUnidad(linea.cantidad, 'día'), nota };
}

/** La parte de la bonificación que toca a una jornada parcial, si la empresa la paga proporcional. */
const factorDeLaJornada = (horasSemanales: string): number =>
  Math.min(1, Number(horasSemanales) / HORAS_SEMANALES_DE_REFERENCIA);

/**
 * La línea guarda la cantidad con dos decimales y el motor paga con la fracción exacta (5.83 es 35/6): la cuenta
 * rehecha puede alejarse hasta media centésima de día, más el medio centavo del redondeo del importe.
 */
function daConLaCantidadGuardada(linea: LineaConCantidad, centavosPorDia: number): boolean {
  const holgura = Math.max(1, centavosPorDia * 0.005 + 0.5);
  return Math.abs(centavosPorDia * Number(linea.cantidad) - montoDe(linea)) <= holgura;
}

/** El divisor del mes con el que la bonificación por ese factor da el importe de la línea. */
function divisorQueDa(linea: LineaConCantidad, factor: number): number | undefined {
  const mensual = (Number(aEscalado(linea.valor!)!) / 100) * factor;
  return DIVISORES_DE_LA_BONIFICACION.find((dias) => daConLaCantidadGuardada(linea, mensual / dias));
}

/** Fue menos que lo de sus días: por la jornada solo si esa cuenta da el importe; si no, fue el tope del mes. */
function porQueFueMenos(linea: LineaConCantidad, horasSemanales: string | null): string {
  const porLaJornada = horasSemanales !== null && divisorQueDa(linea, factorDeLaJornada(horasSemanales)) !== undefined;
  return porLaJornada ? 'Proporcional a su jornada' : 'Lo que faltaba del mes';
}

/** La bonificación: días por lo que toca cada día; si no da, por qué fue menos. */
function deLaBonificacion(linea: LineaConCantidad, horasSemanales: string | null): Explicacion {
  const solo = conSuUnidad(linea.cantidad, 'día');
  const dias = divisorQueDa(linea, 1);
  if (dias === undefined) return { detalle: solo, nota: porQueFueMenos(linea, horasSemanales) };
  const mensual = aEscalado(linea.valor!)!;
  const diario = (Number(dividirRedondeando(mensual, BigInt(dias))) / 10_000).toFixed(4);
  const da = centavosDeLaCuenta(linea.cantidad, diario) === montoDe(linea);
  const detalle = da ? porPrecio(linea.cantidad, 'día', diario) : solo;
  return { detalle, nota: `${quetzales(Number(mensual) / 100)} al mes ÷ ${dias} días` };
}

/** El sueldo y los montos por mes: el salario pactado entre los días de su unidad, por los días pagados. */
function delSalario(linea: LineaConCantidad): Explicacion | null {
  const salario = Math.round(Number(linea.valor) * 100);
  const hallado = DIVISORES_DEL_SALARIO.find(([dias]) => daConLaCantidadGuardada(linea, salario / dias));
  if (hallado === undefined) return null;
  const [dias, cadaCuanto] = hallado;
  return { detalle: conSuUnidad(linea.cantidad, 'día'), nota: `${quetzales(salario)} ${cadaCuanto} ÷ ${dias} días` };
}

/** Las líneas cuyo valor no es un precio por unidad: cada una dice lo suyo. */
function sinPrecioPorUnidad(linea: LineaConCantidad): Explicacion {
  if (linea.naturaleza === 'salario_extraordinario') {
    return { detalle: conSuUnidad(linea.cantidad, 'hora'), nota: 'Incluye el recargo de la hora extra' };
  }
  if (linea.origen === 'condicion') return delSalario(linea) ?? { detalle: cantidadEscrita(linea.cantidad) };
  if (linea.origen === 'sistema' && linea.novedadId !== null) {
    const nota = `El ${sinCerosDeSobra(linea.valor!)} % de su salario por día`;
    return { detalle: conSuUnidad(linea.cantidad, 'día'), nota };
  }
  return { detalle: cantidadEscrita(linea.cantidad) };
}

const esDeLaSemana = (linea: LineaImprimible): boolean =>
  linea.origen === 'sistema' && linea.semanaDesde !== null && linea.base !== null;

/** La cuenta de la línea que nadie tocó, según de dónde sale su importe. */
function segunSuClase(linea: LineaConCantidad, horasSemanales: string | null): Explicacion {
  if (esDeLaSemana(linea)) return linea.valor === null ? delAsueto(linea) : delSeptimo(linea);
  if (linea.valor === null) return tal(linea);
  if (linea.naturaleza === 'bonificacion_incentivo' && linea.origen === 'sistema') {
    return deLaBonificacion(linea, horasSemanales);
  }
  return daElImporte(linea) ? tal(linea) : sinPrecioPorUnidad(linea);
}

/** Qué se escribe junto al importe de una línea que no se agrupa. */
export function explicarLinea(linea: LineaImprimible, horasSemanales: string | null): Explicacion {
  if (linea.cantidad === null) return { detalle: '' };
  const conCantidad = linea as LineaConCantidad;
  if (linea.motivoDeAjuste === null) return segunSuClase(conCantidad, horasSemanales);
  return daElImporte(conCantidad) ? tal(conCantidad) : { detalle: '', nota: 'Monto ajustado' };
}

/** Uno de los renglones que una fila agrupada junta. */
export interface RenglonAgrupado {
  cantidad: string;
  /** Vacío si la línea no lo guarda: se deduce de su importe. */
  precio: string;
  unidad: string;
  /** Centavos. */
  monto: number;
}

const precioDeducido = ({ cantidad, monto }: RenglonAgrupado): string => {
  const c = aEscalado(cantidad);
  if (c === null || c === 0n) return '';
  return (Number(dividirRedondeando(BigInt(monto) * 1_000_000n, c)) / 10_000).toFixed(4);
};

const sumaDeCantidades = (renglones: readonly RenglonAgrupado[]): string =>
  (renglones.reduce((suma, r) => suma + Math.round(Number(r.cantidad) * 10_000), 0) / 10_000).toFixed(4);

/** La cuenta de varios renglones de un concepto: se multiplica solo si todos son de la misma unidad y precio. */
export function explicarGrupo(renglones: readonly RenglonAgrupado[]): Explicacion {
  const unidades = new Set(renglones.map(({ unidad }) => unidad));
  const precios = new Set(renglones.map((r) => sinCerosDeSobra(r.precio || precioDeducido(r))));
  const [unidad] = unidades;
  const [precio] = precios;
  const total = sumaDeCantidades(renglones).replace(/00$/, '');
  const monto = renglones.reduce((suma, r) => suma + r.monto, 0);
  const unaSola = unidades.size === 1;
  if (unaSola && precios.size === 1 && centavosDeLaCuenta(total, precio!) === monto) {
    return { detalle: porPrecio(total, unidad!, precio!) };
  }
  return { detalle: unaSola ? conSuUnidad(total, unidad!) : '', nota: 'Vea el detalle de lo trabajado' };
}
