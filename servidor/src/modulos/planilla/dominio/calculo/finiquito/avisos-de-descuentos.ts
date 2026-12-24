import type { ContextoDeEmbargos } from '../contexto-de-embargos.js';
import { avisoDeDescuentos } from '../avisos-de-descuentos-por-rotulo.js';
import { avisosDeEmbargosEnDisputa } from '../avisos-de-embargos-en-disputa.js';
import { avisosDeLoPendiente } from '../avisos-de-embargos.js';
import { embargosQueCorren, otrosQueCorren } from '../descuentos-programados.js';
import type { ResultadoDeEmbargos } from '../embargos.js';
import type { DescuentoDeCalculo } from '../entrada.js';
import type { EmbargoFijado } from '../embargos-fijados.js';
import type { AvisoDeRecibo, LineaCalculada } from '../salida.js';
import { esAlimentosVigentes } from '../orden-de-embargos.js';
import { avisosDeLaCuotaDelMes } from './avisos-de-la-cuota-del-mes.js';
import type { CausaDelSaldo } from './deudas-del-finiquito.js';
import type { PisoDelFiniquito } from './piso-del-finiquito.js';

/**
 * El aviso de un saldo que la liquidación no descontó: lleva la clase del descuento y la causa real (sin cifras; el monto
 * está en la línea): no quedó salario, lo frenó el tope de ley o la regla del aguinaldo y el Bono 14 (art. 96 y 99); con
 * `conservar`, el saldo de anticipos y deudas con el patrono queda por decisión de la empresa.
 */
function avisoDeSaldoSinCubrir(
  { descuentos, saldoDeAnticipos, causas }: ResumenDeAvisos,
  linea: LineaCalculada,
): AvisoDeRecibo {
  const id = linea.descuentoProgramadoId ?? '';
  const clase = descuentos.find((descuento) => descuento.id === id)?.clase;
  const deLaEmpresa = (clase === 'anticipo' || clase === 'deuda_con_el_patrono') && saldoDeAnticipos === 'conservar';
  const calculada = causas.get(id) ?? 'limite_legal';
  // Recortar al saldo no deja nada que conservar: se informa esa causa y no la política de la empresa.
  const conserva = deLaEmpresa && calculada !== 'saldo_del_descuento';
  const causa: CausaDelSaldo = conserva ? 'conservado_por_la_empresa' : calculada;
  return { ...avisoDeDescuentos('saldo_de_deuda_sin_cubrir', id), clase, causa };
}

/**
 * Un préstamo de tercero o un descuento voluntario sin monto total: no se conoce el saldo y no se imprime ninguna cifra;
 * el aviso pide informar al tercero que la relación terminó.
 */
function avisosDeMontoDesconocido({ contexto }: ResumenDeAvisos): AvisoDeRecibo[] {
  return otrosQueCorren(contexto)
    .filter(({ clase, saldo }) => saldo === null && (clase === 'prestamo_de_tercero' || clase === 'otro_voluntario'))
    .map(({ id, clase }) => ({
      ...avisoDeDescuentos('saldo_de_deuda_sin_cubrir', id),
      clase,
      causa: 'monto_desconocido',
    }));
}

/** Lo que los avisos del finiquito necesitan de los descuentos ya aplicados. */
export interface ResumenDeAvisos {
  /** El contexto sin los embargos fijados a mano, como lo recibió el cálculo. */
  contexto: ContextoDeEmbargos;
  /** Todos los descuentos programados de la persona, también los que alguien ajustó a mano (el contexto ya no los trae). */
  descuentos: readonly DescuentoDeCalculo[];
  embargos: ResultadoDeEmbargos;
  fijados: readonly EmbargoFijado[];
  /** Las líneas del recibo antes de los descuentos programados: los ingresos. */
  lineas: readonly LineaCalculada[];
  /** Las líneas de anticipos, deudas, préstamos y voluntarios ya aplicadas. */
  deudas: readonly LineaCalculada[];
  /** Por qué quedó pendiente lo que no cupo de cada descuento (por su id). */
  causas: ReadonlyMap<string, CausaDelSaldo>;
  limiteSobreElTope: boolean;
  /** Se pudo comparar su salario con el mínimo; si no, con la lectura literal se avisa. */
  salarioComparable: boolean;
  /** Las líneas ajustadas a mano de capacidad limitada, ya aplicadas: la que quedó con menos de lo ajustado se redujo al límite legal. */
  reducidas: readonly LineaCalculada[];
  /** El piso de `total_con_piso` y lo que no se pudo medir de él (§37.11). */
  piso: PisoDelFiniquito;
  /** `planilla.finiquito.saldo_de_anticipos`: con `conservar` el saldo de anticipos y deudas con el patrono queda por decisión de la empresa. */
  saldoDeAnticipos: 'descontar' | 'conservar';
}

