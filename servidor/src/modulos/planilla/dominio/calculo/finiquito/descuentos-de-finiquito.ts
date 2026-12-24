import { disponibleDe } from '../bases.js';
import { type MargenDelRecibo } from '../base-de-embargo.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { conLaDisputaMedida } from '../disputa-de-embargos.js';
import { calcularEmbargos, type ResultadoDeEmbargos } from '../embargos.js';
import { embargosFijadosDe, sinLosYaFijados, type EmbargoFijado } from '../embargos-fijados.js';
import type { LineaCalculada } from '../salida.js';
import { FuentesDelFiniquito } from './fuentes-del-finiquito.js';
import { pisoDelFiniquito } from './piso-del-finiquito.js';
import { avisosDeLosDescuentosDelFiniquito, type ResumenDeAvisos } from './avisos-de-descuentos.js';
import {
  aplicarPedidas,
  ordenar,
  pedidaAjustada,
  pedidaAjustadaDeAnticipo,
  pedidaDeNovedad,
  pedidasDeProgramados,
} from './deudas-del-finiquito.js';
import {
  contextoDelFiniquito,
  esDeLey,
  porcentajeDeVoluntarios,
  esAnticipoAjustado,
  esLimitadaAjustada,
  esAjustada,
  esNovedadDeDescuento,
} from './lineas-del-finiquito.js';
import { restanteTras } from './restante-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito, ResultadoDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

/** Sin descuentos programados: solo se limitan las novedades de descuento que la empresa agregó. */
const SIN_PROGRAMADOS: DatosDeDescuentosDelFiniquito = {
  descuentos: [],
  fechaDeFin: '1970-01-01',
  conceptoPorId: new Map(),
  parametros: {
    embargoAlimentosMaxPct: '0',
    embargoComunMaxPct: '0',
    embargoAdicionalConAlimentosPct: '0',
    embargoTotalMaxConAlimentosPct: '0',
  },
  reglas: { base: 'literal', combinacion: 'adicional', fueraDeLoPermitido: false },
  minimoDiario: null,
  noSuperaElMinimo: false,
  politica: { saldoDeAnticipos: 'descontar', anticipoContraAguinaldoYBono14: false, limiteDeVoluntariosPct: null },
};

/** Una línea de embargo fijada a mano con lo que tomó de cada fuente. */
function conReparto(linea: LineaCalculada, { fuentes }: Medidos): LineaCalculada {
  const reparto = linea.descuentoProgramadoId === null ? null : fuentes.repartoDe(linea.descuentoProgramadoId);
  return reparto === null ? linea : { ...linea, repartoPorFuente: reparto };
}

/** Lo que se decide antes de aplicar nada: las líneas que no se vuelven a medir, el margen y los embargos. */
interface Medidos {
  propias: LineaCalculada[];
  /** El contexto con todas las órdenes, también las ajustadas a mano: con él se mide lo que está en disputa. */
  completo: ContextoDeEmbargos;
  contexto: ContextoDeEmbargos;
  fijados: EmbargoFijado[];
  margen: MargenDelRecibo;
  embargos: ResultadoDeEmbargos;
  /** Lo que queda por fuente tras los embargos y lo que tomó cada uno. */
  fuentes: FuentesDelFiniquito;
}

/** Mide los embargos con la medida de su orden: el margen es lo devengado menos lo de ley, y lo ajustado a mano cuenta en los topes. */
function medirLosEmbargos(lineas: readonly LineaCalculada[], datos: DatosDeDescuentosDelFiniquito): Medidos {
  const propias = lineas.filter((linea) => linea.origen !== 'descuento_programado');
  const cobrable = disponibleDe(propias);
  const retenido = Math.min(
    cobrable,
    propias.filter(esDeLey).reduce((suma, l) => suma + l.monto, 0),
  );
  const margen = {
    lineas: propias,
    disponible: cobrable - retenido,
    retenido,
    noSuperaElMinimo: datos.noSuperaElMinimo,
  };
  const ajustadas = propias.filter(esAjustada);
  const inicial = FuentesDelFiniquito.de(propias, retenido);
  const completo = { ...contextoDelFiniquito(datos, propias), fuentes: inicial };
  const contexto = sinLosYaFijados(completo, ajustadas);
  const fijados = embargosFijadosDe(completo, ajustadas);
  const embargos = calcularEmbargos(contexto, { margen, fijados });
  return { propias, completo, contexto, fijados, margen, embargos, fuentes: embargos.fuentes ?? inicial };
}

