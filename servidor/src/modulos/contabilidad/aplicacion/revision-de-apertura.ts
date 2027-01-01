import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type {
  CifraDelCuadre,
  HallazgoDeCierre,
  RevisionDeCierreDeModulo,
} from '../../core/contratos/empresas.contratos.js';
import type { AperturaDeModulo, CuadreDeLaPuente } from '../dominio/apertura.js';
import type { PerdidaDeModulo } from './casos-uso/apertura/modulos-apagados.js';
import { SALIDA_CON_PARTIDAS } from './casos-uso/apertura/inicio-segun-la-carga.js';
import { fechaCorta } from './casos-uso/impresion/formato-de-impresion.js';
import { montoEnTexto } from '../dominio/cierre/saldo-legible.js';

const monto = (clave: string, etiqueta: string, centavos: number): CifraDelCuadre => ({
  clave,
  etiqueta,
  tipo: 'monto',
  valor: deCentavos(centavos),
  registro: null,
});

/**
 * Lo que Contabilidad dice de la carga inicial: cuánto saca cada módulo de la puente y cuánto la contrarresta el contador.
 * Si algún módulo reserva sus montos (Planilla, §29 b) no se da el total de los módulos ni lo que lleva el contador: restando
 * los módulos visibles se obtendría lo reservado. Queda la diferencia de la puente, que es el total contable.
 */
function cifraDelEfectivo({ efectivoContadoCentavos }: CuadreDeLaPuente): CifraDelCuadre[] {
  if (efectivoContadoCentavos === 0) return [];
  return [monto('efectivo_contado_al_iniciar', 'Efectivo contado el primer día', efectivoContadoCentavos)];
}

/** Lo que quedó en la puente se pasa a capital: se dice así y sin signo, que a la dueña no le dice nada. */
function cifraDeLaPuente({ diferenciaCentavos }: CuadreDeLaPuente): CifraDelCuadre {
  const etiqueta =
    diferenciaCentavos === 0 ? 'Diferencia que queda en la puente' : 'Falta pasar a capital (lo hace su contador)';
  return monto('diferencia_en_la_puente', etiqueta, Math.abs(diferenciaCentavos));
}

