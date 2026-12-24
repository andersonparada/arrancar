import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  costoDeLabor,
  factorAplicado,
  repartirEntreTrabajadores,
  type CostoDeJornales,
  type ParametrosDeJornal,
} from './carga-laboral.js';
import { exigirLaborValida, type DatosDeLabor, type DatosDeTrabajador } from './datos-de-labor.js';
import { exigirFecha } from './datos-de-ciclo.js';
import { LaborInvalida, LaborYaAnulada } from './errores-de-labores.js';

/** Lo máximo que cabe en `numeric(14,2)`, en centavos. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

export type LaborId = Identificador<'Labor'>;
export type EstadoDeLabor = 'vigente' | 'anulada';

/** Un trabajador del detalle con lo que le toca de costo y de carga. */
export interface TrabajadorDeLabor extends DatosDeTrabajador, CostoDeJornales {
  factorAplicado: number;
}

export interface AnulacionDeLabor {
  fecha: string;
  motivo: string;
}

export interface PropiedadesDeLabor extends Omit<DatosDeLabor, 'trabajadores'> {
  id: LaborId;
  empresaId: Identificador<'Empresa'>;
  anio: number;
  numero: number;
  costo: CostoDeJornales;
  trabajadores: TrabajadorDeLabor[];
  estado: EstadoDeLabor;
  anulacion: AnulacionDeLabor | null;
  /** La anotó «El día de la cuadrilla» de Planilla: se corrige allí. */
  delDiaDeCuadrilla?: boolean;
}

/** El número consecutivo de la labor y el año al que pertenece. */
export interface NumeroDeLabor {
  anio: number;
  numero: number;
}

/** Lo de la tarifa y los factores de una labor, como los usa el cálculo. */
function parametrosDe(datos: DatosDeLabor): ParametrosDeJornal {
  return {
    tarifaCentavos: datos.tarifaCentavos ?? 0,
    bonificacionCentavos: datos.bonificacionCentavos,
    factorDePrestaciones: datos.factorDePrestaciones,
    factorDeCuotasPatronales: datos.factorDeCuotasPatronales,
  };
}

function detalleCalculado(datos: DatosDeLabor): TrabajadorDeLabor[] {
  const parametros = parametrosDe(datos);
  const partes = repartirEntreTrabajadores(parametros, datos.trabajadores);
  return datos.trabajadores.map((trabajador, indice) => ({
    ...trabajador,
    ...(partes[indice] as CostoDeJornales),
    factorAplicado: factorAplicado(parametros, trabajador.afiliado),
  }));
}

/**
 * La planilla de campo de una jornada: jornales, su costo y la carga laboral sobre el salario sin bonificación
 * (`diseno-cultivos.md` §3.9, §5.9 y §22.1). Una vez registrada solo se anula.
 */
export class Labor extends Entidad<LaborId> {
  private constructor(private propiedades: PropiedadesDeLabor) {
    super(propiedades.id);
  }

  /**
   * Calcula el costo y la carga, reparte el detalle (si lo hay) y valida las reglas.
   * @throws LaborInvalida si los datos no cumplen las reglas.
   */
  static registrar(contexto: { empresaId: Identificador<'Empresa'> } & NumeroDeLabor, datos: DatosDeLabor): Labor {
    const { empresaId, anio, numero } = contexto;
    exigirLaborValida(datos);
    const tarifa = datos.tarifaCentavos ?? 0;
    // La bonificación no puede pasar de la tarifa: lo que sobra no es parte del jornal.
    const bonificacionCentavos = Math.min(datos.bonificacionCentavos, tarifa);
    const ajustados = { ...datos, bonificacionCentavos };
    const costo = costoDeLabor(parametrosDe(ajustados), { medios: datos.medios, mediosConIgss: datos.mediosConIgss });
    if (costo.costoCentavos + costo.prestacionesCentavos + costo.cuotasPatronalesCentavos > MAXIMO_EN_CENTAVOS)
      throw new LaborInvalida('El costo de la labor es demasiado grande.');
    return new Labor({
      ...ajustados,
      id: Identificador.nuevo(),
      empresaId,
      anio,
      numero,
      costo,
      trabajadores: detalleCalculado(ajustados),
      estado: 'vigente',
      anulacion: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeLabor): Labor {
    return new Labor(propiedades);
  }

  get esDelDiaDeCuadrilla(): boolean {
    return this.propiedades.delDiaDeCuadrilla === true;
  }

  /** Lo que el auxiliar del ciclo carga por esta labor: el costo de los jornales y su carga laboral. */
  get totalCentavos(): number {
    const { costo } = this.propiedades;
    return costo.costoCentavos + costo.prestacionesCentavos + costo.cuotasPatronalesCentavos;
  }

  /**
   * @throws LaborYaAnulada si ya estaba anulada.
   * @throws LaborInvalida si falta el motivo o es muy largo.
   */
  anular(anulacion: AnulacionDeLabor): void {
    if (this.propiedades.estado === 'anulada') throw new LaborYaAnulada();
    const motivo = anulacion.motivo.trim();
    if (!motivo || motivo.length > 300)
      throw new LaborInvalida('El motivo de la anulación lleva de 1 a 300 caracteres.');
    exigirFecha(anulacion.fecha, 'Fecha de la anulación');
    if (anulacion.fecha < this.propiedades.fecha)
      throw new LaborInvalida('La anulación no puede ser anterior a la fecha de la labor.');
    this.propiedades = { ...this.propiedades, estado: 'anulada', anulacion: { ...anulacion, motivo } };
  }

  instantanea(): Readonly<PropiedadesDeLabor> {
    return { ...this.propiedades };
  }
}
