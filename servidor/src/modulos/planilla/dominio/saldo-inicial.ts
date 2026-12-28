import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { SaldoInicialInvalido } from './errores-de-saldo-inicial.js';

export type SaldoInicialId = Identificador<'SaldoInicialDePlanilla'>;

/** Los montos en quetzales (texto con dos decimales) de la carga inicial de una relación laboral. */
export const CAMPOS_DE_DINERO = [
  'ordinarioDesdeDic',
  'ordinarioDesdeJul',
  'promedioUltimos6Meses',
  'provisionAguinaldo',
  'provisionBono14',
  'provisionVacaciones',
  'provisionIndemnizacion',
  'isrRetenidoEnElAnio',
  'aguinaldoPagadoDelPeriodo',
  'bono14PagadoDelPeriodo',
  'promedioDiarioDeVacaciones',
  'aguinaldoPendientePeriodoAnterior',
  'bono14PendientePeriodoAnterior',
] as const;

export type CampoDeDinero = (typeof CAMPOS_DE_DINERO)[number];

/** Lo que se escribe de un saldo inicial (`docs/modulos/diseno-planilla.md` §5.22, §23.5 y §23.7.5). */
export type DatosDeSaldoInicial = Record<CampoDeDinero, string> & {
  /** Días de vacaciones de años anteriores que la persona aún no gozó (hasta 999.99). */
  diasDeVacacionesPendientes: string;
  /**
   * Días ya gozados por adelantado del año de servicio que corría al corte (hasta 999.99); `null`, ninguno. No están en
   * los pendientes, que son de años ya cumplidos.
   */
  diasGozadosACuenta: string | null;
  /** Días suspendidos (con o sin IGSS) desde el 1 de diciembre y desde el 1 de julio hasta el corte; `null`, sin declarar. */
  diasSuspendidosDesdeDic: string | null;
  diasSuspendidosDesdeJul: string | null;
};

/** De qué persona, relación y lugar es el saldo; el día de corte lo da la fecha de inicio de la empresa. */
export interface UbicacionDeSaldoInicial {
  empresaId: Identificador<'Empresa'>;
  trabajadorId: string;
  relacionId: string;
  localidadId: string;
  grupoDePagoId: string | null;
  fechaDeCorte: string;
}

export interface PropiedadesDeSaldoInicial extends DatosDeSaldoInicial, UbicacionDeSaldoInicial {
  id: SaldoInicialId;
}

const ETIQUETAS: Record<keyof DatosDeSaldoInicial, string> = {
  ordinarioDesdeDic: 'Ordinario desde diciembre',
  ordinarioDesdeJul: 'Ordinario desde julio',
  promedioUltimos6Meses: 'Promedio de los últimos 6 meses',
  diasDeVacacionesPendientes: 'Días de vacaciones pendientes',
  diasGozadosACuenta: 'Días de vacaciones gozados por adelantado',
  diasSuspendidosDesdeDic: 'Días suspendidos desde diciembre',
  diasSuspendidosDesdeJul: 'Días suspendidos desde julio',
  provisionAguinaldo: 'Provisión de aguinaldo',
  provisionBono14: 'Provisión de Bono 14',
  provisionVacaciones: 'Provisión de vacaciones',
  provisionIndemnizacion: 'Provisión de indemnización',
  isrRetenidoEnElAnio: 'ISR retenido en el año',
  aguinaldoPagadoDelPeriodo: 'Aguinaldo ya pagado del período',
  bono14PagadoDelPeriodo: 'Bono 14 ya pagado del período',
  promedioDiarioDeVacaciones: 'Promedio diario de vacaciones',
  aguinaldoPendientePeriodoAnterior: 'Aguinaldo pendiente del período anterior',
  bono14PendientePeriodoAnterior: 'Bono 14 pendiente del período anterior',
};

const MAXIMO_DE_DIAS = 99999;

/** @throws SaldoInicialInvalido si el monto es negativo. */
function exigirNoNegativo(campo: keyof DatosDeSaldoInicial, valor: string | null): void {
  if (valor !== null && aCentavos(valor) < 0)
    throw new SaldoInicialInvalido(`«${ETIQUETAS[campo]}» no puede ser negativo.`);
}

const CAMPOS_DE_DIAS_DE_VACACIONES = ['diasDeVacacionesPendientes', 'diasGozadosACuenta'] as const;

/** @throws SaldoInicialInvalido si los días no caben en la columna. */
function exigirDiasPosibles(campo: keyof DatosDeSaldoInicial, dias: string | null): void {
  if (dias !== null && aCentavos(dias) > MAXIMO_DE_DIAS)
    throw new SaldoInicialInvalido(`«${ETIQUETAS[campo]}» admite hasta 999.99.`);
}

function datosValidos(datos: DatosDeSaldoInicial): DatosDeSaldoInicial {
  (Object.keys(ETIQUETAS) as Array<keyof DatosDeSaldoInicial>).forEach((campo) =>
    exigirNoNegativo(campo, datos[campo]),
  );
  CAMPOS_DE_DIAS_DE_VACACIONES.forEach((campo) => exigirDiasPosibles(campo, datos[campo]));
  return datos;
}

/**
 * Lo que una relación laboral anterior al sistema ya había acumulado al día del corte (el día anterior al inicio de la
 * empresa): los acumulados para aguinaldo, Bono 14 y vacaciones del finiquito, las provisiones y el ISR del año. Una por
 * relación; todo es de cero en adelante.
 */
export class SaldoInicial extends Entidad<SaldoInicialId> {
  private constructor(private propiedades: PropiedadesDeSaldoInicial) {
    super(propiedades.id);
  }

  static crear(ubicacion: UbicacionDeSaldoInicial, datos: DatosDeSaldoInicial): SaldoInicial {
    return new SaldoInicial({ ...ubicacion, ...datosValidos(datos), id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeSaldoInicial): SaldoInicial {
    return new SaldoInicial(propiedades);
  }

  cambiarDatos(datos: DatosDeSaldoInicial): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeSaldoInicial> {
    return { ...this.propiedades };
  }
}

/** El día anterior a la fecha de inicio de la empresa: hasta él llegan los saldos (`aaaa-mm-dd`). */
export function fechaDeCorteDe(fechaDeInicio: string): string {
  const dia = new Date(`${fechaDeInicio}T00:00:00Z`);
  dia.setUTCDate(dia.getUTCDate() - 1);
  return dia.toISOString().slice(0, 10);
}