/** De dónde salen las fechas con que hacen fila las pedidas. */
const datosDelOrden = ({ descuentos, fechaDeNovedad = new Map() }: DatosDeDescuentosDelFiniquito) => ({
  descuentos,
  fechaDeNovedad,
});

/** Las líneas de descuentos programados que alguien fijó a mano: los anticipos y, después, los de capacidad limitada. */
function pedidasAjustadas(propias: readonly LineaCalculada[], datos: DatosDeDescuentosDelFiniquito) {
  const deLaLinea = (linea: LineaCalculada) => datos.descuentos.find(({ id }) => id === linea.descuentoProgramadoId);
  return [
    ...propias
      .filter((linea) => esAnticipoAjustado(linea, datos))
      .map((linea) => pedidaAjustadaDeAnticipo(linea, deLaLinea(linea))),
    ...propias
      .filter((linea) => esLimitadaAjustada(linea, datos))
      .map((linea) => pedidaAjustada(linea, deLaLinea(linea))),
  ];
}

/** Lo que se pide después de los embargos, en su orden: lo ajustado a mano, las novedades y lo programado. */
function pedidasDe({ propias, contexto }: Medidos, datos: DatosDeDescuentosDelFiniquito) {
  const novedades = propias.filter(esNovedadDeDescuento).map(pedidaDeNovedad);
  const ajustadas = pedidasAjustadas(propias, datos);
  const programadas = pedidasDeProgramados(contexto, datos.politica);
  const pedidas = ordenar([...ajustadas, ...novedades, ...programadas], datosDelOrden(datos));
  return { ajustadas, programadas, pedidas };
}

/**
 * Aplica los descuentos al finiquito (§23.5, PL-8f): primero el IGSS y el ISR; luego los embargos, cada uno con la medida
 * de su orden en la liquidación y con los topes de la ley; después los anticipos y deudas con el patrono con su saldo
 * completo y, al final, los préstamos de terceros y voluntarios hasta el límite del art. 96. El aguinaldo y el Bono 14
 * responden por un anticipo solo con la autorización escrita guardada, y la indemnización nunca; el neto no queda
 * negativo. Lo que no cabe queda pendiente en la línea, sin forzarse.
 */
export function aplicarDescuentosDelFiniquito(
  lineas: readonly LineaCalculada[],
  datos: DatosDeDescuentosDelFiniquito = SIN_PROGRAMADOS,
): ResultadoDeDescuentosDelFiniquito {
  const medidos = medirLosEmbargos(lineas, datos);
  const { propias, embargos } = medidos;
  const { ajustadas, programadas, pedidas } = pedidasDe(medidos, datos);
  const { aplicadas, causas } = aplicarPedidas(pedidas, restanteTras(datos, medidos));
  const deLaPedida = ({ linea }: { linea: LineaCalculada }) => aplicadas.get(linea) ?? linea;
  const deudas = programadas.map(deLaPedida);
  const reducidas = ajustadas.map(deLaPedida);
  const resumen = { medidos, deudas: [...reducidas, ...deudas], causas, reducidas };
  const lineasAplicadas = [
    ...propias.map((l) => aplicadas.get(l) ?? conReparto(l, medidos)),
    ...embargos.lineas,
    ...deudas,
  ];
  return {
    lineas: conLaDisputaMedida(medidos.completo, { margen: medidos.margen, lineas: lineasAplicadas }),
    avisos: avisosDelFiniquito(datos, resumen),
  };
}

/** Los avisos de lo que se retuvo y de lo que quedó pendiente. */
function avisosDelFiniquito(
  datos: DatosDeDescuentosDelFiniquito,
  resultado: {
    medidos: Medidos;
    deudas: LineaCalculada[];
    causas: ResumenDeAvisos['causas'];
    reducidas: LineaCalculada[];
  },
) {
  const { contexto, embargos, fijados, propias } = resultado.medidos;
  return avisosDeLosDescuentosDelFiniquito({
    contexto,
    descuentos: datos.descuentos,
    embargos,
    fijados,
    lineas: propias,
    deudas: resultado.deudas,
    reducidas: resultado.reducidas,
    causas: resultado.causas,
    limiteSobreElTope: porcentajeDeVoluntarios(datos).sobreElTope,
    salarioComparable: datos.salarioComparable ?? true,
    saldoDeAnticipos: datos.politica.saldoDeAnticipos,
    piso: pisoDelFiniquito(propias, datos),
  });
}