function cifrasDelCuadre(cuadre: CuadreDeLaPuente): CifraDelCuadre[] {
  const modulos = cuadre.modulos
    .filter((modulo) => !modulo.montosReservados)
    .map((modulo) =>
      monto(`saldo_de_${modulo.modulo}`, `Saldo de ${modulo.nombreDelModulo}`, modulo.saldoNetoCentavos),
    );
  const diferencia = cifraDeLaPuente(cuadre);
  const efectivo = cifraDelEfectivo(cuadre);
  if (hayMontosReservados(cuadre)) return [...modulos, ...efectivo, diferencia];
  return [
    ...modulos,
    ...efectivo,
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
    .map(({ nombreDelModulo, saldoNetoCentavos }) => `${nombreDelModulo} ${montoEnTexto(saldoNetoCentavos)}`);
  if (reservados.length > 0)
    modulos.push(`${reservados.map(({ nombreDelModulo }) => nombreDelModulo).join(', ')} (monto reservado)`);
  return modulos.length === 0 ? 'ningún módulo con saldos' : modulos.join(', ');
}

/** Lo contado el primer día, dicho aparte: no es de ningún módulo y ya está en la puente. */
function fraseDelEfectivo({ efectivoContadoCentavos }: CuadreDeLaPuente): string {
  if (efectivoContadoCentavos === 0) return '';
  return `, el efectivo contado el primer día ${montoEnTexto(efectivoContadoCentavos)}`;
}

function mensajeDeLaPuente(cuadre: CuadreDeLaPuente): string {
  const falta = `Falta pasar ${montoEnTexto(Math.abs(cuadre.diferenciaCentavos))} a capital. Lo hace su contador.`;
  if (hayMontosReservados(cuadre)) {
    return `${falta} La cuenta puente no queda en cero: los saldos de los módulos (${desglose(cuadre)})${fraseDelEfectivo(cuadre)} y lo que la partida de apertura del contador lleva a la puente no coinciden.`;
  }
  return `${falta} La cuenta puente no queda en cero: los saldos de los módulos suman ${montoEnTexto(cuadre.deLosModulosCentavos)} (${desglose(cuadre)})${fraseDelEfectivo(cuadre)} y la partida de apertura del contador lleva ${montoEnTexto(cuadre.delContadorCentavos)} a la puente.`;
}

/** Lo que se hace con lo que quedó en la puente; la misma frase que dice el Inicio de la contabilidad. */
const COMO_SE_ESCRIBE_LA_APERTURA =
  'Después de contar el efectivo del primer día, pase a capital lo que quedó en la cuenta puente. Si faltan ' +
  'sueldos o cuotas por pagar, van en esta misma partida.';

/** Lleva a una partida nueva con el tipo Apertura y la fecha de inicio puestos. */
const escribirLaApertura = (fechaDeInicio: string) => ({
  ruta: `/contabilidad/partidas/nueva?tipo=apertura&fecha=${fechaDeInicio}`,
  texto: 'Escribir la partida de apertura',
});

/** Con la puente distinta de cero el cierre pide motivo: un balance de apertura así no cuadra con sus auxiliares. */
function hallazgoDeLaPuente(cuadre: CuadreDeLaPuente, fechaDeInicio: string): HallazgoDeCierre[] {
  if (cuadre.diferenciaCentavos === 0) return [];
  return [
    {
      codigo: 'puente_de_apertura_no_cuadra',
      nivel: 'pide_motivo',
      mensaje: `${mensajeDeLaPuente(cuadre)} ${COMO_SE_ESCRIBE_LA_APERTURA}`,
      registro: null,
      destino: escribirLaApertura(fechaDeInicio),
    },
  ];
}

function hallazgoSinPartida(cuadre: CuadreDeLaPuente, fechaDeInicio: string): HallazgoDeCierre[] {
  if (cuadre.hayPartidaDelContador) return [];
  return [
    {
      codigo: 'sin_partida_de_apertura',
      nivel: 'aviso',
      mensaje: 'Aún no hay partida de apertura del contador: el balance de apertura queda sin escribir.',
      registro: null,
      destino: escribirLaApertura(fechaDeInicio),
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

function hallazgosDePerdidas(perdidas: readonly PerdidaDeModulo[]): HallazgoDeCierre[] {
  return perdidas.map(({ nombreDelModulo, codigo, aviso }) => ({
    codigo,
    nivel: 'aviso',
    mensaje: `${nombreDelModulo}: ${aviso}`,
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
  /** Lo que no entrará al armar otra vez porque su módulo está apagado. */
  perdidas: readonly PerdidaDeModulo[];
}

const modulosConSaldos = (cantidad: number) =>
  `${cantidad} ${cantidad === 1 ? 'módulo con saldos' : 'módulos con saldos'}`;

/** Lo que Contabilidad le dice a Empresas antes de cerrar la carga inicial: el cuadre de la puente y lo que falta. */
export function revisionDeLaApertura(datos: DatosDeLaRevisionDeApertura): RevisionDeCierreDeModulo {
  const { aperturas, cuadre, fechaDeInicio, sinEnlace, fechaDeLaCargaSiDifiere, perdidas } = datos;
  return {
    nombreDelModulo: 'Contabilidad',
    resumen: `Apertura contable al ${fechaDeInicio}: ${modulosConSaldos(aperturas.filter(({ lineas }) => lineas.length > 0).length)}`,
    ruta: '/contabilidad/inicio',
    hallazgos: [
      ...hallazgosDeAlcance(aperturas),
      ...hallazgoDeFechaDistinta(fechaDeInicio, fechaDeLaCargaSiDifiere),
      ...hallazgoDeLaPuente(cuadre, fechaDeInicio),
      ...hallazgoSinPartida(cuadre, fechaDeInicio),
      ...hallazgoSinEnlaces(sinEnlace),
      ...hallazgosDeLosModulos(aperturas),
      ...hallazgosDePerdidas(perdidas),
    ],
    cifras: cifrasDelCuadre(cuadre),
  };
}
