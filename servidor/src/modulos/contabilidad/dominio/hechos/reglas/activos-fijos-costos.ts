import '../../../../core/contratos/activos-fijos.contratos.js';
import '../../../../core/contratos/activos-fijos-mejoras.contratos.js';
import type { EventosDominio } from '../../../../core/eventos/bus-eventos.js';
import type { CostoDeEvento } from '../../../../core/contratos/activos-fijos-puente.contratos.js';
import {
  datosDelEvento,
  type EventoParaRegla,
  type OrigenDePartida,
  type PartidaPlanificada,
  type PlanDeHecho,
  type ReglaDeHecho,
} from '../plan-de-hecho.js';
import {
  origenDeLaClasificacion,
  partidaDeSalida,
  partidaDeVuelta,
  vueltaDeNotaSinMarca,
} from './activos-fijos-clasificacion.js';
import { partidaDeManualDeControl, vueltaDeManualDeControl } from './activos-fijos-costos-manuales.js';
import {
  contabilizaElCosto,
  exigirVersionDeCostos,
  lineasDelActivo,
  partidasDeNotas,
  tieneMonto,
} from './activos-fijos-lineas-del-activo.js';
import { glosaDe } from './glosas.js';

export const RECURSO_DE_COSTOS_DE_ACTIVOS = 'activos-fijos.costos';
export const RECURSO_DE_MEJORAS_DE_ACTIVOS = 'activos-fijos.mejoras';
export const RECURSO_DE_PUESTAS_EN_USO = 'activos-fijos.puestas-en-uso';

/** De qué documento cuelga la partida del lado del activo que asentó ese registro: la mejora o su primer costo. */
export function origenDelRegistro({ nombre, datos }: Pick<EventoParaRegla, 'nombre' | 'datos'>): OrigenDePartida {
  const { mejoraId, costos } = datos as { mejoraId?: string; costos: readonly CostoDeEvento[] };
  if (nombre === 'activos-fijos.mejora_capitalizada')
    return { modulo: RECURSO_DE_MEJORAS_DE_ACTIVOS, documentoId: mejoraId! };
  const primero = costos.find(({ origen }) => contabilizaElCosto(origen))!;
  return { modulo: RECURSO_DE_COSTOS_DE_ACTIVOS, documentoId: primero.costoId };
}

type DatosDeCapitalizacion = EventosDominio['activos-fijos.activo_capitalizado'];
type DatosDeAnulacion = EventosDominio['activos-fijos.costo_anulado'];

const planDe = (partidas: PartidaPlanificada[], fechaDelHecho: string): PlanDeHecho => {
  if (partidas.length === 0) return { tipo: 'sin_partida', fechaDelHecho };
  return partidas.length === 1 ? { tipo: 'partida', partida: partidas[0]! } : { tipo: 'partidas', partidas };
};

/** El costo de un bien de control es gasto: una partida por cada costo, de la compra o manual. */
function partidaDeControl(
  costo: CostoDeEvento,
  { fecha, esReclasificacion }: DatosDeCapitalizacion,
): PartidaPlanificada[] {
  const fechaDelCosto = esReclasificacion ? undefined : costo.fechaDelCosto;
  const { compra, clasificacionId: clave, conceptoDeGastoId: concepto, contrapartida } = costo;
  const vuelta = { evento: 'activos-fijos.costo_anulado', llave: 'clasificacionId', valor: clave } as const;
  if (contrapartida) {
    const monto = costo.montoCentavos;
    const manual = { clave, fecha, monto, contrapartida, concepto, vuelta, fechaDelCosto };
    return [partidaDeManualDeControl(manual)];
  }
  if (!compra?.enPuente) return [];
  const glosa = glosaDe('Costo de un bien de control');
  const salida = { compra, fecha, glosa, concepto, clave, vuelta, aSaldosIniciales: false, momento: null };
  return [{ ...partidaDeSalida(salida), origen: origenDeLaClasificacion(clave) }];
}

/** El lado del activo (una partida) y, por cada costo de una nota sin marca, la que deja la puente en cero. */
function partidasDelActivo(datos: DatosDeCapitalizacion): PartidaPlanificada[] {
  const propios = datos.costos.filter(({ origen }) => contabilizaElCosto(origen));
  const lineas = lineasDelActivo(datos, propios);
  const principal: PartidaPlanificada[] = tieneMonto(lineas)
    ? [
        {
          fechaDelHecho: datos.fecha,
          glosa: glosaDe('Capitalización de costos de un activo fijo'),
          origen: origenDelRegistro({ nombre: 'activos-fijos.activo_capitalizado', datos }),
          lineas,
        },
      ]
    : [];
  return datos.esReclasificacion ? principal : [...principal, ...partidasDeNotas(propios, datos.fecha)];
}

