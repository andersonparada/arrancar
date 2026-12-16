import { Entidad } from '../../core/compartido/dominio/entidad.js';
import type { Identificador } from '../../core/compartido/dominio/identificador.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { exigirCosechaValida, type DatosDeCosecha } from './datos-de-cosecha.js';
import { CosechaInvalida, CosechaYaAnulada } from './errores-de-cosechas.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type CosechaId = Identificador<'Cosecha'>;
export type EstadoDeCosecha = 'vigente' | 'anulada';

export interface AnulacionDeCosecha {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeCosecha extends DatosDeCosecha {
  id: CosechaId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
  /** Lo que entró a bodega por todos los renglones, en centavos: costo provisional, o valor de referencia en formación. */
  costoTotalCentavos: number;
  estado: EstadoDeCosecha;
  anulacion: AnulacionDeCosecha | null;
}

/** Quién es la cosecha: su id (el mismo que Inventarios guarda como origen), la empresa, el año y el número. */
export interface IdentidadDeCosecha {
  id: CosechaId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
}

/**
 * Lo que entró a la bodega de un ciclo (`diseno-cultivos.md` §5.13): su costo es el provisional que calculó el dominio
 * y que Inventarios guardó fijo. Una vez registrada solo se anula.
 */
export class Cosecha extends Entidad<CosechaId> {
  private constructor(private propiedades: PropiedadesDeCosecha) {
    super(propiedades.id);
  }

  /**
   * Suma el costo de los renglones y valida las reglas.
   * @throws CosechaInvalida si los datos no cumplen las reglas o el costo es demasiado grande.
   */
  static registrar(identidad: IdentidadDeCosecha, datos: DatosDeCosecha): Cosecha {
    exigirCosechaValida(datos);
    const costoTotalCentavos = datos.renglones.reduce((suma, renglon) => suma + renglon.costoCentavos, 0);
    if (costoTotalCentavos > MAXIMO_EN_CENTAVOS)
      throw new CosechaInvalida('El costo de la cosecha es demasiado grande.');
    return new Cosecha({ ...datos, ...identidad, costoTotalCentavos, estado: 'vigente', anulacion: null });
  }

  static reconstruir(propiedades: PropiedadesDeCosecha): Cosecha {
    return new Cosecha(propiedades);
  }

  get costoTotalCentavos(): number {
    return this.propiedades.costoTotalCentavos;
  }

  /**
   * @throws CosechaYaAnulada si ya estaba anulada.
   * @throws CosechaInvalida si falta el motivo, es muy largo o la fecha es anterior a la cosecha.
   */
  anular(anulacion: AnulacionDeCosecha): void {
    if (this.propiedades.estado === 'anulada') throw new CosechaYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new CosechaInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new CosechaInvalida('La anulación no puede ser anterior a la fecha de la cosecha.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeCosecha> {
    return { ...this.propiedades };
  }
}
