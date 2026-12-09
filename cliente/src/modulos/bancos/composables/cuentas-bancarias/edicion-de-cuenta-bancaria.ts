import { numeroONulo, textoDeEdicion, textoONulo } from '@/modulos/core/utilidades/edicion';
import { MONEDA_BASE } from '@/modulos/core/utilidades/opciones-de-moneda';
import { TIPO_TARJETA } from './tarjeta-de-credito';
import type { DatosCuentaBancaria, CuentaBancaria, TipoDeCuenta } from '../../servicios/cuentas-bancarias.api';

export const OPCIONES_DE_TIPO = {
  monetaria: 'Monetaria',
  ahorro: 'De ahorro',
  tarjeta_de_credito: 'Tarjeta de crédito',
};

/** Lo que muestra cada campo de la ventana mientras se edita una cuenta bancaria. */
export interface EdicionDeCuentaBancaria {
  abierta: boolean;
  id: string | null;
  nombre: string;
  bancoId: string | null;
  numero: string;
  tipo: TipoDeCuenta;
  /** Los cinco siguientes solo se usan en una tarjeta de crédito. */
  limiteDeCredito: string | number;
  diaDeCorte: string | number;
  diasParaPagar: string | number;
  ultimos4: string;
  tarjetaPrincipalId: string | null;
  observaciones: string;
  moneda: string;
  /** Tipo con el que se abrió la ventana: una tarjeta que ya lo era conserva su moneda (el campo está oculto). */
  tipoOriginal: TipoDeCuenta | null;
  activo: boolean;
}

const CUENTA_BANCARIA_NUEVO: Omit<EdicionDeCuentaBancaria, 'abierta' | 'id'> = {
  tipoOriginal: null,
  nombre: '',
  bancoId: null,
  numero: '',
  tipo: 'monetaria',
  limiteDeCredito: '',
  diaDeCorte: '',
  diasParaPagar: '',
  ultimos4: '',
  tarjetaPrincipalId: null,
  observaciones: '',
  moneda: MONEDA_BASE,
  activo: true,
};

/** La ventana abierta con los datos de la cuenta bancaria, o vacía si es nuevo. */
export function edicionDe(cuentaBancaria?: CuentaBancaria): EdicionDeCuentaBancaria {
  if (!cuentaBancaria) return { abierta: true, id: null, ...CUENTA_BANCARIA_NUEVO };
  return {
    abierta: true,
    id: cuentaBancaria.id,
    nombre: textoDeEdicion(cuentaBancaria.nombre),
    bancoId: cuentaBancaria.bancoId,
    numero: textoDeEdicion(cuentaBancaria.numero),
    tipo: cuentaBancaria.tipo,
    limiteDeCredito: textoDeEdicion(cuentaBancaria.limiteDeCredito),
    diaDeCorte: textoDeEdicion(cuentaBancaria.diaDeCorte),
    diasParaPagar: textoDeEdicion(cuentaBancaria.diasParaPagar),
    ultimos4: textoDeEdicion(cuentaBancaria.ultimos4),
    tarjetaPrincipalId: cuentaBancaria.tarjetaPrincipalId,
    observaciones: textoDeEdicion(cuentaBancaria.observaciones),
    moneda: cuentaBancaria.moneda,
    tipoOriginal: cuentaBancaria.tipo,
    activo: cuentaBancaria.activo,
  };
}

/** Los datos de tarjeta: solo una tarjeta los manda; en las demás cuentas van vacíos aunque se hayan escrito. */
const datosDeTarjeta = (edicion: EdicionDeCuentaBancaria) =>
  edicion.tipo === TIPO_TARJETA
    ? {
        limiteDeCredito: textoONulo(edicion.limiteDeCredito),
        diaDeCorte: numeroONulo(edicion.diaDeCorte),
        diasParaPagar: numeroONulo(edicion.diasParaPagar),
        ultimos4: textoONulo(edicion.ultimos4),
        tarjetaPrincipalId: edicion.tarjetaPrincipalId,
      }
    : { limiteDeCredito: null, diaDeCorte: null, diasParaPagar: null, ultimos4: null, tarjetaPrincipalId: null };

/** La tarjeta no elige moneda (campo oculto): solo conserva la que ya tenía; si no, va en quetzales, sin valor oculto. */
const monedaDe = (edicion: EdicionDeCuentaBancaria) =>
  edicion.tipo === TIPO_TARJETA && edicion.tipoOriginal !== TIPO_TARJETA ? MONEDA_BASE : edicion.moneda;

/** Lo que se manda al servidor: lo vacío como `null` y los números como números. */
export const datosDeCuentaBancaria = (edicion: EdicionDeCuentaBancaria): DatosCuentaBancaria => ({
  nombre: edicion.nombre,
  bancoId: edicion.bancoId ?? '',
  numero: edicion.numero,
  tipo: edicion.tipo,
  ...datosDeTarjeta(edicion),
  observaciones: textoONulo(edicion.observaciones),
  moneda: monedaDe(edicion),
  activo: edicion.activo,
});
