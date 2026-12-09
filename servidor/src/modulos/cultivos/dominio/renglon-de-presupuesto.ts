import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { aCentavos } from '../../core/compartido/dominio/centavos.js';
import { RenglonDePresupuestoInvalido } from './errores-de-ciclos.js';

export type RenglonDePresupuestoId = Identificador<'RenglonDePresupuesto'>;

/** Lo que el usuario escribe de un renglón del presupuesto (`diseno-cultivos.md` §5.8). */
export interface DatosDeRenglon {
  rubroId: string;
  tipoDeLaborId: string | null;
  articuloId: string | null;
  concepto: string;
  /** Primer día del mes: `AAAA-MM-01`. */
  mes: string;
  cantidad: string | null;
  unidad: string | null;
  costoUnitario: string | null;
  /** En quetzales con dos decimales; si hay cantidad y costo unitario, se calcula y se ignora lo escrito. */
  monto: string | null;
}

export interface PropiedadesDeRenglon extends Omit<DatosDeRenglon, 'monto'> {
  id: RenglonDePresupuestoId;
  empresaId: Identificador<'Empresa'>;
  cicloId: string;
  localidadId: string;
  /** Centavos enteros. */
  montoCentavos: number;
}

const FORMA_DE_MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const FORMA_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;
const FORMA_DE_COSTO = /^\d{1,9}(\.\d{1,6})?$/;
const FORMA_DE_MES = /^\d{4}-(0[1-9]|1[0-2])-01$/;

/** Un decimal escrito como texto en enteros a la escala dada: `("2.5", 4)` → `25000n`. */
function aEscala(texto: string, decimales: number): bigint {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(decimales, '0'));
}

/** cantidad (4 decimales) por costo unitario (6 decimales), en centavos, redondeado como `round(x, 2)` de PostgreSQL. */
export function montoDeCantidadYCosto(cantidad: string, costoUnitario: string): number {
  const producto = aEscala(cantidad, 4) * aEscala(costoUnitario, 6);
  const divisor = 10n ** 8n;
  return Number((producto * 2n + divisor) / (divisor * 2n));
}

function exigirTexto(texto: string, campo: string, maximo: number): string {
  const limpio = texto.trim();
  if (!limpio || limpio.length > maximo)
    throw new RenglonDePresupuestoInvalido(`"${campo}" lleva de 1 a ${maximo} caracteres.`);
  return limpio;
}

function exigirForma(texto: string | null, forma: RegExp, mensaje: string): void {
  if (texto !== null && (!forma.test(texto) || Number(texto) < 0)) throw new RenglonDePresupuestoInvalido(mensaje);
}

/** numeric(14,2): hasta 12 enteros. */
const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

function exigirQueCaiga(centavos: number): number {
  if (centavos > MAXIMO_EN_CENTAVOS)
    throw new RenglonDePresupuestoInvalido('La cantidad por el costo unitario pasa del monto máximo permitido.');
  return centavos;
}

/** El monto en centavos: calculado si hay cantidad y costo unitario; si no, el escrito. */
function montoEnCentavos(datos: DatosDeRenglon): number {
  if (datos.cantidad !== null && datos.costoUnitario !== null)
    return exigirQueCaiga(montoDeCantidadYCosto(datos.cantidad, datos.costoUnitario));
  if (datos.monto === null)
    throw new RenglonDePresupuestoInvalido('Escriba el monto, o la cantidad y el costo unitario.');
  return aCentavos(datos.monto);
}

/** @throws RenglonDePresupuestoInvalido si algún dato no cumple las reglas. */
export function validarRenglon(datos: DatosDeRenglon): { datos: DatosDeRenglon; montoCentavos: number } {
  if (!FORMA_DE_MES.test(datos.mes)) throw new RenglonDePresupuestoInvalido('El mes debe ser el primer día de un mes.');
  exigirForma(datos.monto, FORMA_DE_MONTO, 'El monto va con hasta dos decimales y no es negativo.');
  exigirForma(datos.cantidad, FORMA_DE_CANTIDAD, 'La cantidad va con hasta cuatro decimales.');
  exigirForma(datos.costoUnitario, FORMA_DE_COSTO, 'El costo unitario va con hasta seis decimales.');
  if (datos.cantidad !== null && Number(datos.cantidad) === 0)
    throw new RenglonDePresupuestoInvalido('La cantidad debe ser mayor que cero.');
  const unidad = datos.unidad === null ? null : exigirTexto(datos.unidad, 'Unidad', 20);
  const limpio = { ...datos, concepto: exigirTexto(datos.concepto, 'Concepto', 120), unidad };
  return { datos: limpio, montoCentavos: montoEnCentavos(limpio) };
}

/** Renglón del presupuesto de un ciclo: lo planeado por rubro, mes y concepto. */
/** A quién pertenece el renglón nuevo: la empresa, el ciclo y su localidad. */
export interface ContextoDeRenglon {
  empresaId: Identificador<'Empresa'>;
  cicloId: string;
  localidadId: string;
}

export class RenglonDePresupuesto extends Entidad<RenglonDePresupuestoId> {
  private constructor(private propiedades: PropiedadesDeRenglon) {
    super(propiedades.id);
  }

  static crear(contexto: ContextoDeRenglon, datos: DatosDeRenglon): RenglonDePresupuesto {
    const { datos: validos, montoCentavos } = validarRenglon(datos);
    const { monto: _monto, ...campos } = validos;
    return new RenglonDePresupuesto({ ...campos, ...contexto, id: Identificador.nuevo(), montoCentavos });
  }

  static reconstruir(propiedades: PropiedadesDeRenglon): RenglonDePresupuesto {
    return new RenglonDePresupuesto(propiedades);
  }

  cambiarDatos(datos: DatosDeRenglon): void {
    const { datos: validos, montoCentavos } = validarRenglon(datos);
    const { monto: _monto, ...campos } = validos;
    this.propiedades = { ...this.propiedades, ...campos, montoCentavos };
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeRenglon> {
    return { ...this.propiedades };
  }
}
