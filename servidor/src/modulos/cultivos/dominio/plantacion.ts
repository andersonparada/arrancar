import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { esFechaValida } from './datos-de-ciclo.js';
import { PlantacionFueraDeEstado } from './errores-de-cierres.js';
import { PlantacionInvalida } from './errores-de-ciclos.js';
import { hayParcelasRepetidas, type ParcelaDePlantacion } from './parcelas-de-siembra.js';

export type PlantacionId = Identificador<'Plantacion'>;
export type EstadoDePlantacion = 'en_formacion' | 'en_produccion' | 'retirada' | 'perdida';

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

  /**
   * La formación terminó: la plantación pasa a producción y queda ligada a su activo fijo.
   * @throws PlantacionFueraDeEstado si ya no está en formación.
   * @throws PlantacionInvalida si la fecha no es válida o es anterior a la siembra.
   */
  iniciarProduccion(entrada: { fecha: string; activoFijoId: string }): void {
    if (this.propiedades.estado !== 'en_formacion')
      throw new PlantacionFueraDeEstado('La plantación no está en formación.');
    if (!esFechaValida(entrada.fecha))
      throw new PlantacionInvalida('La fecha de inicio de la producción no es válida.');
    if (entrada.fecha < this.propiedades.fechaDeSiembra)
      throw new PlantacionInvalida('La producción no puede empezar antes de la siembra.');
    this.propiedades = {
      ...this.propiedades,
      estado: 'en_produccion',
      fechaDeInicioDeProduccion: entrada.fecha,
      activoFijoId: entrada.activoFijoId,
    };
  }

  /** @throws PlantacionFueraDeEstado si no está en producción. */
  anularInicioDeProduccion(): void {
    if (this.propiedades.estado !== 'en_produccion')
      throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    this.propiedades = {
      ...this.propiedades,
      estado: 'en_formacion',
      fechaDeInicioDeProduccion: null,
      activoFijoId: null,
    };
  }

  /**
   * Retira la plantación (renovación, zoca, plaga).
   * @throws PlantacionFueraDeEstado si no está en producción.
   * @throws PlantacionInvalida si la fecha no es válida, es anterior al inicio de la producción o falta la causa.
   */
  retirar(entrada: { fecha: string; causa: string }): void {
    const { estado, fechaDeInicioDeProduccion } = this.propiedades;
    if (estado !== 'en_produccion') throw new PlantacionFueraDeEstado('La plantación no está en producción.');
    const causa = entrada.causa.trim();
    if (!causa || causa.length > 300) throw new PlantacionInvalida('La causa del retiro lleva de 1 a 300 caracteres.');
    if (!esFechaValida(entrada.fecha) || entrada.fecha < (fechaDeInicioDeProduccion ?? ''))
      throw new PlantacionInvalida('La fecha del retiro no es válida o es anterior al inicio de la producción.');
    this.propiedades = { ...this.propiedades, estado: 'retirada', fechaDeRetiro: entrada.fecha, causaDeRetiro: causa };
  }

  /**
   * Una plantación en formación que se perdió entera: queda en el estado final `perdida` con la fecha y la causa, y su
   * parcela queda libre.
   * @throws PlantacionFueraDeEstado si no está en formación.
   * @throws PlantacionInvalida si la fecha no es válida o es anterior a la siembra, o falta la causa.
   */
  perderPorCompleto(entrada: { fecha: string; causa: string }): void {
    const { estado, fechaDeSiembra } = this.propiedades;
    if (estado !== 'en_formacion') throw new PlantacionFueraDeEstado('La plantación no está en formación.');
    const causa = entrada.causa.trim();
    if (!causa || causa.length > 300)
      throw new PlantacionInvalida('La causa de la pérdida lleva de 1 a 300 caracteres.');
    if (!esFechaValida(entrada.fecha) || entrada.fecha < fechaDeSiembra)
      throw new PlantacionInvalida('La fecha de la pérdida no es válida o es anterior a la siembra.');
    this.propiedades = { ...this.propiedades, estado: 'perdida', fechaDeRetiro: entrada.fecha, causaDeRetiro: causa };
  }

  /** Deshace la pérdida total (se reabrió el cierre del ciclo de formación): vuelve a estar en formación. */
  deshacerPerdida(): void {
    if (this.propiedades.estado !== 'perdida') throw new PlantacionFueraDeEstado('La plantación no está perdida.');
    this.propiedades = { ...this.propiedades, estado: 'en_formacion', fechaDeRetiro: null, causaDeRetiro: null };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDePlantacion> {
    return { ...this.propiedades };
  }
}
