import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../core/contratos/empresas.contratos.js';
import type { AperturaDeModulo, CuadreDeLaPuente } from '../dominio/apertura.js';
import { SALIDA_CON_PARTIDAS } from './casos-uso/apertura/inicio-segun-la-carga.js';
import { fechaCorta } from './casos-uso/impresion/formato-de-impresion.js';

const monto = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});

const quetzales = (centavos: number) => `Q ${deCentavos(centavos)}`;

/**
 * Lo que Contabilidad dice de la carga inicial: cuánto saca cada módulo de la puente y cuánto la contrarresta el contador.
 * Si algún módulo reserva sus montos (Planilla, §29 b) no se da el total de los módulos ni lo que lleva el contador: restando
 * los módulos visibles se obtendría lo reservado. Queda la diferencia de la puente, que es el total contable.
 */
function cifrasDelCuadre(cuadre: CuadreDeLaPuente): CifraDelCuadre[] {
  const modulos = cuadre.modulos
    .filter((modulo) => !modulo.montosReservados)
    .map((modulo) =>
      monto(`saldo_de_${modulo.modulo}`, `Saldo de ${modulo.nombreDelModulo}`, modulo.saldoNetoCentavos),
    );
  const diferencia = monto('diferencia_en_la_puente', 'Diferencia que queda en la puente', cuadre.diferenciaCentavos);
  if (hayMontosReservados(cuadre)) return [...modulos, diferencia];
  return [
    ...modulos,
    monto('saldos_de_los_modulos', 'Saldos de los módulos', cuadre.deLosModulosCentavos),
    monto('puente_del_contador', 'Lo que la partida del contador lleva a la puente', cuadre.delContadorCentavos),
    diferencia,
  ];
}

const hayMontosReservados = (cuadre: CuadreDeLaPuente): boolean =>
  cuadre.modulos.some(({ montosReservados }) => montosReservados);

/** El desglose por módulo; el de un módulo que reserva sus montos (Planilla) no se muestra aquí, sale solo en su pantalla. */
function desglose(cuadre: CuadreDeLaPuente): string {
  const reservados = cuadre.modulos.filter(({ montosReservados }) => montosReservados);
  const modulos = cuadre.modulos
    .filter(({ montosReservados }) => !montosReservados)
    .map(({ nombreDelModulo, saldoNetoCentavos }) => `${nombreDelModulo} ${quetzales(saldoNetoCentavos)}`);
  if (reservados.length > 0)
    modulos.push(`${reservados.map(({ nombreDelModulo }) => nombreDelModulo).join(', ')} (monto reservado)`);
  return modulos.length === 0 ? 'ningún módulo con saldos' : modulos.join(', ');
}

function mensajeDeLaPuente(cuadre: CuadreDeLaPuente): string {
  const diferencia = `La puente de apertura quedaría con ${quetzales(cuadre.diferenciaCentavos)}`;
  if (hayMontosReservados(cuadre)) {
    return `${diferencia}: los saldos de los módulos (${desglose(cuadre)}) y lo que la partida de apertura del contador lleva a la puente no coinciden.`;
  }
  return `${diferencia}: los saldos de los módulos suman ${quetzales(cuadre.deLosModulosCentavos)} (${desglose(cuadre)}) y la partida de apertura del contador lleva ${quetzales(cuadre.delContadorCentavos)} a la puente.`;
}

/** Con la puente distinta de cero el cierre pide motivo: un balance de apertura así no cuadra con sus auxiliares. */
function hallazgoDeLaPuente(cuadre: CuadreDeLaPuente): HallazgoDeCierre[] {
  if (cuadre.diferenciaCentavos === 0) return [];
  return [
    {
      codigo: 'puente_de_apertura_no_cuadra',
      nivel: 'pide_motivo',
      mensaje: mensajeDeLaPuente(cuadre),
      registro: null,
    },
  ];
}

function hallazgoSinPartida(cuadre: CuadreDeLaPuente): HallazgoDeCierre[] {
  if (cuadre.hayPartidaDelContador) return [];
  return [
    {
      codigo: 'sin_partida_de_apertura',
      nivel: 'aviso',
      mensaje: 'Aún no hay partida de apertura del contador: el balance de apertura queda sin escribir.',
      registro: null,
    },
  ];
}

function hallazgosDeLosModulos(aperturas: readonly AperturaDeModulo[]): HallazgoDeCierre[] {
  return aperturas.flatMap(({ nombreDelModulo, pendientes }) =>
    pendientes.map((pendiente) => ({
      codigo: 'apertura_con_pendientes',
      nivel: 'aviso' as const,
      mensaje: `${nombreDelModulo}: ${pendiente}`,
      registro: null,
    })),
  );
}

