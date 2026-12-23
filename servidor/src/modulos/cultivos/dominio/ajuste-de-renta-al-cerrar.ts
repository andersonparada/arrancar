import {
  AjusteDeRentaInvalido,
  RentaSinRubroParaAjustar,
  RentaSinValorParaAjustar,
} from './errores-de-ajuste-de-renta.js';
import type { PrecioPropuesto } from './precio-propuesto-de-renta.js';
import type { EstadoDelArticulo } from './reglas-de-articulo-de-renta.js';
import type { CuentaConDiferencia } from './reglas-de-renta-al-cerrar.js';
import { aTexto } from './reglas-de-renta-por-cosecha.js';
import { cantidadEnDiezmilesimas } from './renta-en-especie.js';

/** Un contrato en porcentaje del ciclo con lo que hace falta para ajustar su renta. */
export interface CuentaParaAjustar {
  cuenta: CuentaConDiferencia;
  numeroDeContrato: number;
  /** El nombre del arrendante del contrato. */
  arrendante: string;
  articuloId: string;
  articuloNombre: string;
  /** La unidad base del artículo, para decir «3 quintal de maíz». */
  unidad: string;
  /** El mes (primer día) del último devengo del contrato en el ciclo; nulo si no tiene devengos. */
  mesDelUltimoDevengo: string | null;
  /** El rubro del último devengo o «Arrendamiento»; nulo si no hay ninguno de los dos. */
  rubroId: string | null;
  /** Lo devengado en el ciclo, en centavos. */
  devengadoEnCentavos: number;
  /** El valor unitario del último devengo del contrato en el ciclo (hasta 6 decimales); nulo si no tiene devengos. */
  ultimoValorUnitario: string | null;
  /** El precio de referencia del catálogo para el artículo; nulo si no tiene. */
  valorDeCatalogo: string | null;
  /** El precio que se propone y que se registra si quien cierra no anota otro (`precioPropuestoDeRenta`). */
  precioSugerido?: PrecioPropuesto | null;
  /** Si el artículo no es el pactado y devengarlo pide confirmarlo o la empresa no lo permite; nulo si no hay objeción. */
  articuloDistinto: ArticuloPorResolver | null;
}

export type ArticuloPorResolver = Extract<EstadoDelArticulo, 'por_confirmar' | 'bloqueado'>;

/** Lo que quien cierra pide cambiar de un ajuste propuesto. */
export interface PedidoDeAjuste {
  contratoId: string;
  /** Una cantidad menor a la propuesta, hasta cero (solo para lo que falta devengar); pide `motivo`. */
  cantidad?: string | undefined;
  /** El valor de mercado a la fecha del cierre, si no se quiere el del último devengo. */
  valorUnitario?: string | undefined;
  motivo?: string | undefined;
  /** Confirma que el producto, distinto del pactado, es el que se entrega. */
  confirmarArticuloDistinto?: boolean | undefined;
}

/** El devengo de ajuste de un contrato: con signo, positivo suma renta al ciclo y negativo la revierte. */
export interface AjusteDeRentaPropuesto {
  contratoId: string;
  numeroDeContrato: number;
  arrendante: string;
  articuloId: string;
  articuloNombre: string;
  unidad: string;
  mesDelUltimoDevengo: string | null;
  /** El porcentaje de la cosecha que paga el contrato. */
  porcentaje: string;
  /** Con qué precio valuar lo que falta; lo pone quien prepara el cierre (solo en lo que se devenga). */
  precioPropuesto: PrecioPropuesto | null;
  rubroId: string;
  sentido: 'devengar' | 'revertir';
  /** Con signo, cuatro decimales. */
  cantidad: string;
  cantidadPropuesta: string;
  valorUnitario: string;
  montoCentavos: number;
  motivo: string | null;
  /** Lo que falta resolver del artículo para poder cerrar; nulo si no falta nada. */
  articuloDistinto: ArticuloPorResolver | null;
}

const MILLONESIMAS = 6;
const FORMA_DEL_VALOR = /^\d{1,9}(\.\d{1,6})?$/;