/** Cada embargo que sigue su curso al terminar la relación: se informa al juzgado la terminación, aunque se retenga 0. */
function avisosDeEmbargosActivos({ contexto, fijados }: ResumenDeAvisos): AvisoDeRecibo[] {
  const ids = new Set(
    [...embargosQueCorren(contexto), ...fijados.map(({ descuento }) => descuento)].map(({ id }) => id),
  );
  return [...ids].map((id) => avisoDeDescuentos('embargo_activo_en_terminacion', id));
}

/**
 * La orden menciona la indemnización, pero cobra alimentos de más de seis meses: no se tomó (CT arts. 82 y 97). Sale
 * aunque no quede un monto pendiente, para que se consulte al juzgado antes de pagar; no impide aprobar.
 */
function avisosDeIndemnizacionNoEmbargable({ contexto, fijados, lineas }: ResumenDeAvisos): AvisoDeRecibo[] {
  if (!lineas.some((linea) => linea.tipo === 'ingreso' && linea.naturaleza === 'indemnizacion' && linea.monto > 0))
    return [];
  return [...embargosQueCorren(contexto), ...fijados.map(({ descuento }) => descuento)]
    .filter((orden) => orden.alcanzaIndemnizacion && !esAlimentosVigentes(orden))
    .map(({ id }) => avisoDeDescuentos('indemnizacion_no_embargable', id));
}

/**
 * Sin saber si el embargo común procede, se retiene según la orden y se avisa: con la lectura literal, sin salario mínimo
 * o sin poder comparar el salario con él; con `total_con_piso`, cuando no se pudieron llevar a días todas las líneas de
 * salario (destajo o monto fijo sin días) o falta la jornada de quien cobra por hora (se usaron 8 horas).
 */
function avisosDelMinimo({ contexto, embargos, salarioComparable, piso }: ResumenDeAvisos): AvisoDeRecibo[] {
  const { configuracion, minimoDiario } = contexto.entrada;
  if (!embargos.lineas.some((linea) => linea.naturaleza === 'embargo_judicial')) return [];
  if (configuracion.embargos.base === 'literal') {
    return minimoDiario === null || !salarioComparable ? [avisoDeDescuentos('embargo_sin_minimo_conocido')] : [];
  }
  if (configuracion.embargos.base !== 'total_con_piso') return [];
  return [
    ...(piso.desconocido ? [avisoDeDescuentos('embargo_sin_minimo_conocido')] : []),
    ...(piso.jornadaSupuesta ? [avisoDeDescuentos('jornada_supuesta_en_el_piso')] : []),
  ];
}

/**
 * Una línea ajustada a mano pasó de lo que la ley deja retener y se redujo: se aplicó menos de lo ajustado (CT arts. 96 y
 * 99). Lleva la clase y la causa del saldo para que la pantalla diga cuánto se redujo y qué pasa con lo que sigue vigente.
 */
const avisosDeAjustesReducidos = (resumen: ResumenDeAvisos): AvisoDeRecibo[] =>
  resumen.reducidas
    .filter((linea) => linea.monto < (linea.montoAjustado ?? linea.monto))
    .map((linea) => {
      const { clase, causa } = avisoDeSaldoSinCubrir(resumen, linea);
      return { ...avisoDeDescuentos('ajuste_reducido_al_limite_legal', linea.descuentoProgramadoId), clase, causa };
    });

/**
 * Los avisos de los descuentos del finiquito, sin cifras (§23.5): `embargo_sin_margen`, `embargo_excede_limite`,
 * `embargo_fijado_excede_limite` y los de lo fijado a mano, los de la cuota del mes, `indemnizacion_no_embargable`, `embargo_activo_en_terminacion` por cada orden que sigue,
 * `saldo_de_deuda_sin_cubrir` por cada deuda que no se cubrió y `limite_de_voluntarios_sobre_el_tope`.
 */
export function avisosDeLosDescuentosDelFiniquito(resumen: ResumenDeAvisos): AvisoDeRecibo[] {
  const sinCubrir = resumen.deudas.filter(
    (linea) => linea.pendienteNoDescontado > 0 && linea.descuentoProgramadoId !== null,
  );
  return [
    // La orden que no cupo se informa al juzgado con su causa: el límite de la ley.
    ...avisosDeLoPendiente(resumen.embargos.lineas).map((pendiente) => ({ ...pendiente, causa: 'limite_legal' })),
    ...resumen.embargos.avisos,
    ...avisosDeEmbargosEnDisputa(resumen.descuentos, resumen.embargos.lineas),
    ...avisosDeEmbargosActivos(resumen),
    ...avisosDeLaCuotaDelMes(resumen.contexto, resumen.fijados),
    ...avisosDeIndemnizacionNoEmbargable(resumen),
    ...avisosDelMinimo(resumen),
    ...avisosDeAjustesReducidos(resumen),
    ...sinCubrir.map((linea) => avisoDeSaldoSinCubrir(resumen, linea)),
    ...avisosDeMontoDesconocido(resumen),
    ...(resumen.limiteSobreElTope ? [avisoDeDescuentos('limite_de_voluntarios_sobre_el_tope')] : []),
  ];
}