function hallazgoSinEnlaces(sinEnlace: readonly string[]): HallazgoDeCierre[] {
  if (sinEnlace.length === 0) return [];
  return [
    {
      codigo: 'apertura_sin_enlace',
      nivel: 'aviso',
      mensaje: `Falta enlazar una cuenta contable a: ${sinEnlace.join(', ')}. Sin ellas, el cierre de la carga no puede armar la apertura.`,
      registro: null,
    },
  ];
}

/** La contabilidad empieza «desde la carga» en otra fecha: el cierre no puede armar la apertura hasta corregirlo. */
function hallazgoDeFechaDistinta(fechaDeInicio: string, fechaDeLaCarga: string | null): HallazgoDeCierre[] {
  if (fechaDeLaCarga === null) return [];
  return [
    {
      codigo: 'inicio_distinto_de_la_carga',
      nivel: 'aviso',
      mensaje:
        `La contabilidad empieza el ${fechaCorta(fechaDeInicio)} y la carga inicial el ${fechaCorta(fechaDeLaCarga)}: ` +
        `corrija el inicio de la contabilidad, o el cierre no podrá armar la apertura. ${SALIDA_CON_PARTIDAS}`,
      registro: null,
    },
  ];
}

/** Quien revisa no ve todos los registros de un módulo: las cifras salen incompletas y con su usuario no se arma. */
function hallazgosDeAlcance(aperturas: readonly AperturaDeModulo[]): HallazgoDeCierre[] {
  return aperturas.flatMap(({ alcanceIncompleto }) =>
    alcanceIncompleto
      ? [{ codigo: 'apertura_sin_alcance_total', nivel: 'aviso' as const, mensaje: alcanceIncompleto, registro: null }]
      : [],
  );
}

/** Lo que se avisa de un módulo apagado cuya apertura se canceló: al armar otra vez, sus saldos no entrarán. */
export function avisoDeAperturaCancelada(antesDe: 'cerrar la carga' | 'armar la apertura'): string {
  return (
    'el módulo está apagado y su apertura se canceló. No se volverá a armar y sus saldos no quedarán en la ' +
    `contabilidad. Si siguen vigentes, pida a soporte que lo active antes de ${antesDe}; si no, ` +
    'consulte al contador.'
  );
}

function hallazgosDeAperturasPerdidas(perdidas: readonly { nombreDelModulo: string }[]): HallazgoDeCierre[] {
  return perdidas.map(({ nombreDelModulo }) => ({
    codigo: 'apertura_de_modulo_apagado',
    nivel: 'aviso',
    mensaje: `${nombreDelModulo}: ${avisoDeAperturaCancelada('cerrar la carga')}`,
    registro: null,
  }));
}

export interface DatosDeLaRevisionDeApertura {
  fechaDeInicio: string;
  aperturas: readonly AperturaDeModulo[];
  cuadre: CuadreDeLaPuente;
  /** Los roles de las aperturas que aún no tienen cuenta (la puente incluida). */
  sinEnlace: readonly string[];
  /** La fecha de la carga, solo si la contabilidad empieza «desde la carga» en otra fecha. */
  fechaDeLaCargaSiDifiere: string | null;
  /** Los módulos apagados cuya apertura se canceló. */
  aperturasPerdidas: readonly { nombreDelModulo: string }[];
}

const modulosConSaldos = (cantidad: number) =>
  `${cantidad} ${cantidad === 1 ? 'módulo con saldos' : 'módulos con saldos'}`;

/** Lo que Contabilidad le dice a Empresas antes de cerrar la carga inicial: el cuadre de la puente y lo que falta. */
export function revisionDeLaApertura(datos: DatosDeLaRevisionDeApertura): RevisionDeCierreDeModulo {
  const { aperturas, cuadre, fechaDeInicio, sinEnlace, fechaDeLaCargaSiDifiere, aperturasPerdidas } = datos;
  return {
    nombreDelModulo: 'Contabilidad',
    resumen: `Apertura contable al ${fechaDeInicio}: ${modulosConSaldos(aperturas.filter(({ lineas }) => lineas.length > 0).length)}`,
    ruta: '/contabilidad/inicio',
    hallazgos: [
      ...hallazgosDeAlcance(aperturas),
      ...hallazgoDeFechaDistinta(fechaDeInicio, fechaDeLaCargaSiDifiere),
      ...hallazgoDeLaPuente(cuadre),
      ...hallazgoSinPartida(cuadre),
      ...hallazgoSinEnlaces(sinEnlace),
      ...hallazgosDeLosModulos(aperturas),
      ...hallazgosDeAperturasPerdidas(aperturasPerdidas),
    ],
    cifras: cifrasDelCuadre(cuadre),
  };
}
