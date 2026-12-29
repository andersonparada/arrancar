import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import {
  cantidadEscrita,
  centavosDeLaCuenta,
  conSuUnidad,
  montoDe,
  porPrecio,
  quetzales,
  sinCerosDeSobra,
  type Explicacion,
  type LineaConCantidad,
} from './escritura-de-la-cuenta.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';

/** El séptimo y el asueto del recibo: las dos líneas que salen de una semana de trabajo. */

const fechaDeLaSemana = (linea: LineaConCantidad): string => ddmmaaaaConBarras(linea.semanaDesde!);

const completa = (que: string, linea: LineaConCantidad): string =>
  `Completa el ${que} de la semana del ${fechaDeLaSemana(linea)}; una parte ya se pagó en otra planilla`;

/**
 * El promedio por día acreditado, si el importe es ese. Los días se guardan con dos decimales y el motor divide entre la
 * fracción exacta: el importe puede alejarse hasta media centésima de día, más el medio centavo del redondeo.
 */
function esElPromedio(linea: LineaConCantidad, base: number): boolean {
  const dias = Number(linea.cantidad);
  const monto = montoDe(linea);
  return monto >= base / (dias + 0.005) - 0.5 && monto <= base / (dias - 0.005) + 0.5;
}

/** La cuenta del séptimo: entre el divisor de la empresa o, si trabajó de más, entre sus días; `null` si es otra cosa. */
function cuentaDelSeptimo(linea: LineaConCantidad, base: number): string | null {
  const monto = montoDe(linea);
  const ganado = `${quetzales(base)} ganados`;
  const divisor = Number(linea.valor);
  if (Math.round(base / divisor) === monto) return `${ganado} ÷ ${divisor} días`;
  if (!esElPromedio(linea, base)) return null;
  const seLeeExacta = Math.round(base / Number(linea.cantidad)) === monto;
  return seLeeExacta
    ? `${ganado} ÷ ${cantidadEscrita(linea.cantidad)} días`
    : `promedio por día trabajado de ${ganado}`;
}

/** Solo el séptimo entero es «1 día ×»: el proporcional (menos días que el divisor) no lo es. */
export function delSeptimo(linea: LineaConCantidad): Explicacion {
  const cuenta = cuentaDelSeptimo(linea, aCentavos(linea.base!));
  if (cuenta === null) return { detalle: '', nota: completa('séptimo', linea) };
  const entero = Number(linea.cantidad) >= Number(linea.valor);
  const detalle = entero ? porPrecio('1', 'día', sinCerosDeSobra((montoDe(linea) / 100).toFixed(2))) : '';
  return { detalle, nota: `Semana del ${fechaDeLaSemana(linea)}: ${cuenta}` };
}

/**
 * El asueto: su parte del día por lo que vale el día, con la fecha que paga. El día se guarda redondeado al centavo, así
 * que la mitad puede quedar un centavo lejos de lo pagado sin que haya ninguna diferencia.
 */
export function delAsueto(linea: LineaConCantidad): Explicacion {
  const fecha = linea.fechaDelAsueto ? ddmmaaaaConBarras(linea.fechaDelAsueto) : null;
  const centavosDelDia = aCentavos(linea.base!);
  const diario = (centavosDelDia / 100).toFixed(2);
  const cuenta = centavosDeLaCuenta(linea.cantidad, diario)!;
  if (cuenta === montoDe(linea)) {
    return { detalle: porPrecio(linea.cantidad, 'día', diario), ...(fecha && { nota: `Asueto del ${fecha}` }) };
  }
  const esMedioDia = Number(linea.cantidad) < 1 && Math.abs(cuenta - montoDe(linea)) === 1;
  if (!esMedioDia) return { detalle: '', nota: completaElAsueto(linea, fecha) };
  const medio = `Medio día de ${quetzales(centavosDelDia)}`;
  return { detalle: conSuUnidad(linea.cantidad, 'día'), nota: fecha ? `Asueto del ${fecha}: ${medio}` : medio };
}

const completaElAsueto = (linea: LineaConCantidad, fecha: string | null): string =>
  fecha ? `Completa el asueto del ${fecha}; una parte ya se pagó en otra planilla` : completa('asueto', linea);
