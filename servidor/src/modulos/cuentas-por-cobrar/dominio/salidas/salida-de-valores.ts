import { laBaseLoGuarda } from '../texto-que-la-base-guarda.js';
import { SalidaInvalida } from './errores-de-salidas.js';
import type { DestinoDeSalida, EstadoDeSalida, TipoDeComprobanteDeSalida } from './tipos-de-salida.js';

/** Una salida del dinero guardado. El dinero va en centavos. */
export interface SalidaDeValores {
  id: string;
  anioDeNumero: number;
  numero: number;
  fecha: string;
  destino: DestinoDeSalida;
  efectivoCentavos: number;
  banco: string | null;
  cuenta: string | null;
  boleta: string | null;
  conceptoId: string | null;
  tipoDeComprobante: TipoDeComprobanteDeSalida | null;
  numeroDeComprobante: string | null;
  pagoDePlanillaId: string | null;
  anticipoDePlanillaId: string | null;
  pagoDeProveedorId: string | null;
  pagoDeCompraId: string | null;
  entregadoA: string;
  motivo: string | null;
  estado: EstadoDeSalida;
}

/** Lo que escribe quien da la salida; los de otro destino se ignoran. */
export interface DatosDeLaSalida {
  destino: DestinoDeSalida;
  efectivoCentavos: number;
  entregadoA: string;
  motivo?: string | undefined;
  banco?: string | undefined;
  cuenta?: string | undefined;
  boleta?: string | undefined;
  conceptoId?: string | undefined;
  tipoDeComprobante?: TipoDeComprobanteDeSalida | undefined;
  numeroDeComprobante?: string | undefined;
  pagoDePlanillaId?: string | undefined;
  anticipoDePlanillaId?: string | undefined;
  pagoDeProveedorId?: string | undefined;
  pagoDeCompraId?: string | undefined;
}

export type ContenidoDeSalida = Omit<SalidaDeValores, 'id' | 'anioDeNumero' | 'numero' | 'fecha' | 'estado'>;

/**
 * PostgreSQL no guarda el carácter nulo ni medio carácter suelto. Se revisa antes de comparar con el saldo: fallar al
 * insertar delataría si el monto cabía, y la orden de Planilla no pasa por el esquema HTTP.
 */
function texto(valor: string | undefined, campo: string): string | null {
  const limpio = valor?.trim() || null;
  if (limpio !== null && (limpio.includes('\u0000') || /\p{Surrogate}/u.test(limpio))) {
    throw new SalidaInvalida(campo, 'Quite los caracteres no válidos.');
  }
  return limpio;
}

function obligatorio(valor: string | undefined, campo: string, mensaje: string): string {
  const limpio = texto(valor, campo);
  if (limpio === null) throw new SalidaInvalida(campo, mensaje);
  return limpio;
}

function datosDeLaBoleta({ destino, banco, cuenta, boleta }: DatosDeLaSalida) {
  if (destino !== 'banco') return { banco: null, cuenta: null, boleta: null };
  const conLetrasONumeros = (valor: string | undefined, campo: string, mensaje: string) => {
    const limpio = obligatorio(valor, campo, mensaje);
    if (!/[A-Za-z0-9]/.test(limpio)) throw new SalidaInvalida(campo, mensaje);
    return limpio;
  };
  return {
    banco: obligatorio(banco, 'banco', 'Escriba el banco.'),
    cuenta: conLetrasONumeros(cuenta, 'cuenta', 'Escriba el número de cuenta de la boleta.'),
    boleta: conLetrasONumeros(boleta, 'boleta', 'Escriba el número de la boleta.'),
  };
}

