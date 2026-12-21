import { devengadoEnDineroDe } from '../bases.js';
import { type MargenDelRecibo } from '../base-de-embargo.js';
import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { calcularEmbargos, type ResultadoDeEmbargos } from '../embargos.js';
import { embargosFijadosDe, sinLosYaFijados, type EmbargoFijado } from '../embargos-fijados.js';
import { capacidadDeVoluntarios } from '../neto.js';
import type { LineaCalculada } from '../salida.js';
import { esEmbargo } from '../../datos-de-descuento.js';
import { FuentesDelFiniquito } from './fuentes-del-finiquito.js';
import { pisoDelFiniquito } from './minimo-del-finiquito.js';
import { avisosDeLosDescuentosDelFiniquito, type ResumenDeAvisos } from './avisos-de-descuentos.js';
import {
  aplicarPedidas,
  ordenar,
  pedidaDeNovedad,
  pedidasDeProgramados,
  type RestanteDelFiniquito,
} from './deudas-del-finiquito.js';
import { tomarDe, type Fuente } from './disponible-del-finiquito.js';
import type { DatosDeDescuentosDelFiniquito, ResultadoDeDescuentosDelFiniquito } from './tipos-de-descuentos.js';

const esNovedadDeDescuento = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && linea.origen === 'novedad';

/** Las líneas programadas que alguien ajustó a mano: se respetan y cuentan en los topes. */
const esAjustada = (linea: LineaCalculada): boolean =>
  linea.origen === 'ajuste_manual' && linea.descuentoProgramadoId !== null;

/** Lo de ley (IGSS e ISR) y todo lo que no es un descuento programado calculado, que se vuelve a medir cada vez. */
const esDeLey = (linea: LineaCalculada): boolean =>
  linea.tipo === 'descuento' && !esNovedadDeDescuento(linea) && linea.descuentoProgramadoId === null;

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

/** El contexto con que se miden las órdenes en el finiquito: sin tramos ni días y con el piso de las vacaciones. */
function contextoDelFiniquito(
  datos: DatosDeDescuentosDelFiniquito,
  lineas: readonly LineaCalculada[],
): ContextoDeEmbargos {
  return {
    entrada: {
      periodo: { desde: datos.fechaDeFin, hasta: datos.fechaDelCalculo ?? datos.fechaDeFin },
      complementaria: false,
      minimoDiario: datos.minimoDiario,
      descuentos: datos.descuentos,
      parametros: datos.parametros,
      configuracion: { embargos: datos.reglas },
    },
    conceptoPorId: datos.conceptoPorId,
    pisoFijo: pisoDelFiniquito(lineas, datos.minimoDiario),
    enLaLiquidacion: true,
  };
}

/** El porcentaje de los voluntarios: el que pide la empresa, sin pasar del embargo común (CT art. 96). */
function porcentajeDeVoluntarios({ politica, parametros }: DatosDeDescuentosDelFiniquito) {
  const tope = parametros.embargoComunMaxPct;
  const pedido = politica.limiteDeVoluntariosPct;
  if (pedido === null) return { porcentaje: tope, sobreElTope: false };
  return Number(pedido) > Number(tope)
    ? { porcentaje: tope, sobreElTope: true }
    : { porcentaje: pedido, sobreElTope: false };
}

/**
 * Lo que queda para los pasos 4 a 6 tras el IGSS, el ISR y los embargos, y la capacidad de los voluntarios. Esta se mide
 * con lo salarial que queda antes de los embargos, porque son los únicos que le toman: el piso y el límite del art. 96
 * nunca se miden contra la indemnización ni contra lo anual (CT arts. 96, 99 y 100).
 */
