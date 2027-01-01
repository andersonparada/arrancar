import type { AyudaDePantalla } from '@/modulos/core/tipos';
import type { DestinoDeSalida, TipoDeAjuste, TipoDeComprobante } from './servicios/tipos-de-dinero-guardado';

export const RUTA_DEL_DINERO_GUARDADO = '/cuentas-por-cobrar/dinero-guardado';

export const PERMISOS_DEL_DINERO = {
  verSalidas: 'cuentas-por-cobrar.salidas-de-valores.ver',
  darSalida: 'cuentas-por-cobrar.salidas-de-valores.crear',
  anularSalida: 'cuentas-por-cobrar.salidas-de-valores.anular',
  verConteos: 'cuentas-por-cobrar.conteos-de-valores.ver',
  contar: 'cuentas-por-cobrar.conteos-de-valores.crear',
  ajustar: 'cuentas-por-cobrar.ajustes-de-conteo.crear',
  anularAjuste: 'cuentas-por-cobrar.ajustes-de-conteo.anular',
  verSaldo: 'cuentas-por-cobrar.reportes-de-cartera.ver',
} as const;

export const VENTANAS_DEL_DINERO = {
  titulo: 'Dinero guardado',
  descripcion: 'El efectivo cobrado sin caja: anote lo que sale y cuéntelo.',
  salida: 'Anotar una salida',
  conteo: 'Contar el dinero',
  ajuste: 'Explicar la diferencia',
  anularSalida: 'Anular la salida',
  anularAjuste: 'Anular el ajuste',
};

export const DESTINOS_QUE_SE_ESCOGEN: Record<Exclude<DestinoDeSalida, 'planilla' | 'proveedor' | 'compra'>, string> = {
  gasto: 'Un gasto',
  dueno: 'Se lo llevó el dueño',
  banco: 'Al banco',
  otro: 'Otra cosa',
};

export const NOMBRES_DE_DESTINO: Record<DestinoDeSalida, string> = {
  gasto: 'Gasto',
  dueno: 'Dueño',
  banco: 'Banco',
  planilla: 'Pago a la gente',
  proveedor: 'Proveedor',
  compra: 'Compra',
  otro: 'Otra salida',
};

export const NOMBRES_DE_COMPROBANTE: Record<TipoDeComprobante, string> = {
  recibo: 'Recibo',
  otro: 'Otro papel',
  ninguno: 'No tengo comprobante',
};

export const NOMBRES_DE_AJUSTE: Record<TipoDeAjuste, string> = {
  faltante: 'Faltante',
  sobrante: 'Sobrante',
  saldo_inicial: 'Saldo inicial',
  dinero_del_dueno: 'Dinero del dueño',
};

/** §20 A-4: sin las deudas con proveedores, la compra con factura pagada con este dinero sale como «Otra cosa». */
const COMPRA_CON_FACTURA =
  'regístrela en las facturas de compra y anote aquí, el mismo día, la salida con «Otra cosa»; en el motivo escriba «Pago de la factura [serie y número] de [proveedor]».';

/** Con las deudas con proveedores (CXC-DG-G), la factura se paga desde ellas y la salida se anota sola. */
const SE_PAGA_DONDE_SE_DEBE =
  'regístrela en las facturas de compra y páguela «con el dinero guardado» desde su contraseña: la salida queda anotada sola, no la anote aquí.';

/** Con «Compras ya pagadas», al anotar la factura como pagada en efectivo la salida nace sola (LC-DP-9). */
const SE_ANOTA_EN_LA_FACTURA =
  'regístrela en las facturas de compra y marque que se pagó con el efectivo de la empresa: la salida queda anotada sola, no la anote aquí.';

const DE_UNA_FACTURA = 'Si es el pago de una factura, anótelo en la factura.';

export interface DondeSeRegistranLasFacturas {
  conLibroDeCompras?: boolean;
  conCuentasPorPagar?: boolean;
  conComprasPagadas?: boolean;
}

export const TEXTOS_DE_SALIDA = {
  dueno:
    'Si la empresa es una sociedad: el dinero de la sociedad no es del socio. Queda como cuenta por cobrar a su nombre. Si es reparto de utilidades, avise a su contador: paga 5 % de ISR.',
  banco: 'Escriba lo que dice la boleta. Lo que falte sigue guardado y sale en el conteo.',
};

/** La ayuda de «Un gasto»: dónde va la compra que tiene factura. */
export function ayudaDelGasto({
  conLibroDeCompras = false,
  conCuentasPorPagar = false,
  conComprasPagadas = false,
}: DondeSeRegistranLasFacturas) {
  if (conComprasPagadas) return `Si tiene factura, ${SE_ANOTA_EN_LA_FACTURA}`;
  if (conCuentasPorPagar) return `Si tiene factura, ${SE_PAGA_DONDE_SE_DEBE}`;
  return conLibroDeCompras ? `Si tiene factura, ${COMPRA_CON_FACTURA}` : 'Anote aquí lo que se pagó con este dinero.';
}

/** La ayuda del motivo de «Otra cosa» sobre las facturas; `undefined` si no hay dónde registrarlas. */
export function ayudaDelMotivoDeOtra({
  conLibroDeCompras = false,
  conCuentasPorPagar = false,
  conComprasPagadas = false,
}: DondeSeRegistranLasFacturas): string | undefined {
  if (conComprasPagadas) return DE_UNA_FACTURA;
  if (conCuentasPorPagar) return 'El pago de una factura no se anota aquí: hágalo desde lo que debe a sus proveedores.';
  if (!conLibroDeCompras) return undefined;
  return 'Si paga una factura, escriba «Pago de la factura [serie y número] de [proveedor]».';
}