function valorEnMillonesimas(texto: string): bigint {
  if (!FORMA_DEL_VALOR.test(texto))
    throw new AjusteDeRentaInvalido('El valor unitario debe ser un número mayor que cero.');
  const [enteros = '0', decimales = ''] = texto.split('.');
  return BigInt(enteros + decimales.padEnd(MILLONESIMAS, '0'));
}

/** El valor con seis decimales; solo la baja a cero guarda cero, el resto no baja de una millonésima. */
function textoDelValor(millonesimas: bigint, { permitirCero = false } = {}): string {
  const valor = millonesimas < 1n && !permitirCero ? 1n : millonesimas;
  return `${valor / 1_000_000n}.${String(valor % 1_000_000n).padStart(MILLONESIMAS, '0')}`;
}

const conSigno = (cantidad: bigint): string => (cantidad < 0n ? `-${aTexto(-cantidad)}` : aTexto(cantidad));
const dividirRedondeando = (numerador: bigint, divisor: bigint): bigint => (numerador * 2n + divisor) / (divisor * 2n);

/** Lo devengado de más se revierte al valor promedio de lo devengado, para deshacer exactamente lo que se cargó. */
function reversion(entrada: CuentaParaAjustar): AjusteDeRentaPropuesto | null {
  const { cuenta, devengadoEnCentavos } = entrada;
  const sobra = -cuenta.diferenciaEnDiezmilesimas;
  const devengado = cantidadEnDiezmilesimas(cuenta.devengado);
  const monto = dividirRedondeando(sobra * BigInt(devengadoEnCentavos), devengado);
  if (monto === 0n) return null;
  const promedio = dividirRedondeando(BigInt(devengadoEnCentavos) * 100_000_000n, devengado);
  return {
    ...datosComunes(entrada),
    ...{ sentido: 'revertir', cantidad: conSigno(-sobra), cantidadPropuesta: conSigno(-sobra) },
    ...{ valorUnitario: textoDelValor(promedio), montoCentavos: -Number(monto), motivo: null },
  };
}

function datosComunes(entrada: CuentaParaAjustar) {
  const { cuenta, numeroDeContrato, articuloId, rubroId, arrendante } = entrada;
  if (rubroId === null) throw new RentaSinRubroParaAjustar({ contratoId: cuenta.contratoId, numero: numeroDeContrato });
  const { articuloNombre, unidad, mesDelUltimoDevengo } = entrada;
  return {
    ...{ contratoId: cuenta.contratoId, numeroDeContrato, arrendante, articuloId, rubroId },
    ...{ articuloNombre, unidad, mesDelUltimoDevengo, precioPropuesto: null, porcentaje: cuenta.porcentaje },
    articuloDistinto: null,
  };
}

/** El motivo de bajar la renta: de 1 a 300 caracteres. */
function motivoDeBajar(pedido: PedidoDeAjuste): string {
  const motivo = pedido.motivo?.trim() ?? '';
  if (motivo === '' || motivo.length > 300)
    throw new AjusteDeRentaInvalido('Explique en 1 a 300 caracteres por qué baja la renta.');
  return motivo;
}

/** La cantidad que se devenga: lo que falta, o menos si quien cierra la baja con su motivo. */
function cantidadADevengar(
  faltante: bigint,
  pedido: PedidoDeAjuste | undefined,
): { cantidad: bigint; motivo: string | null } {
  if (pedido?.cantidad === undefined) return { cantidad: faltante, motivo: null };
  const cantidad = cantidadEnDiezmilesimas(pedido.cantidad);
  if (cantidad < 0n || cantidad > faltante)
    throw new AjusteDeRentaInvalido(`La renta por anotar va de 0 a ${aTexto(faltante)}: no puede pasar del tope.`);
  return { cantidad, motivo: cantidad === faltante ? null : motivoDeBajar(pedido) };
}

/** El que anota quien cierra; si no, el propuesto, el mismo que ve en pantalla. */
const textoDelPedido = (entrada: CuentaParaAjustar, pedido: PedidoDeAjuste | undefined) =>
  pedido?.valorUnitario ?? entrada.precioSugerido?.valor ?? entrada.ultimoValorUnitario ?? entrada.valorDeCatalogo;

