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

export const DESTINOS_QUE_SE_ESCOGEN: Record<Exclude<DestinoDeSalida, 'planilla'>, string> = {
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

/** §20 A-4: la compra con factura pagada con este dinero también sale, para que el conteo no la dé por faltante. */
const COMPRA_CON_FACTURA =
  'regístrela en las facturas de compra y anote aquí, el mismo día, la salida con «Otra cosa»; en el motivo escriba «Pago de la factura [serie y número] de [proveedor]».';

export const TEXTOS_DE_SALIDA = {
  dueno:
    'Si la empresa es una sociedad: el dinero de la sociedad no es del socio. Queda como cuenta por cobrar a su nombre. Si es reparto de utilidades, avise a su contador: paga 5 % de ISR.',
  banco: 'Escriba lo que dice la boleta. Lo que falte sigue guardado y sale en el conteo.',
  gasto: `Si tiene factura, ${COMPRA_CON_FACTURA}`,
  gastoSinLibro: 'Anote aquí lo que se pagó con este dinero.',
};

const SIGUE_PENDIENTE = 'En lo que debe a sus proveedores la factura seguirá pendiente: no la vuelva a pagar.';

/** La ayuda del motivo de «Otra cosa»: cómo anotar el pago de una factura; `undefined` si no hay dónde registrarlas. */
export function ayudaDelMotivoDeOtra({ conLibroDeCompras = false, conCuentasPorPagar = false }): string | undefined {
  if (!conLibroDeCompras && !conCuentasPorPagar) return undefined;
  const como = 'Si paga una factura, escriba «Pago de la factura [serie y número] de [proveedor]».';
  return conCuentasPorPagar ? `${como} ${SIGUE_PENDIENTE}` : como;
}

export const TEXTOS_DE_CONTEO = {
  aCiegas:
    'Cuente el efectivo sin mirar ningún saldo. La aplicación no le dice si cuadra: así el conteo vale. Si se equivoca, cuente otra vez.',
  sinCheques: 'Cuente solo billetes y monedas; los cheques no entran en este conteo.',
  deOtro: 'Lo contó otra persona. El monto lo ve quien ajusta o ve los saldos.',
};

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
      respuesta: `En los dos lados: ${COMPRA_CON_FACTURA}`,
      requiereModulo: 'libro-de-compras',
    },
    {
      pregunta: 'Anoté aquí el pago de una factura y sigue pendiente en lo que debo a proveedores. ¿La pago?',
      respuesta: 'No. Ya se pagó con este dinero: avise a su contador para que la salde.',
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
