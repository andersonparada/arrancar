import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { TIPOS_DE_PLANILLA_ACTIVOS, type DatosDePlanilla, type EstadoDePlanilla } from './datos-de-planilla.js';
import { PlanillaInvalida, PlanillaNoEditable } from './errores-de-planilla.js';
import { esFechaIso } from './fecha-iso.js';
import { diasDelPeriodo, primerDiaDelMes } from './periodos-de-planilla.js';

export type PlanillaId = Identificador<'Planilla'>;

/** Lo que una planilla guarda: sus datos de creación, su correlativo y el estado con sus totales (en texto, 2 decimales). */
export interface PropiedadesDePlanilla extends DatosDePlanilla {
  id: PlanillaId;
  empresaId: Identificador<'Empresa'>;
  numero: number;
  anio: number;
  estado: EstadoDePlanilla;
  calculadaPor: string | null;
  calculadaEn: Date | null;
  aprobadaPor: string | null;
  aprobadaEn: Date | null;
  motivoBajoMinimo: string | null;
  motivoSinDocumento: string | null;
  aprobadaPorLaMismaPersona: boolean;
  anuladaPor: string | null;
  anuladaEn: Date | null;
  fechaDeAnulacion: string | null;
  motivoDeAnulacion: string | null;
  totalDevengado: string;
  totalDescuentos: string;
  totalNeto: string;
  totalAportes: string;
  totalProvisiones: string;
}

/** Lo que el correlativo asigna al crearla. */
export interface NumeracionDePlanilla {
  numero: number;
  anio: number;
}

const MAXIMO_DE_DIAS_DEL_PERIODO = 31;

/** Revisa fechas reales, el largo del período, el mes de IGSS y la coherencia entre tipo y planilla que complementa. */
function validarDatos(datos: DatosDePlanilla): void {
  const fechas = [datos.desde, datos.hasta, datos.fechaDePago, datos.fechaDeDevengo, datos.mesDeSeguridadSocial];
  if (!fechas.every(esFechaIso)) throw new PlanillaInvalida('Escriba las fechas de la planilla (AAAA-MM-DD).');
  if (datos.hasta < datos.desde) throw new PlanillaInvalida('El período termina antes de empezar.');
  if (diasDelPeriodo(datos) > MAXIMO_DE_DIAS_DEL_PERIODO) {
    throw new PlanillaInvalida('El período de una planilla no pasa de 31 días.');
  }
  if (datos.mesDeSeguridadSocial !== primerDiaDelMes(datos.mesDeSeguridadSocial)) {
    throw new PlanillaInvalida('El mes del IGSS es el primer día del mes al que se declara.');
  }
  if (!(TIPOS_DE_PLANILLA_ACTIVOS as readonly string[]).includes(datos.tipo)) {
    throw new PlanillaInvalida('Ese tipo de planilla todavía no se puede crear.');
  }
  if ((datos.tipo === 'complementaria') !== (datos.complementaA !== null)) {
    throw new PlanillaInvalida(
      'Solo una complementaria indica la planilla que completa, y toda complementaria la indica.',
    );
  }
}

/** Lo que tiene una planilla recién creada: borrador, sin quien calcule, apruebe o anule, y con los totales en cero. */
const ESTADO_INICIAL = {
  estado: 'borrador',
  calculadaPor: null,
  calculadaEn: null,
  aprobadaPor: null,
  aprobadaEn: null,
  motivoBajoMinimo: null,
  motivoSinDocumento: null,
  aprobadaPorLaMismaPersona: false,
  anuladaPor: null,
  anuladaEn: null,
  fechaDeAnulacion: null,
  motivoDeAnulacion: null,
  totalDevengado: '0.00',
  totalDescuentos: '0.00',
  totalNeto: '0.00',
  totalAportes: '0.00',
  totalProvisiones: '0.00',
} as const;

/** Una planilla de un grupo de pago y un período. Sus reglas de creación y de descarte van aquí, en el dominio. */
export class Planilla extends Entidad<PlanillaId> {
  private constructor(private readonly propiedades: PropiedadesDePlanilla) {
    super(propiedades.id);
  }

  /** @throws PlanillaInvalida si las fechas, el tipo o la planilla complementada no cumplen las reglas. */
  static crear(
    empresaId: Identificador<'Empresa'>,
    { datos, numeracion }: { datos: DatosDePlanilla; numeracion: NumeracionDePlanilla },
  ): Planilla {
    validarDatos(datos);
    return new Planilla({ ...datos, ...numeracion, ...ESTADO_INICIAL, id: Identificador.nuevo(), empresaId });
  }

  static reconstruir(propiedades: PropiedadesDePlanilla): Planilla {
    return new Planilla(propiedades);
  }

  /** Solo un borrador se descarta (se borra con su rastro en la auditoría); lo demás se anula. @throws PlanillaNoEditable */
  exigirBorrador(): void {
    if (this.propiedades.estado !== 'borrador') throw new PlanillaNoEditable(this.propiedades.estado);
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePlanilla> {
    return { ...this.propiedades };
  }
}