export const TEXTOS_DE_CONTEO = {
  aCiegas:
    'Cuente el efectivo antes de ver el saldo. Al guardar no se le dice si cuadra; la diferencia la revisa quien tiene permiso.',
  sinCheques: 'Cuente solo billetes y monedas; los cheques no entran en este conteo.',
  deOtro: 'Lo contó otra persona. El monto lo ve quien ajusta o ve los saldos.',
};

/** Lo que conviene preguntarse antes de anotar un faltante, según dónde se anote una compra con factura. */
export function textoAntesDeFaltante({
  conCuentasPorPagar = false,
  conComprasPagadas = false,
}: DondeSeRegistranLasFacturas = {}): string {
  if (!conCuentasPorPagar && !conComprasPagadas) return TEXTOS_DE_AJUSTE.antesDeFaltante;
  const factura = conComprasPagadas
    ? 'Si fue una compra con factura, anótela como pagada en efectivo'
    : 'La factura páguela «con el dinero guardado» desde su contraseña';
  return `¿Lo tomó el dueño, pagó una compra con factura o fue un gasto que no se anotó? ${factura}; lo demás regístrelo como salida. No lo ajuste.`;
}

export const TEXTOS_DE_AJUSTE = {
  antesDeFaltante:
    '¿Lo tomó el dueño o fue un gasto que no se anotó? Regístrelo como salida, tenga o no factura, y no lo ajuste.',
  faltante:
    'Anótelo solo si es una pérdida de la empresa. Si alguien lo va a reponer, o todavía lo está averiguando, no lo ajuste: seguirá a la vista en cada conteo.',
  perdida: 'Esta pérdida normalmente no es deducible. Si fue robo, guarde la denuncia y las pruebas presentadas.',
  antesDeSobrante: '¿Lo puso el dueño, o es una venta que no se anotó?',
  sobrante: '¿Es una venta o un cobro que no se anotó? Si lo es, regístrelo y no lo ajuste.',
  dineroDelDueno: 'El dueño puso dinero suyo en lo guardado. No es un ingreso.',
  saldoInicial: 'Es el dinero que ya había antes de empezar a anotar. Vale en el primer conteo.',
  esperadoNegativo:
    'Salió más dinero del que había anotado. ¿Falta anotar una venta o un cobro? Anótelo primero y cuente de nuevo.',
  anuladoYa: 'El ajuste de este conteo se anuló. Para explicarlo, cuente de nuevo.',
};

export const AYUDA_DEL_DINERO_GUARDADO: AyudaDePantalla = {
  para: 'Aquí se lleva el efectivo que se cobró sin caja y todavía está guardado: cada vez que sale se anota, y de vez en cuando se cuenta.',
  pasos: [
    'Cuando saque dinero, pulse «Anotar una salida», diga a dónde fue, cuánto y a quién se le dio.',
    'Para revisar que esté completo, pulse «Contar el dinero» y escriba cuántos billetes y monedas hay.',
    'Si el conteo no cuadra, otra persona con permiso pulsa «Explicar la diferencia».',
    'Antes del primer conteo anote las ventas, los gastos y los depósitos atrasados.',
  ],
  preguntas: [
    {
      pregunta: 'Pagué con este dinero una compra con factura. ¿Dónde la anoto?',
      respuesta: `Si ahí lleva lo que debe a sus proveedores, ${SE_PAGA_DONDE_SE_DEBE} Si no lo lleva, ${COMPRA_CON_FACTURA}`,
      requiereModulo: 'libro-de-compras',
    },
    {
      pregunta: 'Anoté aquí el pago de una factura y sigue pendiente en lo que debo a proveedores. ¿Qué hago?',
      respuesta:
        'Anule esa salida y páguela «con el dinero guardado», con fecha de hoy. Si su contador ya hizo la partida a mano, avísele para que la reverse.',
      requiereModulo: 'cuentas-por-pagar',
    },
    {
      pregunta: '¿Por qué no veo cuánto debería haber antes de contar?',
      respuesta: 'Para que el conteo diga lo que de verdad hay. Lo esperado lo ve quien ajusta o ve los saldos.',
    },
    {
      pregunta: 'Anoté mal una salida o un ajuste. ¿Cómo lo corrijo?',
      respuesta: 'Anúlelo y anótelo de nuevo. Nada se borra: queda con su motivo.',
    },
    {
      pregunta: 'Llevé el dinero al banco. ¿Dónde lo anoto?',
      respuesta: 'En Cobros, con «Depositar efectivo».',
      requiereModulo: 'bancos',
    },
  ],
};

/** Con «Compras ya pagadas», las respuestas sobre facturas mandan a la factura. */
const RESPUESTAS_CON_COMPRAS_PAGADAS: Record<string, string> = {
  'libro-de-compras': `Primero ${SE_ANOTA_EN_LA_FACTURA} Si ya la había anotado aquí, anule esa salida y use «Corregir el pago» en la factura.`,
};

/**
 * La ayuda de la pantalla. Con las compras anotadas en el libro («Compras ya pagadas») no se paga desde las deudas con
 * proveedores: la factura se anota pagada y la salida nace sola.
 */
export function ayudaDelDineroGuardado(conComprasPagadas: boolean): AyudaDePantalla {
  if (!conComprasPagadas) return AYUDA_DEL_DINERO_GUARDADO;
  const preguntas = AYUDA_DEL_DINERO_GUARDADO.preguntas
    ?.filter((pregunta) => pregunta.requiereModulo !== 'cuentas-por-pagar')
    .map((pregunta) => ({
      ...pregunta,
      respuesta: RESPUESTAS_CON_COMPRAS_PAGADAS[String(pregunta.requiereModulo)] ?? pregunta.respuesta,
    }));
  return { ...AYUDA_DEL_DINERO_GUARDADO, preguntas };
}