function restanteTras(datos: DatosDeDescuentosDelFiniquito, partes: Medidos): RestanteDelFiniquito {
  const { propias, margen, fuentes } = partes;
  const disponible = fuentes.restante();
  const salarialAntes = disponible.salarial + fuentes.salarialTomado();
  const otrasAjustadas = propias.filter((linea) => esAjustada(linea) && !esEmbargoDe(linea, datos));
  tomarDe(
    disponible,
    otrasAjustadas.reduce((suma, linea) => suma + linea.monto, 0),
    ['salarial', 'anual'],
  );
  const contexto = contextoDelFiniquito(datos, partes.propias);
  const { porcentaje } = porcentajeDeVoluntarios(datos);
  const delLimite = {
    ...contexto,
    entrada: { ...contexto.entrada, parametros: { ...datos.parametros, embargoComunMaxPct: porcentaje } },
  };
  const fuentesDelAnticipo: Fuente[] = datos.politica.anticipoContraAguinaldoYBono14
    ? ['salarial', 'anual']
    : ['salarial'];
  const delSalario = { ...margen, disponible: salarialAntes };
  const capacidad = capacidadDeVoluntarios(delLimite, delSalario, fuentes.salarialTomado());
  return { disponible, capacidad, fuentesDelAnticipo };
}

const esEmbargoDe = (linea: LineaCalculada, datos: DatosDeDescuentosDelFiniquito): boolean =>
  datos.descuentos.some(({ id, clase }) => id === linea.descuentoProgramadoId && esEmbargo(clase));

/** Una línea de embargo fijada a mano con lo que tomó de cada fuente. */
function conReparto(linea: LineaCalculada, { fuentes }: Medidos): LineaCalculada {
  const reparto = linea.descuentoProgramadoId === null ? null : fuentes.repartoDe(linea.descuentoProgramadoId);
  return reparto === null ? linea : { ...linea, repartoPorFuente: reparto };
}

/** Lo que se decide antes de aplicar nada: las líneas que no se vuelven a medir, el margen y los embargos. */
interface Medidos {
  propias: LineaCalculada[];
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
  const retenido = Math.min(
    devengadoEnDineroDe(propias),
    propias.filter(esDeLey).reduce((suma, l) => suma + l.monto, 0),
  );
  const margen = {
    lineas: propias,
    disponible: devengadoEnDineroDe(propias) - retenido,
    retenido,
    noSuperaElMinimo: datos.noSuperaElMinimo,
  };
  const ajustadas = propias.filter(esAjustada);
  const inicial = FuentesDelFiniquito.de(propias, retenido);
  const completo = { ...contextoDelFiniquito(datos, propias), fuentes: inicial };
  const contexto = sinLosYaFijados(completo, ajustadas);
  const fijados = embargosFijadosDe(completo, ajustadas);
  const embargos = calcularEmbargos(contexto, { margen, fijados });
  return { propias, contexto, fijados, margen, embargos, fuentes: embargos.fuentes ?? inicial };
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
  const { propias, contexto, embargos } = medidos;
  const novedades = propias.filter(esNovedadDeDescuento).map(pedidaDeNovedad);
  const programadas = pedidasDeProgramados(contexto, datos.politica);
  const pedidas = ordenar([...novedades, ...programadas], datos.conceptoPorId);
  const { aplicadas, causas } = aplicarPedidas(pedidas, restanteTras(datos, medidos));
  const deudas = programadas.map(({ linea }) => aplicadas.get(linea) ?? linea);
  return {
    lineas: [
      ...propias.map((linea) => aplicadas.get(linea) ?? conReparto(linea, medidos)),
      ...embargos.lineas,
      ...deudas,
    ],
    avisos: avisosDelFiniquito(datos, { medidos, deudas, causas }),
  };
}

/** Los avisos de lo que se retuvo y de lo que quedó pendiente. */
function avisosDelFiniquito(
  datos: DatosDeDescuentosDelFiniquito,
  resultado: { medidos: Medidos; deudas: LineaCalculada[]; causas: ResumenDeAvisos['causas'] },
) {
  const { contexto, embargos, fijados } = resultado.medidos;
  return avisosDeLosDescuentosDelFiniquito({
    contexto,
    embargos,
    fijados,
    deudas: resultado.deudas,
    causas: resultado.causas,
    limiteSobreElTope: porcentajeDeVoluntarios(datos).sobreElTope,
    salarioComparable: datos.salarioComparable ?? true,
    saldoDeAnticipos: datos.politica.saldoDeAnticipos,
  });
}
