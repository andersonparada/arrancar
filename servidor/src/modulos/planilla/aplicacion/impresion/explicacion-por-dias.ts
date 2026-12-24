import { aEscalado, dividirRedondeando } from '../../dominio/formula/escala.js';
import {
  centavosDeLaCuenta,
  conSuUnidad,
  daElImporte,
  montoDe,
  porPrecio,
  quetzales,
  type Explicacion,
  type LineaConCantidad,
} from './escritura-de-la-cuenta.js';

/** Las líneas del recibo que se pagan por días: la bonificación, el sueldo y el permiso con goce. */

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

/**
 * Fue menos que lo de sus días: «por la jornada» solo si esa cuenta da el importe. Lo demás (el tope del mes o un cambio
 * de jornada en el período) se dice sin afirmar cuál fue.
 */
function porQueFueMenos(linea: LineaConCantidad, horasSemanales: string | null): string {
  const porLaJornada = horasSemanales !== null && divisorQueDa(linea, factorDeLaJornada(horasSemanales)) !== undefined;
  if (porLaJornada) return 'Proporcional a su jornada';
  const tope = quetzales(Number(aEscalado(linea.valor!)!) / 100);
  return `Según sus días y su jornada, sin pasar de ${tope} al mes`;
}

/** La bonificación: días por lo que toca cada día; si no da, por qué fue menos. */
export function deLaBonificacion(linea: LineaConCantidad, horasSemanales: string | null): Explicacion {
  const solo = conSuUnidad(linea.cantidad, 'día');
  const dias = divisorQueDa(linea, 1);
  if (dias === undefined) return { detalle: solo, nota: porQueFueMenos(linea, horasSemanales) };
  const mensual = aEscalado(linea.valor!)!;
  const diario = (Number(dividirRedondeando(mensual, BigInt(dias))) / 10_000).toFixed(4);
  const da = centavosDeLaCuenta(linea.cantidad, diario) === montoDe(linea);
  const detalle = da ? porPrecio(linea.cantidad, 'día', diario) : solo;
  return { detalle, nota: `${quetzales(Number(mensual) / 100)} al mes ÷ ${dias} días` };
}

/** El mes completo se paga tal cual: dividirlo entre sus días diría una cuenta falsa junto al importe. */
function delMesCompleto(linea: LineaConCantidad): Explicacion {
  const que = linea.naturaleza === 'salario_ordinario' ? 'Sueldo' : 'Monto';
  return { detalle: conSuUnidad(linea.cantidad, 'día'), nota: `${que} del mes completo` };
}

/** El sueldo y los montos por mes: el salario pactado entre los días de su unidad, por los días pagados. */
export function delSalario(linea: LineaConCantidad): Explicacion | null {
  const salario = Math.round(Number(linea.valor) * 100);
  const hallado = DIVISORES_DEL_SALARIO.find(([dias]) => daConLaCantidadGuardada(linea, salario / dias));
  if (hallado === undefined) return null;
  const [dias, cadaCuanto] = hallado;
  if (cadaCuanto === 'al mes' && montoDe(linea) === salario) return delMesCompleto(linea);
  return { detalle: conSuUnidad(linea.cantidad, 'día'), nota: `${quetzales(salario)} ${cadaCuanto} ÷ ${dias} días` };
}

/** El día de un permiso con goce se paga con el concepto del jornal: el recibo dice que fue un permiso. */
export function delPermisoConGoce(linea: LineaConCantidad): Explicacion {
  const detalle = daElImporte(linea)
    ? porPrecio(linea.cantidad, 'día', linea.valor!)
    : conSuUnidad(linea.cantidad, 'día');
  return { detalle, nota: 'Permiso con goce de salario' };
}