function valorDelAjuste(entrada: CuentaParaAjustar, pedido: PedidoDeAjuste | undefined): bigint {
  const texto = textoDelPedido(entrada, pedido);
  if (texto === null || texto === undefined)
    throw new RentaSinValorParaAjustar({
      ...{ contratoId: entrada.cuenta.contratoId, numero: entrada.numeroDeContrato },
      ...{ articuloId: entrada.articuloId, articuloNombre: entrada.articuloNombre, unidad: entrada.unidad },
    });
  return valorEnMillonesimas(texto);
}

/** Confirmado deja de estar pendiente; bloqueado no se confirma, y lo bajado a cero no entrega nada. */
function articuloSinResolver(
  estado: ArticuloPorResolver | null,
  { cantidad, confirmado }: { cantidad: bigint; confirmado: boolean },
): ArticuloPorResolver | null {
  if (cantidad === 0n || (estado === 'por_confirmar' && confirmado)) return null;
  return estado;
}

/** Lo que falta de renta se devenga al valor de mercado del cierre (el pedido o, si no se anota, el propuesto). */
function devengo(entrada: CuentaParaAjustar, pedido: PedidoDeAjuste | undefined): AjusteDeRentaPropuesto | null {
  const faltante = entrada.cuenta.diferenciaEnDiezmilesimas;
  const { cantidad, motivo } = cantidadADevengar(faltante, pedido);
  // Al bajar la renta a cero el valor no pesa: se guarda cero, no una cifra inventada.
  const valor = cantidad === 0n ? 0n : valorDelAjuste(entrada, pedido);
  const monto = dividirRedondeando(cantidad * valor, 100_000_000n);
  if (monto === 0n && cantidad !== 0n) return null;
  return {
    ...datosComunes(entrada),
    ...{ sentido: 'devengar', cantidad: conSigno(cantidad), cantidadPropuesta: conSigno(faltante) },
    ...{ valorUnitario: textoDelValor(valor, { permitirCero: cantidad === 0n }), montoCentavos: Number(monto), motivo },
    articuloDistinto: articuloSinResolver(entrada.articuloDistinto, {
      cantidad,
      confirmado: pedido?.confirmarArticuloDistinto === true,
    }),
  };
}

/**
 * Los devengos de ajuste que lleva el cierre (`diseno-cultivos.md` §5.11, regla 3): por cada contrato en porcentaje, el
 * tope (% × lo cosechado en sus parcelas, cero sin cosecha) menos lo devengado. Lo que sobra se revierte; lo que falta se
 * devenga entero, o menos (hasta cero) si quien cierra lo baja con motivo; la baja a cero queda anotada con monto cero. Los contratos sin diferencia no llevan ajuste.
 * @throws AjusteDeRentaInvalido si un pedido no es de un contrato que falta o pasa de lo propuesto.
 * @throws RentaSinValorParaAjustar si falta el valor con que devengar.
 */
export function ajustesDeRenta(
  cuentas: readonly CuentaParaAjustar[],
  pedidos: readonly PedidoDeAjuste[],
): AjusteDeRentaPropuesto[] {
  const conocidos = new Set(
    cuentas.filter((c) => c.cuenta.diferenciaEnDiezmilesimas > 0n).map((c) => c.cuenta.contratoId),
  );
  const ajeno = pedidos.find((pedido) => !conocidos.has(pedido.contratoId));
  if (ajeno) throw new AjusteDeRentaInvalido('Ese contrato no tiene renta por anotar en este ciclo.');
  return cuentas.flatMap((entrada) => {
    const diferencia = entrada.cuenta.diferenciaEnDiezmilesimas;
    if (diferencia === 0n) return [];
    const ajuste =
      diferencia < 0n
        ? reversion(entrada)
        : devengo(
            entrada,
            pedidos.find((p) => p.contratoId === entrada.cuenta.contratoId),
          );
    return ajuste ? [ajuste] : [];
  });
}
