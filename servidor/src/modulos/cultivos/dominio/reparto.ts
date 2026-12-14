import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { RepartoInvalido, RepartoYaAnulado } from './errores-de-repartos.js';
import { ultimoDiaDelMes } from './meses.js';
import type { BaseDeReparto } from './reparto-de-bolsa.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type RepartoId = Identificador<'Reparto'>;
export type EstadoDeReparto = 'vigente' | 'anulado';

/** Lo que recibió un ciclo del reparto. */
export interface LineaDeReparto {
  id: Identificador<'LineaDeReparto'>;
  cicloId: string;
  /** m² × factor × días, con cuatro decimales (`"12500.0000"`). */
  baseCalculada: string;
  montoCentavos: number;
}

export interface LineaNueva {
  cicloId: string;
  baseCalculada: string;
  montoCentavos: number;
}

/** Lo que se decide al repartir: de qué mes y localidad, cuánto y entre quiénes. */
export interface DatosDeReparto {
  localidadId: string;
  /** El primer día del mes que se reparte. */
  mes: string;
  /** La fecha contable de las filas del auxiliar (el último día del mes, o el primer día abierto). */
  fecha: string;
  base: BaseDeReparto;
  /** El reparto de diciembre que vacía la bolsa: todo va a gasto. */
  deCierre: boolean;
  rubroId: string;
  montoCentavos: number;
  /** Centésimas de m²; nulo en el de cierre y en el manual. */
  superficieUtilCentesimas: number | null;
  montoNoAbsorbidoCentavos: number;
  lineas: LineaNueva[];
}

export interface AnulacionDeReparto {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeReparto extends Omit<DatosDeReparto, 'lineas'> {
  id: RepartoId;
  empresaId: Identificador<'Empresa'>;
  lineas: LineaDeReparto[];
  estado: EstadoDeReparto;
  anulacion: AnulacionDeReparto | null;
}

const esMontoValido = (centavos: number, minimo: number): boolean =>
  Number.isSafeInteger(centavos) && centavos >= minimo && centavos <= MAXIMO_EN_CENTAVOS;

function exigirFechas(datos: DatosDeReparto): void {
  exigirFecha(datos.mes, 'Mes');
  exigirFecha(datos.fecha, 'Fecha del reparto');
  if (!datos.mes.endsWith('-01')) throw new RepartoInvalido('El mes del reparto es el primer día del mes.');
  if (datos.fecha < datos.mes) throw new RepartoInvalido('La fecha del reparto no puede ser anterior a su mes.');
}

/** El reparto de cierre es el de diciembre y no le da nada a ningún ciclo: todo va a gasto. */
function exigirCierreCoherente(datos: DatosDeReparto): void {
  if (!datos.deCierre) return;
  if (datos.mes.slice(5, 7) !== '12') throw new RepartoInvalido('El reparto de cierre es el de diciembre.');
  if (datos.lineas.length > 0 || datos.montoNoAbsorbidoCentavos !== datos.montoCentavos)
    throw new RepartoInvalido('En el reparto de cierre todo va a gasto: no se reparte entre ciclos.');
}

function exigirLineasValidas(lineas: LineaNueva[]): void {
  const ciclos = new Set(lineas.map((linea) => linea.cicloId));
  if (ciclos.size !== lineas.length) throw new RepartoInvalido('Un ciclo aparece más de una vez en el reparto.');
  if (lineas.some((linea) => !esMontoValido(linea.montoCentavos, 1)))
    throw new RepartoInvalido('Cada ciclo recibe un monto mayor que cero.');
}

function exigirDatosValidos(datos: DatosDeReparto): void {
  exigirFechas(datos);
  if (!esMontoValido(datos.montoCentavos, 1))
    throw new RepartoInvalido('El monto del reparto debe ser mayor que cero.');
  if (!esMontoValido(datos.montoNoAbsorbidoCentavos, 0))
    throw new RepartoInvalido('Lo no absorbido no puede ser negativo.');
  exigirLineasValidas(datos.lineas);
  const repartido = datos.lineas.reduce((suma, linea) => suma + linea.montoCentavos, 0);
  if (repartido + datos.montoNoAbsorbidoCentavos !== datos.montoCentavos)
    throw new RepartoInvalido('Lo repartido entre los ciclos más lo no absorbido debe sumar el monto del reparto.');
  exigirCierreCoherente(datos);
}

/** El último día de un mes `AAAA-MM-01`: la fecha contable de un reparto de ese mes. */
export const fechaDelReparto = (mes: string): string => ultimoDiaDelMes(mes);

/**
 * Lo que se reparte de la bolsa común de una localidad en un mes (`diseno-cultivos.md` §5.12): una parte a cada ciclo
 * abierto y lo no sembrado, a gasto. Una vez registrado solo se anula.
 */
export class Reparto extends Entidad<RepartoId> {
  private constructor(private propiedades: PropiedadesDeReparto) {
    super(propiedades.id);
  }

  /** @throws RepartoInvalido si los datos no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeReparto): Reparto {
    exigirDatosValidos(datos);
    return new Reparto({
      ...datos,
      id: Identificador.nuevo(),
      empresaId,
      lineas: datos.lineas.map((linea) => ({ ...linea, id: Identificador.nuevo() })),
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeReparto): Reparto {
    return new Reparto(propiedades);
  }

  /**
   * @throws RepartoYaAnulado si ya estaba anulado.
   * @throws RepartoInvalido si falta el motivo, es muy largo o la fecha es anterior a la del reparto.
   */
  anular(anulacion: AnulacionDeReparto): void {
    if (this.propiedades.estado === 'anulado') throw new RepartoYaAnulado();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new RepartoInvalido('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new RepartoInvalido('La anulación no puede ser anterior a la fecha del reparto.');
    this.propiedades = { ...this.propiedades, estado: 'anulado', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeReparto> {
    return { ...this.propiedades };
  }
}
