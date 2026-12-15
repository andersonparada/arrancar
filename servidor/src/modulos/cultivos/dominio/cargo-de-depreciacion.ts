import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha as exigirFechaValida } from './datos-de-ciclo.js';
import { CargoInvalido, CargoYaAnulado } from './errores-de-cargos.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type CargoId = Identificador<'CargoDeDepreciacion'>;
export type EstadoDeCargo = 'vigente' | 'anulado';
/** Automática: el monto es lo que Activos fijos depreció. Manual: el usuario escribió un monto (repartir un activo). */
export type FormaDeCargo = 'automatica' | 'manual';

/** Lo que se decide al cargar: de qué activo y mes, adónde cae y cuánto. */
export interface DatosDeCargo {
  activoFijoId: string;
  /** El primer día del mes cuya depreciación se carga. */
  mes: string;
  /** La fecha contable de la fila del auxiliar (el último día del mes, o el primer día abierto). */
  fecha: string;
  localidadId: string;
  /** La campaña de la plantación o el ciclo del activo dedicado; nulo = bolsa común de la localidad. */
  cicloId: string | null;
  rubroId: string;
  montoCentavos: number;
  forma: FormaDeCargo;
}

export interface AnulacionDeCargo {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeCargo extends DatosDeCargo {
  id: CargoId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDeCargo;
  anulacion: AnulacionDeCargo | null;
}

/** @throws CargoInvalido si no es una fecha `aaaa-mm-dd` válida. */
function exigirFecha(texto: string, campo: string): void {
  try {
    exigirFechaValida(texto, campo);
  } catch {
    throw new CargoInvalido(`"${campo}" debe ser una fecha válida.`);
  }
}

function exigirDatosValidos(datos: DatosDeCargo): void {
  exigirFecha(datos.mes, 'Mes');
  exigirFecha(datos.fecha, 'Fecha del cargo');
  if (!datos.mes.endsWith('-01')) throw new CargoInvalido('El mes del cargo es el primer día del mes.');
  if (datos.fecha < datos.mes) throw new CargoInvalido('La fecha del cargo no puede ser anterior a su mes.');
  const { montoCentavos } = datos;
  if (!Number.isSafeInteger(montoCentavos) || montoCentavos <= 0 || montoCentavos > MAXIMO_EN_CENTAVOS)
    throw new CargoInvalido('El monto del cargo debe ser mayor que cero.');
}

/**
 * La depreciación de un mes de un activo que se carga a un ciclo o a la bolsa común de su localidad
 * (`diseno-cultivos.md` §5.11 b). Una vez registrado solo se anula.
 */
export class CargoDeDepreciacion extends Entidad<CargoId> {
  private constructor(private propiedades: PropiedadesDeCargo) {
    super(propiedades.id);
  }

  /** @throws CargoInvalido si los datos no cumplen las reglas. */
  static registrar(empresaId: Identificador<'Empresa'>, datos: DatosDeCargo): CargoDeDepreciacion {
    exigirDatosValidos(datos);
    return new CargoDeDepreciacion({
      ...datos,
      id: Identificador.nuevo(),
      empresaId,
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeCargo): CargoDeDepreciacion {
    return new CargoDeDepreciacion(propiedades);
  }

  get aBolsa(): boolean {
    return this.propiedades.cicloId === null;
  }

  /**
   * @throws CargoYaAnulado si ya estaba anulado.
   * @throws CargoInvalido si falta el motivo, es muy largo o la fecha es anterior a la del cargo.
   */
  anular(anulacion: AnulacionDeCargo): void {
    if (this.propiedades.estado === 'anulado') throw new CargoYaAnulado();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new CargoInvalido('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new CargoInvalido('La anulación no puede ser anterior a la fecha del cargo.');
    this.propiedades = { ...this.propiedades, estado: 'anulado', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeCargo> {
    return { ...this.propiedades };
  }
}
