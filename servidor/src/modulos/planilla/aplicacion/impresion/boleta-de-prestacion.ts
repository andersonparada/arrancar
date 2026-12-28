import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import { finDelPeriodoDeLaPrestacion } from '../../dominio/calculo/finiquito/fechas.js';
import type { ComputoDeFiniquitoDto } from '../dto/computo-de-finiquito.dto.js';
import type { ReciboImprimible } from '../dto/impresion.dto.js';
import { cuentaDeLaPrestacion, type RenglonDeLaCuenta } from '../prestacion-anual/cuenta-de-la-prestacion.js';
import type { FilaDeBoleta } from './fila-de-boleta.js';
import { lineaDelComputo } from './linea-del-computo.js';
import { ddmmaaaaConBarras } from './marcas-del-impreso.js';

/** Lo que distingue el recibo de Bono 14 o aguinaldo del de una planilla de días. */
export interface PrestacionEnLaBoleta {
  titulo: string;
  /** El período que se paga, no el día del pago. */
  periodo: { desde: string; hasta: string };
  /** De dónde sale la cifra, renglón por renglón. */
  cuenta: FilaDeBoleta[];
  /** Lo que se firma: solo que se recibió, sin renuncias. */
  leyenda: string;
}

const NOMBRES = { bono_14: 'Bono 14', aguinaldo: 'aguinaldo' } as const;

function filaDe({ rotulo, texto, rango, monto }: RenglonDeLaCuenta): FilaDeBoleta {
  const fechas = rango ? `${ddmmaaaaConBarras(rango.desde)} al ${ddmmaaaaConBarras(rango.hasta)}` : '';
  return {
    descripcion: rotulo,
    detalle: texto ?? fechas,
    monto: monto === null ? '' : montoParaElPdf(aCentavos(monto)),
  };
}

function cuentaDe(computo: ComputoDeFiniquitoDto, recibo: ReciboImprimible): FilaDeBoleta[] {
  const datos = {
    metodo: computo.metodo,
    desde: computo.computoDesde,
    hasta: computo.computoHasta,
    dias: Number(computo.diasComputados),
    suspendidos: computo.diasSuspendidos ?? 0,
    sinDeclarar: recibo.avisos.some(({ codigo }) => codigo === 'dias_suspendidos_sin_declarar'),
    cerradoAlCorte: computo.cerradoAlCorte,
    ganado: aCentavos(computo.baseDeLaVentana),
    salarioUsado: aCentavos(computo.salarioUsado),
    calculado: aCentavos(computo.calculado),
    yaPagado: aCentavos(computo.yaPagado),
    aPagar: aCentavos(computo.monto),
  };
  return cuentaDeLaPrestacion(datos, { verMontos: true }).map(filaDe);
}

/** La empresa pudo bajar lo calculado con su motivo: se dice, para que la cuenta cuadre con lo que se paga. */
function filaDelAjuste(computo: ComputoDeFiniquitoDto, recibo: ReciboImprimible): FilaDeBoleta[] {
  const linea = lineaDelComputo(computo, recibo.lineas);
  if (!linea || aCentavos(linea.monto ?? '0') === aCentavos(computo.monto)) return [];
  const monto = montoParaElPdf(aCentavos(linea.monto ?? '0'));
  return [{ descripcion: 'Ajustado a mano por la empresa', detalle: '', monto }];
}

/** `undefined` si el recibo no es de una prestación anual (no tiene su cómputo). */
export function prestacionEnLaBoleta(
  recibo: ReciboImprimible,
  computos: readonly ComputoDeFiniquitoDto[],
): PrestacionEnLaBoleta | undefined {
  const computo = computos.find(({ reciboId }) => reciboId === recibo.id);
  if (!computo || computo.prestacion === 'vacaciones') return undefined;
  const inicio = computo.periodoDePrestacion!;
  const periodo = { desde: inicio, hasta: finDelPeriodoDeLaPrestacion(inicio) };
  const nombre = NOMBRES[computo.prestacion];
  return {
    titulo: `RECIBO DE ${nombre.toUpperCase()}`,
    periodo,
    cuenta: [...cuentaDe(computo, recibo), ...filaDelAjuste(computo, recibo)],
    leyenda: `Recibí el ${nombre} del ${ddmmaaaaConBarras(periodo.desde)} al ${ddmmaaaaConBarras(periodo.hasta)}.`,
  };
}
