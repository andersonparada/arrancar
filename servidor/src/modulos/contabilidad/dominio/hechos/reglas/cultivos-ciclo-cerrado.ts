import '../../../../core/contratos/cultivos-cierres.contratos.js';
import type {
  DatosDeCicloCerrado,
  EntradaDelCierre,
  SalidaDelCierre,
} from '../../../../core/contratos/cultivos-cierres.contratos.js';
import { HechoIncompleto, VersionNoSoportada } from '../errores-de-hechos.js';
import {
  datosDelEvento,
  type ContextoDeReglas,
  type EventoParaRegla,
  type LineaPlanificada,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import { conSigno, debe, ORIGENES_DE_CULTIVOS, rolEnProceso } from './cultivos-comunes.js';
import { glosaDe } from './glosas.js';
import { cargo, planDePartida, tipoDe } from './inventarios-comunes.js';
import { cuentaDelDestino } from './inventarios-destinos.js';
import { planDeCambioDeCosto } from './inventarios-en-espera.js';

const VERSION = 2;
const DETERIORO = 'deterioro_de_produccion_agricola';
const GLOSA_DE_LO_VENDIDO = 'Deterioro del cierre de lo ya vendido';

/** Un cierre de la versión 2: el desglose viene completo. */
type CierreDesglosado = DatosDeCicloCerrado & { entradas: EntradaDelCierre[]; salidas: SalidaDelCierre[] };

interface Hecho {
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

const suma = <T>(elementos: readonly T[], monto: (elemento: T) => number): number =>
  elementos.reduce((total, elemento) => total + monto(elemento), 0);

const esDeVenta = (salida: SalidaDelCierre) => salida.clase === 'salida_por_venta';

function partidaDelCierre(datos: DatosDeCicloCerrado, lineas: LineaPlanificada[]): PartidaPlanificada {
  return {
    fechaDelHecho: datos.fecha,
    glosa: glosaDe('Cierre de un ciclo de Cultivos'),
    origen: { modulo: ORIGENES_DE_CULTIVOS.cierres, documentoId: datos.cierreId },
    lineas: lineas.filter(({ debe: alDebe, haber }) => alDebe || haber),
  };
}

/** El ciclo sale de «en proceso» (o «en formación») por toda la diferencia; negativa, al revés. */
const lineaDelCiclo = (datos: DatosDeCicloCerrado, centavos: number): LineaPlanificada =>
  conSigno(rolEnProceso(datos.claseDeCiclo), -centavos, { llave: datos.cultivoId, localidadId: datos.localidadId });

/**
 * Cada centavo aparece una sola vez: lo absorbido y lo que fue a resultados coinciden con el desglose y, con entradas, el
 * deterioro también (la versión 1 no lo repartió por entrada).
 * @throws HechoIncompleto
 */
function exigirDesgloseCompleto(datos: CierreDesglosado, evento: EventoParaRegla): void {
  const { entradas, salidas } = datos;
  const absorbido = suma(entradas, (e) => e.absorbidoCentavos);
  const aResultados = suma(salidas, (s) => s.montoCentavos) + suma(entradas, (e) => e.sinSalidaCentavos);
  const deterioro = suma(entradas, (e) => e.deterioroCentavos) + suma(salidas, (s) => s.deterioroCentavos);
  const cuadra =
    absorbido === datos.absorbidoCentavos &&
    aResultados === datos.aResultadosCentavos &&
    (entradas.length === 0 || evento.version < VERSION || deterioro === datos.deterioroCentavos) &&
    absorbido + aResultados + datos.deterioroCentavos === datos.diferenciaCentavos;
  if (!cuadra) throw new HechoIncompleto(evento.nombre, 'entradas');
}

/** Lo que sigue en bodega a su inventario y lo que ya no tiene salida al costo de ventas. */
function lineasDeLaEntrada(entrada: EntradaDelCierre, evento: EventoParaRegla): LineaPlanificada[] {
  const tipo = tipoDe(entrada.tipoDeInventario, evento);
  const deLaEntrada = tipoDe(entrada.tipoDeLaEntrada, evento);
  return [
    cargo({ rol: 'inventario', llave: tipo }, entrada.absorbidoCentavos),
    cargo({ rol: 'costo_de_ventas', llave: deLaEntrada }, entrada.sinSalidaCentavos),
  ];
}

/** Lo ya salido, a la cuenta de su destino; el deterioro de lo vendido es costo de esa venta. */
function lineasDeLaSalida(salida: SalidaDelCierre, datos: CierreDesglosado, hecho: Hecho): LineaPlanificada[] {
  const { evento, contexto } = hecho;
  const opciones = {
    evento,
    ajuste: datos.ajusteDeLoSalido ?? contexto.ajusteDeLoSalido,
    moduloQueAjusta: 'cultivos',
    ajusteDeLoProducido: datos.ajusteDeLoProducido ?? contexto.ajusteDeLoProducido,
  };
  const delAjuste = cargo(cuentaDelDestino(salida, opciones), salida.montoCentavos);
  if (!esDeVenta(salida)) return [delAjuste];
  const llave = tipoDe(salida.tipoDeInventario, evento);
  const deDeterioro = { rol: 'costo_de_ventas' as const, llave, descripcion: GLOSA_DE_LO_VENDIDO };
  return [delAjuste, cargo(deDeterioro, salida.deterioroCentavos)];
}

/** El resto del deterioro: el de la bodega y las demás salidas (todo, si no hubo entradas). */
function lineaDelDeterioro(datos: CierreDesglosado): LineaPlanificada {
  const vendido = suma(datos.salidas.filter(esDeVenta), (s) => s.deterioroCentavos);
  return debe(DETERIORO, datos.deterioroCentavos - vendido, { localidadId: datos.localidadId });
}

function planDelDesglose(datos: CierreDesglosado, hecho: Hecho): PlanDeHecho {
  const { evento } = hecho;
  exigirDesgloseCompleto(datos, evento);
  const lineas = [
    ...datos.entradas.flatMap((entrada) => lineasDeLaEntrada(entrada, evento)),
    ...datos.salidas.flatMap((salida) => lineasDeLaSalida(salida, datos, hecho)),
    lineaDelDeterioro(datos),
    lineaDelCiclo(datos, datos.diferenciaCentavos),
  ];
  return planDeCambioDeCosto([partidaDelCierre(datos, lineas)], {
    obrasEnUso: datos.obrasEnUso ?? [],
    clases: datos.salidas.map((salida) => salida.clase),
    fecha: datos.fecha,
    importes: {
      inventario: suma(datos.entradas, (e) => e.absorbidoCentavos),
      salidas: datos.salidas.map((s) => ({ activoFijoId: s.activoFijoId, monto: s.montoCentavos })),
      sinSalida: suma(datos.entradas, (e) => e.sinSalidaCentavos),
    },
  });
}

/**
 * El cierre anterior al desglose por salida: sin documentos solo lleva el deterioro; con ellos, espera. Con el mes ya
 * cerrado no llega aquí: el reproceso lo completa antes con lo que dice Inventarios.
 */
function planDeLaVersionAnterior(datos: DatosDeCicloCerrado): PlanDeHecho {
  const { diferenciaCentavos, ajustadoCentavos, absorbidoCentavos, aResultadosCentavos, deterioroCentavos } = datos;
  const montos = [diferenciaCentavos, ajustadoCentavos, absorbidoCentavos, aResultadosCentavos, deterioroCentavos];
  const sinDocumentos = datos.documentosDeInventarioIds.length === 0;
  if (sinDocumentos && montos.every((monto) => monto === 0)) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
  const lineas = [
    debe(DETERIORO, deterioroCentavos, { localidadId: datos.localidadId }),
    lineaDelCiclo(datos, deterioroCentavos),
  ];
  const partida = partidaDelCierre(datos, lineas);
  if (sinDocumentos) return planDePartida(partida);
  return {
    tipo: 'en_espera',
    codigo: 'cierre_pendiente_de_inventarios',
    detalle:
      'Este cierre se hizo antes de que Inventarios dijera a qué salidas fue su ajuste. Reabra el ciclo y vuelva a cerrarlo.',
    partidas: [{ ...partida, accesoria: true }],
  };
}

/**
 * El cierre de un ciclo manda su diferencia a las entradas, a lo ya salido de cada una y al deterioro, contra «en proceso»
 * (CU-CT-c §9.2). Si algo se vendió o toca una obra en uso, la partida completa espera.
 */
export class ReglaDeCicloCerrado implements ReglaDeHecho {
  readonly nombres = ['cultivos.ciclo_cerrado'] as const;

  planear(evento: EventoParaRegla, contexto: ContextoDeReglas): PlanDeHecho {
    const datos = datosDelEvento<DatosDeCicloCerrado>(evento);
    if (evento.version > VERSION) throw new VersionNoSoportada(evento.nombre, evento.version);
    const { entradas, salidas } = datos;
    if (evento.version < VERSION && !(entradas && salidas)) return planDeLaVersionAnterior(datos);
    if (!entradas || !salidas) throw new HechoIncompleto(evento.nombre, 'entradas');
    return planDelDesglose({ ...datos, entradas, salidas }, { evento, contexto });
  }
}
