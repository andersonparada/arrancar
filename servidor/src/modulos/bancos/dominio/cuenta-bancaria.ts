import { DatoInvalido, ReglaDeNegocioInfringida } from '../../core/compartido/dominio/errores.js';
import { Entidad } from '../../core/compartido/dominio/entidad.js';
import { Identificador } from '../../core/compartido/dominio/identificador.js';
import {
  datosDeTarjetaValidos,
  exigirQueNoSeaElNumeroDeTarjeta,
  TIPO_TARJETA,
  type DatosDeTarjeta,
  type TipoDeCuenta,
} from './datos-de-tarjeta.js';
import { MONEDA_BASE } from '../../core/monedas/dominio/moneda.js';
import { normalizarNumeroDeCuenta } from './numero-de-cuenta.js';

export type CuentaBancariaId = Identificador<'CuentaBancaria'>;

/** Lo que el usuario puede escribir de una cuenta bancaria; los datos de tarjeta solo van en una tarjeta de crédito. */
export type DatosDeCuentaBancaria = {
  nombre: string;
  bancoId: string;
  numero: string;
  tipo: TipoDeCuenta;
  observaciones: string | null;
  activo: boolean;
  /** La moneda de la cuenta (código ISO); sin ella, quetzales. Solo cambia mientras la cuenta no tenga movimientos. */
  moneda?: string;
} & Partial<DatosDeTarjeta>;

export type PropiedadesDeCuentaBancaria = Omit<DatosDeCuentaBancaria, keyof DatosDeTarjeta> &
  DatosDeTarjeta & {
    id: CuentaBancariaId;
    empresaId: Identificador<'Empresa'>;
    moneda: string;
    /** El número sin separadores y en mayúsculas: solo sirve para la unicidad y para comparar. */
    numeroNormalizado: string;
  };

/** Un dato de la cuenta bancaria no cumple sus reglas. */
export class CuentaBancariaInvalido extends DatoInvalido {
  readonly codigo = 'cuenta_bancaria_invalido';
}

/** Ya hay otra cuenta con el mismo número (sin contar guiones ni espacios) en el mismo banco. */
export class NumeroDeCuentaRepetido extends ReglaDeNegocioInfringida {
  readonly codigo = 'numero_de_cuenta_repetido';

  constructor(numero: string) {
    super(`Ya existe la cuenta ${numero} en ese banco.`);
  }
}

/** Recorta el texto y exige que no quede vacío. */
function textoObligatorio(texto: string, campo: string): string {
  const limpio = texto.trim();
  if (!limpio) throw new CuentaBancariaInvalido(`Escriba "${campo}".`);
  return limpio;
}

/** El código de la moneda: tres letras, en mayúsculas; sin dato, el quetzal. */
function monedaValida(moneda: string | undefined): string {
  const codigo = (moneda ?? MONEDA_BASE).trim().toUpperCase();
  if (!/^[A-Z]{3}$/.test(codigo)) throw new CuentaBancariaInvalido('La moneda debe ser un código de tres letras.');
  return codigo;
}

/** Los textos obligatorios no pueden quedar vacíos; el número guarda además su forma normalizada. */
function datosValidos(datos: DatosDeCuentaBancaria): Omit<PropiedadesDeCuentaBancaria, 'id' | 'empresaId'> {
  const numero = textoObligatorio(datos.numero, 'Número de cuenta');
  const numeroNormalizado = normalizarNumeroDeCuenta(numero);
  if (!numeroNormalizado) throw new CuentaBancariaInvalido('El número de cuenta debe tener letras o dígitos.');
  if (datos.tipo === TIPO_TARJETA) exigirQueNoSeaElNumeroDeTarjeta(numero);
  return {
    ...datos,
    moneda: monedaValida(datos.moneda),
    ...datosDeTarjetaValidos(datos.tipo, datos),
    nombre: textoObligatorio(datos.nombre, 'Nombre corto'),
    numero,
    numeroNormalizado,
  };
}

/** Cuenta bancaria de la empresa. Sus reglas van aquí, en el dominio. */
export class CuentaBancaria extends Entidad<CuentaBancariaId> {
  private constructor(private propiedades: PropiedadesDeCuentaBancaria) {
    super(propiedades.id);
  }

  static crear(empresaId: Identificador<'Empresa'>, datos: DatosDeCuentaBancaria): CuentaBancaria {
    return new CuentaBancaria({ ...datosValidos(datos), empresaId, id: Identificador.nuevo() });
  }

  static reconstruir(propiedades: PropiedadesDeCuentaBancaria): CuentaBancaria {
    return new CuentaBancaria(propiedades);
  }

  cambiarDatos(datos: DatosDeCuentaBancaria): void {
    this.propiedades = {
      ...this.propiedades,
      ...datosValidos({ ...datos, moneda: datos.moneda ?? this.propiedades.moneda }),
    };
  }

  get esTarjeta(): boolean {
    return this.propiedades.tipo === TIPO_TARJETA;
  }

  /** Copia de solo lectura de sus propiedades, para guardarla. */
  instantanea(): Readonly<PropiedadesDeCuentaBancaria> {
    return { ...this.propiedades };
  }
}
