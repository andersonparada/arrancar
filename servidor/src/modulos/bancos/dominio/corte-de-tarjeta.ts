import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import { aCentavos } from './centavos.js';
import { CorteInvalido } from './errores-de-cortes.js';

export type CorteDeTarjetaId = Identificador<'CorteDeTarjeta'>;

/** Lo que se transcribe del estado de cuenta del emisor. */
export interface DatosDeCorte {
  fechaDeCorte: string;
  fechaLimiteDePago: string;
  /** Como lo dice el emisor: positivo = a cargo de la empresa. */
  saldoAlCorte: string;
  pagoMinimo: string | null;
  /** El pago que evita intereses. */
  pagoDeContado: string | null;
  observaciones: string | null;
}

export interface PropiedadesDeCorte extends DatosDeCorte {
  id: CorteDeTarjetaId;
  empresaId: Identificador<'Empresa'>;
  cuentaBancariaId: string;
  archivoId: string | null;
}

const FECHA = /^\d{4}-\d{2}-\d{2}$/;
const DINERO = /^-?\d+(\.\d{1,2})?$/;

function exigirFecha(fecha: string, nombre: string): void {
  const dia = new Date(`${fecha}T00:00:00Z`);
  const existe = FECHA.test(fecha) && !Number.isNaN(dia.getTime()) && dia.toISOString().slice(0, 10) === fecha;
  if (!existe) throw new CorteInvalido(`${nombre} no es una fecha válida.`);
}

function exigirDinero(monto: string | null, { nombre, noNegativo }: { nombre: string; noNegativo: boolean }): void {
  if (monto === null) return;
  if (!DINERO.test(monto)) throw new CorteInvalido(`${nombre} no es un monto válido.`);
  if (noNegativo && aCentavos(monto) < 0) throw new CorteInvalido(`${nombre} no puede ser negativo.`);
}

function datosValidos(datos: DatosDeCorte): DatosDeCorte {
  exigirFecha(datos.fechaDeCorte, 'La fecha de corte');
  exigirFecha(datos.fechaLimiteDePago, 'La fecha límite de pago');
  if (datos.fechaLimiteDePago < datos.fechaDeCorte) {
    throw new CorteInvalido('La fecha límite de pago no puede ser anterior a la fecha de corte.');
  }
  exigirDinero(datos.saldoAlCorte, { nombre: 'El saldo al corte', noNegativo: false });
  exigirDinero(datos.pagoMinimo, { nombre: 'El pago mínimo', noNegativo: true });
  exigirDinero(datos.pagoDeContado, { nombre: 'El pago de contado', noNegativo: true });
  const observaciones = datos.observaciones?.trim() || null;
  if (observaciones !== null && observaciones.length > 500) {
    throw new CorteInvalido('Las observaciones no pueden pasar de 500 caracteres.');
  }
  return { ...datos, observaciones };
}

/**
 * El estado de cuenta de una tarjeta de crédito al cortar: lo que dice el emisor. Registrarlo no exige conciliar; sirve
 * para el aviso de pago y es la base de la conciliación por corte.
 */
export class CorteDeTarjeta extends Entidad<CorteDeTarjetaId> {
  private constructor(private propiedades: PropiedadesDeCorte) {
    super(propiedades.id);
  }

  /** @throws CorteInvalido si alguna fecha o monto no es válido. */
  static crear(empresaId: Identificador<'Empresa'>, cuentaBancariaId: string, datos: DatosDeCorte): CorteDeTarjeta {
    return new CorteDeTarjeta({
      ...datosValidos(datos),
      id: Identificador.nuevo(),
      empresaId,
      cuentaBancariaId,
      archivoId: null,
    });
  }

  static reconstruir(propiedades: PropiedadesDeCorte): CorteDeTarjeta {
    return new CorteDeTarjeta(propiedades);
  }

  /** @throws CorteInvalido */
  corregir(datos: DatosDeCorte): void {
    this.propiedades = { ...this.propiedades, ...datosValidos(datos) };
  }

  /** Si la corrección toca lo que la conciliación ya copió: la fecha del corte o su saldo. */
  cambiaLoConciliable(datos: DatosDeCorte): boolean {
    const { fechaDeCorte, saldoAlCorte } = this.propiedades;
    return datos.fechaDeCorte !== fechaDeCorte || aCentavos(datos.saldoAlCorte) !== aCentavos(saldoAlCorte);
  }

  /** El año y el mes (1 a 12) de la fecha de corte: el periodo de su conciliación. */
  get periodo(): { anio: number; mes: number } {
    const [anio = 0, mes = 0] = this.propiedades.fechaDeCorte.split('-').map(Number);
    return { anio, mes };
  }

  instantanea(): Readonly<PropiedadesDeCorte> {
    return { ...this.propiedades };
  }
}
