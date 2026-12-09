import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esFechaValida } from './datos-de-ciclo.js';
import { PlantacionInvalida } from './errores-de-ciclos.js';
import { hayParcelasRepetidas, type ParcelaDePlantacion } from './parcelas-de-siembra.js';

export type PlantacionId = Identificador<'Plantacion'>;
export type EstadoDePlantacion = 'en_formacion' | 'en_produccion' | 'retirada';

/** Lo que el usuario escribe de una plantación. */
export interface DatosDePlantacion {
  codigo: string;
  localidadId: string;
  cultivoId: string;
  variedadId: string | null;
  fechaDeSiembra: string;
  plantas: number | null;
  distanciamiento: string | null;
  observaciones: string | null;
  parcelas: ParcelaDePlantacion[];
}

/** Lo que una plantación permite cambiar después de creada: los datos descriptivos (las parcelas las lleva su ciclo). */
export type CambiosDePlantacion = Pick<
  DatosDePlantacion,
  'variedadId' | 'plantas' | 'distanciamiento' | 'observaciones'
>;

export interface PropiedadesDePlantacion extends DatosDePlantacion {
  id: PlantacionId;
  empresaId: Identificador<'Empresa'>;
  estado: EstadoDePlantacion;
  fechaDeInicioDeProduccion: string | null;
  activoFijoId: string | null;
  fechaDeRetiro: string | null;
  causaDeRetiro: string | null;
}

const FORMA_DEL_CODIGO = /^[A-Z0-9-]{1,20}$/;

/** Recorta un texto opcional y exige que, si hay, quede entre 1 y `maximo` caracteres. */
function textoOpcional(texto: string | null, campo: string, maximo: number): string | null {
  if (texto === null) return null;
  const limpio = texto.trim();
  if (!limpio || limpio.length > maximo) throw new PlantacionInvalida(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
  return limpio;
}

function exigirParcelas(parcelas: ParcelaDePlantacion[]): void {
  if (parcelas.length === 0) throw new PlantacionInvalida('La plantación necesita al menos una parcela.');
  if (hayParcelasRepetidas(parcelas)) throw new PlantacionInvalida('Una parcela no puede repetirse en la plantación.');
  if (parcelas.some(({ superficieCentesimas }) => !Number.isInteger(superficieCentesimas) || superficieCentesimas <= 0))
    throw new PlantacionInvalida('La superficie de cada parcela debe ser mayor que cero.');
}

/** @throws PlantacionInvalida si algún dato no cumple las reglas; devuelve los textos recortados. */
export function datosValidosDePlantacion(datos: DatosDePlantacion): DatosDePlantacion {
  if (!FORMA_DEL_CODIGO.test(datos.codigo))
    throw new PlantacionInvalida('El código lleva de 1 a 20 letras mayúsculas, números o guiones.');
  if (!esFechaValida(datos.fechaDeSiembra)) throw new PlantacionInvalida('La fecha de siembra no es válida.');
  if (datos.plantas !== null && (!Number.isInteger(datos.plantas) || datos.plantas <= 0))
    throw new PlantacionInvalida('El número de plantas debe ser mayor que cero.');
  exigirParcelas(datos.parcelas);
  return {
    ...datos,
    distanciamiento: textoOpcional(datos.distanciamiento, 'Distanciamiento', 40),
    observaciones: textoOpcional(datos.observaciones, 'Observaciones', 500),
  };
}

/** Plantación de la empresa: un cultivo permanente con su historia. Sus reglas van aquí, en el dominio. */
export class Plantacion extends Entidad<PlantacionId> {
  private constructor(private propiedades: PropiedadesDePlantacion) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDePlantacion): Plantacion {
    return new Plantacion({
      ...datosValidosDePlantacion(datos),
      id: Identificador.nuevo(),
      empresaId,
      estado: 'en_formacion',
      fechaDeInicioDeProduccion: null,
      activoFijoId: null,
      fechaDeRetiro: null,
      causaDeRetiro: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDePlantacion): Plantacion {
    return new Plantacion(propiedades);
  }

  /** Cambia los datos descriptivos; el código, la localidad, el cultivo, la siembra y las parcelas no cambian. */
  cambiarDatos(cambios: CambiosDePlantacion): void {
    const datos = datosValidosDePlantacion({ ...this.propiedades, ...cambios });
    this.propiedades = { ...this.propiedades, ...datos };
  }

  /** Suma una parcela (el Excel de plantaciones trae una por fila). */
  agregarParcela(parcela: ParcelaDePlantacion): void {
    const datos = datosValidosDePlantacion({ ...this.propiedades, parcelas: [...this.propiedades.parcelas, parcela] });
    this.propiedades = { ...this.propiedades, ...datos };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePlantacion> {
    return { ...this.propiedades };
  }
}