function datosDelGasto({ destino, conceptoId, tipoDeComprobante, numeroDeComprobante, motivo }: DatosDeLaSalida) {
  if (destino !== 'gasto') return { conceptoId: null, tipoDeComprobante: null, numeroDeComprobante: null };
  const tipo = tipoDeComprobante;
  if (!tipo) throw new SalidaInvalida('tipoDeComprobante', 'Diga qué comprobante tiene.');
  const concepto = obligatorio(conceptoId, 'conceptoId', 'Elija el concepto del gasto.');
  if (tipo === 'ninguno') {
    obligatorio(motivo, 'motivo', 'Sin comprobante, escriba el motivo.');
    return { conceptoId: concepto, tipoDeComprobante: tipo, numeroDeComprobante: null };
  }
  const numero = obligatorio(numeroDeComprobante, 'numeroDeComprobante', 'Escriba el número del comprobante.');
  return { conceptoId: concepto, tipoDeComprobante: tipo, numeroDeComprobante: numero };
}

function pagoDePlanilla(datos: DatosDeLaSalida) {
  if (datos.destino !== 'planilla') return { pagoDePlanillaId: null, anticipoDePlanillaId: null };
  const pagoDePlanillaId = datos.pagoDePlanillaId ?? null;
  const anticipoDePlanillaId = datos.anticipoDePlanillaId ?? null;
  if ((pagoDePlanillaId === null) === (anticipoDePlanillaId === null)) {
    throw new SalidaInvalida('destino', 'La salida de Planilla paga un pago o un anticipo.');
  }
  return { pagoDePlanillaId, anticipoDePlanillaId };
}

function pagoDeProveedor({ destino, pagoDeProveedorId }: DatosDeLaSalida) {
  if (destino !== 'proveedor') return { pagoDeProveedorId: null };
  if (!pagoDeProveedorId) throw new SalidaInvalida('destino', 'La salida a un proveedor paga uno de sus pagos.');
  return { pagoDeProveedorId };
}

function pagoDeCompra({ destino, pagoDeCompraId }: DatosDeLaSalida) {
  if (destino !== 'compra') return { pagoDeCompraId: null };
  if (!pagoDeCompraId) throw new SalidaInvalida('destino', 'La salida de una compra paga uno de sus pagos.');
  return { pagoDeCompraId };
}

/** La orden de otro módulo no pasa por el esquema HTTP. */
function exigirTextosQueSeGuardan(datos: DatosDeLaSalida): void {
  const malo = Object.entries(datos).find(([, valor]) => typeof valor === 'string' && !laBaseLoGuarda(valor));
  if (malo) throw new SalidaInvalida(malo[0], 'Quite los caracteres no válidos.');
}

/**
 * Deja la salida solo con lo de su destino, con los textos recortados.
 * @throws SalidaInvalida
 */
export function contenidoDeLaSalida(datos: DatosDeLaSalida): ContenidoDeSalida {
  const { destino, efectivoCentavos } = datos;
  exigirTextosQueSeGuardan(datos);
  if (efectivoCentavos <= 0) throw new SalidaInvalida('efectivo', 'El efectivo debe ser mayor que cero.');
  const entregadoA = obligatorio(datos.entregadoA, 'entregadoA', 'Escriba a quién se le dio.');
  const motivo =
    destino === 'dueno' || destino === 'otro'
      ? obligatorio(datos.motivo, 'motivo', 'Escriba el motivo.')
      : texto(datos.motivo, 'motivo');
  return {
    ...{ destino, efectivoCentavos, entregadoA, motivo },
    ...datosDeLaBoleta(datos),
    ...datosDelGasto(datos),
    ...pagoDePlanilla(datos),
    ...pagoDeProveedor(datos),
    ...pagoDeCompra(datos),
  };
}

/** `año-correlativo`; solo el correlativo si la empresa no lo reinicia cada año (año 0). */
export const numeroDeSalida = ({ anioDeNumero, numero }: Pick<SalidaDeValores, 'anioDeNumero' | 'numero'>): string =>
  anioDeNumero === 0 ? String(numero) : `${anioDeNumero}-${numero}`;
