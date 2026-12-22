import { aCentavos } from '../../../core/compartido/dominio/centavos.js';
import { montoParaElPdf } from '../../../core/impresion/pdf/monto-del-pdf.js';
import type { LineaImprimible, ReciboImprimible } from '../dto/impresion.dto.js';

/** Una fila de la boleta: qué es, de dónde sale la cifra y cuánto es. */
export interface FilaDeBoleta {
  descripcion: string;
  detalle: string;
  monto: string;
}

/** Lo que dice un recibo al trabajador, ya con el texto y los montos como se imprimen. */
export interface Boleta {
  numero: string;
  trabajador: { nombre: string; codigo: string; puesto: string };
  diasPagados: string;
  ingresos: FilaDeBoleta[];
  descuentos: FilaDeBoleta[];
  /** Solo si la empresa decide mostrar lo que ella paga además del sueldo. */
  aportes: FilaDeBoleta[];
  devengado: string;
  totalDeDescuentos: string;
  neto: string;
  notas: string[];
}

export interface OpcionesDeBoleta {
  mostrarAportesPatronales: boolean;
  /** Bajo un embargo que tomó de más de una fuente del finiquito, una fila «de ellos» con lo de cada fuente (versión 2). */
  conReparto?: boolean;
}

const SIN_CUOTA_POR_NO_AFILIADO = 'Trabajador no afiliado al IGSS: no se descontó la cuota laboral.';
const SIN_CUOTA_POR_EMPRESA = 'La empresa no cotizó al IGSS en este período: no se descontó la cuota laboral.';

/** `110.0000` se lee `110.00`; los demás decimales se conservan. */
const sinCerosDeSobra = (cifra: string): string => cifra.replace(/(\.\d\d)00$/, '$1');

function detalleDe(linea: LineaImprimible): string {
  if (linea.cantidad === null) return '';
  const cantidad = sinCerosDeSobra(linea.cantidad);
  return linea.valor === null ? cantidad : `${cantidad} × ${sinCerosDeSobra(linea.valor)}`;
}

function filaDe(linea: LineaImprimible): FilaDeBoleta {
  return {
    descripcion: linea.nombreDelConcepto,
    detalle: detalleDe(linea),
    monto: montoParaElPdf(aCentavos(linea.monto ?? '0')),
  };
}

/** Las líneas de un tipo que se imprimen y valen algo; las provisiones nunca se muestran al trabajador. */
function filasDe(recibo: ReciboImprimible, tipo: LineaImprimible['tipo'], conReparto = false): FilaDeBoleta[] {
  return recibo.lineas
    .filter((linea) => linea.tipo === tipo && linea.imprimir && aCentavos(linea.monto ?? '0') !== 0)
    .flatMap((linea) => [filaDe(linea), ...(conReparto ? filaDelReparto(linea) : [])]);
}

const FUENTES_DEL_REPARTO = [
  ['salarial', 'del salario'],
  ['indemnizacion', 'de la indemnización'],
  ['aguinaldo', 'del aguinaldo'],
  ['bono14', 'del Bono 14'],
] as const;

/** «de ellos: de la indemnización Q x; del salario Q y», solo si el embargo tomó de más de una fuente. */
function filaDelReparto({ repartoPorFuente }: LineaImprimible): FilaDeBoleta[] {
  if (repartoPorFuente === null || repartoPorFuente === undefined) return [];
  const tomadas = FUENTES_DEL_REPARTO.filter(([fuente]) => aCentavos(repartoPorFuente[fuente]) > 0);
  if (tomadas.length < 2) return [];
  const partes = tomadas.map(
    ([fuente, nombre]) => `${nombre} Q ${montoParaElPdf(aCentavos(repartoPorFuente[fuente]))}`,
  );
  return [{ descripcion: `de ellos: ${partes.join('; ')}`, detalle: '', monto: '' }];
}

function notasDelIgss(recibo: ReciboImprimible): string[] {
  if (!recibo.afiliadoIgss) return [SIN_CUOTA_POR_NO_AFILIADO];
  return recibo.cotizaIgss ? [] : [SIN_CUOTA_POR_EMPRESA];
}

const montoDe = (cifra: string | null): string => montoParaElPdf(aCentavos(cifra ?? '0'));

/** Arma lo que se imprime de un recibo; es función pura. */
export function armarBoleta(recibo: ReciboImprimible, opciones: OpcionesDeBoleta): Boleta {
  return {
    numero: `${recibo.numero}-${recibo.anio}`,
    trabajador: {
      nombre: recibo.nombreDelTrabajador,
      codigo: recibo.codigoDelTrabajador,
      puesto: recibo.nombreDelPuesto,
    },
    diasPagados: sinCerosDeSobra(recibo.diasPagados),
    ingresos: filasDe(recibo, 'ingreso'),
    descuentos: filasDe(recibo, 'descuento', opciones.conReparto),
    aportes: opciones.mostrarAportesPatronales ? filasDe(recibo, 'aporte_patronal') : [],
    devengado: montoDe(recibo.devengado),
    totalDeDescuentos: montoDe(recibo.descuentos),
    neto: montoDe(recibo.neto),
    notas: notasDelIgss(recibo),
  };
}
