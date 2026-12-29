import { aCentavos, deCentavos } from '../../core/compartido/dominio/centavos.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { PresupuestoInvalido } from './errores-de-presupuestos.js';
import { esPrimerDiaDeMes } from './meses.js';

export type RenglonId = Identificador<'RenglonDePresupuesto'>;

export const LARGO_DE_LA_DESCRIPCION = 120;
export const MAXIMO_DE_MESES_PARA_PAGAR = 24;

/** Lo que el usuario escribe de un renglón. */
export interface DatosDeRenglon {
  rubroId: string;
  /** Primer día del mes: `AAAA-MM-01`. */
  mes: string;
  descripcion: string | null;
  cantidad: string | null;
  costoUnitario: string | null;
  /** En quetzales; si hay cantidad y costo unitario, se calcula y se ignora lo escrito. */
  monto: string | null;
  /** Cuántos meses después se paga: para «Dinero por mes». */
  mesesParaPagar: number;
}

export interface PropiedadesDeRenglon extends Omit<DatosDeRenglon, 'monto'> {
  id: RenglonId;
  empresaId: Identificador<'Empresa'>;
  presupuestoId: string;
  /** El monto original, en centavos. */
  montoCentavos: number;
}

const FORMA_DE_MONTO = /^\d{1,12}(\.\d{1,2})?$/;
const FORMA_DE_CANTIDAD = /^\d{1,10}(\.\d{1,4})?$/;
const FORMA_DE_COSTO = /^\d{1,9}(\.\d{1,6})?$/;
/** `numeric(14,2)`. */
export const MAXIMO_EN_CENTAVOS = 99_999_999_999_999;

/** Un decimal escrito como texto, en enteros a la escala dada: `("2.5", 4)` es `25000n`. */
function aEscala(texto: string, decimales: number): bigint {
  const [enteros = '0', fraccion = ''] = texto.split('.');
  return BigInt(enteros + fraccion.padEnd(decimales, '0'));
}

/** Cantidad (4 decimales) por costo (6), en centavos, redondeado como `round(x, 2)` de PostgreSQL. */
function centavosDeCantidadYCosto(cantidad: string, costoUnitario: string): number {
  const producto = aEscala(cantidad, 4) * aEscala(costoUnitario, 6);
  const divisor = 10n ** 8n;
  return Number((producto * 2n + divisor) / (divisor * 2n));
}

function exigirForma(texto: string | null, forma: RegExp, mensaje: string): void {
  if (texto !== null && !forma.test(texto)) throw new PresupuestoInvalido(mensaje);
}

function exigirNumeros({ monto, cantidad, costoUnitario }: DatosDeRenglon): void {
  exigirForma(monto, FORMA_DE_MONTO, 'El monto va con hasta dos decimales y no es negativo.');
  exigirForma(cantidad, FORMA_DE_CANTIDAD, 'La cantidad va con hasta cuatro decimales.');
  exigirForma(costoUnitario, FORMA_DE_COSTO, 'El costo unitario va con hasta seis decimales.');
  if (cantidad !== null && Number(cantidad) === 0)
    throw new PresupuestoInvalido('La cantidad debe ser mayor que cero.');
}

function montoEnCentavos({ monto, cantidad, costoUnitario }: DatosDeRenglon): number {
  if (cantidad !== null && costoUnitario !== null) {
    const centavos = centavosDeCantidadYCosto(cantidad, costoUnitario);
    if (centavos > MAXIMO_EN_CENTAVOS)
      throw new PresupuestoInvalido('La cantidad por el costo unitario pasa del monto máximo permitido.');
    return centavos;
  }
  if (monto === null) throw new PresupuestoInvalido('Escriba el monto, o la cantidad y el costo unitario.');
  return aCentavos(monto);
}

function descripcionLimpia(descripcion: string | null): string | null {
  const limpia = descripcion?.trim() || null;
  if (limpia && limpia.length > LARGO_DE_LA_DESCRIPCION)
    throw new PresupuestoInvalido(`La descripción lleva hasta ${LARGO_DE_LA_DESCRIPCION} caracteres.`);
  return limpia;
}

function renglonValido(datos: DatosDeRenglon): Omit<DatosDeRenglon, 'monto'> & { montoCentavos: number } {
  if (!esPrimerDiaDeMes(datos.mes)) throw new PresupuestoInvalido('El mes debe ser el primer día de un mes.');
  const { mesesParaPagar } = datos;
  if (!Number.isInteger(mesesParaPagar) || mesesParaPagar < 0 || mesesParaPagar > MAXIMO_DE_MESES_PARA_PAGAR)
    throw new PresupuestoInvalido(`Los meses para pagar van de 0 a ${MAXIMO_DE_MESES_PARA_PAGAR}.`);
  exigirNumeros(datos);
  const { monto: _monto, ...campos } = datos;
  return { ...campos, descripcion: descripcionLimpia(datos.descripcion), montoCentavos: montoEnCentavos(datos) };
}

/** Lo planeado de un rubro en un mes. Su monto original no cambia después de aprobar. */
export class Renglon extends Entidad<RenglonId> {
  private constructor(private propiedades: PropiedadesDeRenglon) {
    super(propiedades.id);
  }

  static crear(
    contexto: { empresaId: Identificador<'Empresa'>; presupuestoId: string },
    datos: DatosDeRenglon,
  ): Renglon {
    return new Renglon({ ...renglonValido(datos), ...contexto, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeRenglon): Renglon {
    return new Renglon(propiedades);
  }

  cambiarDatos(datos: DatosDeRenglon): void {
    this.propiedades = { ...this.propiedades, ...renglonValido(datos) };
  }

  /** Los datos con que se copia a otro presupuesto, con lo vigente como monto. */
  datosParaCopiar(vigenteEnCentavos: number): DatosDeRenglon {
    const { id, empresaId, presupuestoId, montoCentavos, ...datos } = this.propiedades;
    const cambio = vigenteEnCentavos !== montoCentavos;
    return {
      ...datos,
      // La cantidad y el costo dejan de cuadrar con un monto que ya se amplió o se redujo.
      cantidad: cambio ? null : datos.cantidad,
      costoUnitario: cambio ? null : datos.costoUnitario,
      monto: deCentavos(vigenteEnCentavos),
    };
  }

  instantanea(): Readonly<PropiedadesDeRenglon> {
    return { ...this.propiedades };
  }
}
