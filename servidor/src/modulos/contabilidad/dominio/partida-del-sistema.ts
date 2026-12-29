import { Identificador } from '../../core/compartido/dominio/identificador.js';
import type { PartidaCalculada } from './cierre/partida-calculada.js';
import type { Cuenta } from './cuenta.js';
import { PartidaInvalida } from './errores-de-partida.js';
import { CuentaNoEsDeDetalle } from './errores.js';
import { exigirCuadrada, totalesDe, type LineaDePartida } from './linea-de-partida.js';
import { Partida } from './partida.js';
import { periodoDeFecha } from './periodo.js';
import { camposDeNuevaPartida } from './propiedades-de-partida.js';
import { RUBROS_DE_PATRIMONIO } from './rubros.js';

export interface DatosDePartidaDelSistema {
  empresaId: string;
  calculada: PartidaCalculada;
  /** Las cuentas de las líneas, leídas de la empresa. */
  cuentas: ReadonlyMap<string, Cuenta>;
}

const PATRIMONIO: readonly string[] = RUBROS_DE_PATRIMONIO;

/** Las únicas cuentas que cada partida puede mover: el cierre, resultados y sus dos contrapartidas; el traslado, patrimonio. */
const PREVISTAS: Record<PartidaCalculada['tipo'], (cuenta: Cuenta) => boolean> = {
  cierre: ({ tipo, rubro }) =>
    tipo === 'resultados' || rubro === 'resultado_del_ejercicio' || rubro === 'resultados_acumulados',
  traslado: ({ rubro }) => rubro !== null && PATRIMONIO.includes(rubro),
};

function exigirCuentaPrevista(datos: DatosDePartidaDelSistema, cuentaId: string): void {
  const cuenta = datos.cuentas.get(cuentaId);
  if (!cuenta || cuenta.instantanea().empresaId.valor !== datos.empresaId) {
    throw new PartidaInvalida('La partida usa una cuenta que no es de la empresa.');
  }
  if (!cuenta.esDeDetalle) throw new CuentaNoEsDeDetalle(`La cuenta ${cuenta.codigo} no es de detalle.`);
  if (!PREVISTAS[datos.calculada.tipo](cuenta)) {
    throw new PartidaInvalida(`La cuenta ${cuenta.codigo} no va en la partida de ${datos.calculada.tipo}.`);
  }
}

const sinAuxiliares = {
  descripcion: null,
  terceroId: null,
  localidadId: null,
  departamentoId: null,
  cuentaBancariaId: null,
  activoId: null,
  documentoId: null,
  rol: null,
  llave: null,
} as const;

/**
 * La partida que el sistema calcula al cerrar el año, en borrador (§4.4). A diferencia de las que se escriben, no tiene
 * tope de líneas ni pide tercero, centro de costo o permiso de cuentas de control, y admite cuentas inactivas; sí exige
 * cuentas de detalle, de la empresa y solo las previstas. La de cierre va al período 13.
 * @throws PartidaInvalida, CuentaNoEsDeDetalle, PartidaDescuadrada
 */
export function partidaDelSistema(datos: DatosDePartidaDelSistema): Partida {
  const { tipo, fecha, glosa } = datos.calculada;
  const lineas: LineaDePartida[] = datos.calculada.lineas.map((linea, indice) => ({
    ...sinAuxiliares,
    ...linea,
    numero: indice + 1,
  }));
  lineas.forEach(({ cuentaId }) => exigirCuentaPrevista(datos, cuentaId));
  exigirCuadrada(lineas);
  const { ejercicio, mes } = periodoDeFecha(fecha, tipo === 'cierre');
  return Partida.reconstruir({
    ...camposDeNuevaPartida(),
    id: Identificador.nuevo(),
    empresaId: Identificador.desde(datos.empresaId),
    tipo,
    fecha,
    ejercicio,
    mes,
    glosa,
    total: totalesDe(lineas).debe,
    esConciliatoria: lineas.some(({ cuentaId }) => datos.cuentas.get(cuentaId)!.instantanea().esDeControl),
    lineas,
  });
}