/**
 * Se capitalizaron costos de un activo: lo comprado sale de la puente de compras de activos (donde el libro lo dejó) y lo
 * manual, de la cuenta de su procedencia, hacia «construcciones en curso» o la cuenta de la clase. El saldo inicial lo
 * recoge la apertura y las divisiones no cambian de clase ni de cuenta: no llevan partida. Lo de un bien de control va a
 * gasto (CT-ORI-g); en la versión 1 no llevaba partida y así se queda.
 */
export class ReglaDeActivoCapitalizado implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_capitalizado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionDeCostos(evento);
    const datos = datosDelEvento<DatosDeCapitalizacion>(evento);
    if (datos.tipoDeRegistro !== 'bien_de_control') return planDe(partidasDelActivo(datos), datos.fecha);
    const partidas = evento.version < 2 ? [] : datos.costos.flatMap((costo) => partidaDeControl(costo, datos));
    return planDe(partidas, datos.fecha);
  }
}

/** Deshacer el costo de un bien de control: la salida que tuvo, al revés. */
function vueltaDeControl(datos: DatosDeAnulacion): PartidaPlanificada[] {
  const { compra, clasificacionId: clave, contrapartida, salida, fecha } = datos;
  if (contrapartida) {
    const monto = datos.montoCentavos;
    return [vueltaDeManualDeControl({ clave, fecha, monto, contrapartida, salida })];
  }
  if (!compra?.enPuente) return [];
  const glosa = glosaDe('Costo de un bien de control anulado');
  return [partidaDeVuelta({ compra, fecha, glosa, clave, salida, origen: origenDeLaClasificacion(clave) })];
}

/** El lado del activo al revés y, si era de una nota sin marca, la partida de la nota también. */
function vueltasDelActivo(datos: DatosDeAnulacion): PartidaPlanificada[] {
  const { compra, clasificacionId: clave, salida, fecha } = datos;
  const lineas = lineasDelActivo(datos, [{ ...datos, montoCentavos: -datos.montoCentavos }]);
  const origen = { modulo: RECURSO_DE_COSTOS_DE_ACTIVOS, documentoId: datos.costoId };
  const principal = { fechaDelHecho: fecha, glosa: glosaDe('Costo de un activo fijo anulado'), origen, lineas };
  if (!compra || compra.enPuente || datos.esReclasificacion) return [principal];
  return [principal, vueltaDeNotaSinMarca(compra, { fecha, clave, salida })];
}

/** Se anuló un costo: su partida se deshace con otra al revés (los demás costos del mismo evento siguen). */
export class ReglaDeCostoAnulado implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.costo_anulado'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    exigirVersionDeCostos(evento);
    const datos = datosDelEvento<DatosDeAnulacion>(evento);
    const sinPartida = { tipo: 'sin_partida', fechaDelHecho: datos.fecha } as const;
    if (datos.montoCentavos === 0 || !contabilizaElCosto(datos.origen)) return sinPartida;
    if (datos.tipoDeRegistro !== 'bien_de_control') return planDe(vueltasDelActivo(datos), datos.fecha);
    return planDe(evento.version < 2 ? [] : vueltaDeControl(datos), datos.fecha);
  }
}

/**
 * Poner un activo en uso («Disponible para uso»): su costo pasa de «construcciones en curso» a la cuenta de su clase. El
 * activo que entregó otro módulo no lleva partida: la hace el módulo de origen (la plantación de Cultivos), y esta lo
 * contaría dos veces. Se filtra por el activo, no por el origen de cada costo.
 */
export class ReglaDeActivoPuestoEnUso implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_puesto_en_uso'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.activo_puesto_en_uso']>(evento);
    if (datos.moduloDeOrigen || datos.costoCentavos <= 0) return { tipo: 'sin_partida', fechaDelHecho: datos.fecha };
    const monto = datos.costoCentavos;
    return {
      tipo: 'partida',
      partida: {
        fechaDelHecho: datos.fecha,
        glosa: glosaDe('Activo fijo puesto en uso'),
        origen: { modulo: RECURSO_DE_PUESTAS_EN_USO, documentoId: datos.activoId },
        lineas: [
          { rol: 'activo_fijo', llave: datos.claseId, debe: monto, haber: 0 },
          { rol: 'construcciones_en_curso', debe: 0, haber: monto },
        ],
      },
    };
  }
}

/** Deshacer «poner en uso»: se deshace la reclasificación (se cancela y, si el mes cerró, se reversa). */
export class ReglaDeActivoDevueltoAConstruccion implements ReglaDeHecho {
  readonly nombres = ['activos-fijos.activo_devuelto_a_construccion'] as const;

  planear(evento: EventoParaRegla): PlanDeHecho {
    const datos = datosDelEvento<EventosDominio['activos-fijos.activo_devuelto_a_construccion']>(evento);
    return {
      tipo: 'cancelacion',
      cancelacion: {
        fechaDelHecho: datos.fecha,
        origen: { modulo: RECURSO_DE_PUESTAS_EN_USO, documentoId: datos.activoId },
        cancelacion: { forma: 'cancelar', sinVeto: true },
        motivo: 'Activo fijo devuelto a construcción',
      },
    };
  }
}
