import { Entidad } from '../../core/compartido/dominio/entidad.js';
import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { exigirPerdidaValida, perdidaSinActa, type DatosDePerdida, type SoporteDePerdida } from './datos-de-perdida.js';
import { ActaDePerdidaAnulada, PerdidaInvalida, PerdidaYaAnulada } from './errores-de-perdidas.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type PerdidaId = Identificador<'Perdida'>;
export type EstadoDePerdida = 'vigente' | 'anulada';

export interface AnulacionDePerdida {
  fecha: string;
  motivo: string;
}

/** El documento escaneado que sostiene la pérdida, con la huella del archivo recibido. */
export interface ActaDePerdida {
  archivoId: string;
  sha256: string;
}

/** Lo que se declara al subir el acta: nulo deja el soporte o la referencia como estaban. */
export interface DeclaracionDeSoporte {
  soporte: SoporteDePerdida | null;
  referencia: string | null;
}

export interface PropiedadesDePerdida extends DatosDePerdida {
  id: PerdidaId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
  estado: EstadoDePerdida;
  anulacion: AnulacionDePerdida | null;
  acta: ActaDePerdida | null;
}

/** Quién es la pérdida: su id, la empresa, el año y el número. */
export interface IdentidadDePerdida {
  id: PerdidaId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
}

/** El mismo soporte, o el informe de un técnico donde no había nada. */
const admiteSinAnular = (actual: SoporteDePerdida, declarado: SoporteDePerdida | null): boolean =>
  !declarado || declarado === actual || (actual === 'ninguno' && declarado === 'informe_tecnico');

/**
 * Lo que se perdió del cultivo en pie (`diseno-cultivos.md` §3.8): sale del ciclo a gasto (`perdidas_agricolas`) y no es
 * costo de la cosecha. Una vez registrada solo se anula; la anulación no borra su soporte ni su acta.
 */
export class Perdida extends Entidad<PerdidaId> {
  private constructor(private propiedades: PropiedadesDePerdida) {
    super(propiedades.id);
  }

  /** @throws PerdidaInvalida o SoporteOtraSinDetalle si los datos no cumplen las reglas. */
  static registrar(identidad: IdentidadDePerdida, datos: DatosDePerdida): Perdida {
    exigirPerdidaValida(datos);
    if (datos.montoCentavos > MAXIMO_EN_CENTAVOS)
      throw new PerdidaInvalida('El monto de la pérdida es demasiado grande.');
    return new Perdida({ ...datos, ...identidad, estado: 'vigente', anulacion: null, acta: null });
  }

  static reconstruir(propiedades: PropiedadesDePerdida): Perdida {
    return new Perdida(propiedades);
  }

  /**
   * @throws PerdidaYaAnulada si ya estaba anulada.
   * @throws PerdidaInvalida si falta el motivo, es muy largo o la fecha es anterior a la pérdida.
   */
  anular(anulacion: AnulacionDePerdida): void {
    if (this.propiedades.estado === 'anulada') throw new PerdidaYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new PerdidaInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new PerdidaInvalida('La anulación no puede ser anterior a la fecha de la pérdida.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  /** @throws ActaDePerdidaAnulada si la pérdida está anulada: no recibe acta. */
  exigirQueAdmitaActa(): void {
    if (this.propiedades.estado === 'anulada') throw new ActaDePerdidaAnulada();
  }

  /**
   * Quien solo registra pérdidas adjunta el primer documento sin cambiar lo que ya se contabilizó: el mismo soporte o el
   * informe de un técnico sobre «ninguno», y la referencia solo si estaba vacía.
   * @returns por qué no puede, o `null` si le basta con registrar.
   */
  impedimentoParaSoloRegistrar(declaracion: DeclaracionDeSoporte): 'acta_ya_adjunta' | 'pide_anular' | null {
    const { acta, soporte, referenciaDelSoporte } = this.propiedades;
    if (acta) return 'acta_ya_adjunta';
    const referenciaAdmitida =
      !referenciaDelSoporte || !declaracion.referencia || declaracion.referencia === referenciaDelSoporte;
    return admiteSinAnular(soporte, declaracion.soporte) && referenciaAdmitida ? null : 'pide_anular';
  }

  /**
   * Pone el acta (la anterior ya no se usa) y, si se declara, el soporte que documenta.
   * @returns si la pérdida pasó de no tener acta a tenerla: su gasto se reclasifica en Contabilidad.
   * @throws ActaDePerdidaAnulada si está anulada.
   * @throws PerdidaInvalida si el soporte declarado dejaría sin acta a una pérdida que la tiene.
   */
  ponerActa(acta: ActaDePerdida, declaracion: DeclaracionDeSoporte): boolean {
    this.exigirQueAdmitaActa();
    const { soporte: anterior, referenciaDelSoporte } = this.propiedades;
    const soporte = declaracion.soporte ?? anterior;
    if (!perdidaSinActa(anterior) && perdidaSinActa(soporte))
      throw new PerdidaInvalida('La pérdida ya tiene acta o denuncia: no se le puede declarar un soporte menor.');
    const referencia = declaracion.referencia ?? referenciaDelSoporte;
    this.propiedades = { ...this.propiedades, acta, soporte, referenciaDelSoporte: referencia };
    return perdidaSinActa(anterior) && !perdidaSinActa(soporte);
  }

  instantanea(): Readonly<PropiedadesDePerdida> {
    return { ...this.propiedades };
  }
}
