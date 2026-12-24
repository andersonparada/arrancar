import { aCentavos } from '@/modulos/core/utilidades/conversion-de-montos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type { ClaseDeRecibo } from '../../servicios/tipos-de-pagos-en-caja';
import type {
  SaldoInicial,
  SolicitudDeSaldoInicial,
  TipoDeSaldoInicial,
} from '../../servicios/tipos-de-saldos-iniciales';
import {
  anticipoInicialVacio,
  camposDeAnticipoInicial,
  datosDeAnticipoInicial,
  erroresDeAnticipoInicial,
  type CamposDeAnticipoInicial,
} from './anticipo-de-saldo-inicial';
import { nombreDelTipo } from '../../textos';

export const NOMBRES_DE_TIPO_INICIAL: Record<TipoDeSaldoInicial, string> = {
  factura: nombreDelTipo('factura'),
  factura_cambiaria: nombreDelTipo('factura_cambiaria'),
  nota_de_abono: nombreDelTipo('nota_de_abono'),
  nota_de_credito: nombreDelTipo('nota_de_credito'),
  nota_de_debito: nombreDelTipo('nota_de_debito'),
  otro_cargo: nombreDelTipo('otro_cargo'),
  saldo_a_favor: 'Saldo a favor (anticipo o pago de más)',
};

export const OPCIONES_DE_TIPO_INICIAL = (Object.keys(NOMBRES_DE_TIPO_INICIAL) as TipoDeSaldoInicial[])
  .map((valor) => ({ valor, texto: NOMBRES_DE_TIPO_INICIAL[valor] }))
  .sort((a, b) => a.texto.localeCompare(b.texto, 'es'));

export const AYUDA_DE_CLASE_DEL_SALDO =
  'Dice a qué ventas se podrá aplicar este dinero. No se imprime recibo: el cliente ya tiene el del sistema anterior.';

export const AYUDA_DE_SALDO_PENDIENTE =
  'Lo que faltaba cobrar (o aplicar) al corte. No reste la retención que el cliente todavía no le ha descontado: se registra al cobrar.';

/** La ayuda que acompaña al tipo elegido, si tiene una. */
export function ayudaDelTipo(tipo: TipoDeSaldoInicial): string | undefined {
  if (tipo === 'otro_cargo') {
    return 'Lo que el cliente debe y no tiene factura, como una venta fiada del cuaderno. Si hay factura, elija Factura.';
  }
  if (tipo === 'nota_de_credito' || tipo === 'nota_de_abono') {
    return 'Si ya acordó con el cliente descontar esta nota de una deuda sin factura antes de la fecha de inicio, cargue las dos ya rebajadas.';
  }
  return undefined;
}

/** Qué es cada tipo en la cartera, para mostrar solo los campos que lleva. */
export const esSaldoAFavorInicial = (tipo: TipoDeSaldoInicial): boolean => tipo === 'saldo_a_favor';
export const esCargoInicial = (tipo: TipoDeSaldoInicial): boolean =>
  ['factura', 'factura_cambiaria', 'nota_de_debito', 'otro_cargo'].includes(tipo);

export interface EdicionDeSaldoInicial extends CamposDeAnticipoInicial {
  id: string | null;
  clienteId: string | null;
  tipo: TipoDeSaldoInicial;
  serie: string;
  numero: string;
  referencia: string;
  fechaEmision: string;
  vencimiento: string;
  total: string;
  saldoPendiente: string;
  contrasenaDelCliente: string;
  fechaDeContrasena: string;
  fechaProbableDePago: string;
  claseDelSaldoAFavor: ClaseDeRecibo | null;
}

export const saldoInicialVacio = (clienteId: string | null = null): EdicionDeSaldoInicial => ({
  id: null,
  clienteId,
  tipo: 'factura',
  serie: '',
  numero: '',
  referencia: '',
  fechaEmision: '',
  vencimiento: '',
  total: '',
  saldoPendiente: '',
  contrasenaDelCliente: '',
  fechaDeContrasena: '',
  fechaProbableDePago: '',
  claseDelSaldoAFavor: null,
  ...anticipoInicialVacio(),
});

const CAMPOS_OPCIONALES = [
  'serie',
  'numero',
  'referencia',
  'vencimiento',
  'contrasenaDelCliente',
  'fechaDeContrasena',
  'fechaProbableDePago',
] as const;

export function edicionDeSaldoInicial(saldo: SaldoInicial): EdicionDeSaldoInicial {
  const { id, clienteId, tipo, fechaEmision, total, saldoPendiente } = saldo;
  const escritos = Object.fromEntries(CAMPOS_OPCIONALES.map((campo) => [campo, saldo[campo] ?? '']));
  return {
    ...saldoInicialVacio(),
    ...escritos,
    ...{ id, clienteId, tipo, fechaEmision, total, saldoPendiente },
    claseDelSaldoAFavor: saldo.claseDelSaldoAFavor,
    ...camposDeAnticipoInicial(saldo),
  };
}

const monto = (texto: string | number): string => String(texto ?? '').trim();
const opcional = <K extends string>(clave: K, valor: string): Partial<Record<K, string>> =>
  valor.trim() ? ({ [clave]: valor.trim() } as Record<K, string>) : {};

function datosDelDocumento(edicion: EdicionDeSaldoInicial) {
  const cargo = esCargoInicial(edicion.tipo);
  return {
    ...opcional('serie', edicion.serie),
    ...opcional('numero', edicion.numero),
    total: monto(edicion.total),
    ...(cargo ? opcional('vencimiento', edicion.vencimiento) : {}),
    ...(cargo ? opcional('contrasenaDelCliente', edicion.contrasenaDelCliente) : {}),
    ...(cargo ? opcional('fechaDeContrasena', edicion.fechaDeContrasena) : {}),
    ...(cargo ? opcional('fechaProbableDePago', edicion.fechaProbableDePago) : {}),
  };
}

/** Lo que se envía: solo los datos que ese tipo lleva. */
export function datosDeSaldoInicial(edicion: EdicionDeSaldoInicial): SolicitudDeSaldoInicial {
  const comunes = {
    clienteId: edicion.clienteId ?? '',
    tipo: edicion.tipo,
    fechaEmision: edicion.fechaEmision,
    saldoPendiente: monto(edicion.saldoPendiente),
    ...opcional('referencia', edicion.referencia),
  };
  if (!esSaldoAFavorInicial(edicion.tipo)) return { ...comunes, ...datosDelDocumento(edicion) };
  const clase = edicion.claseDelSaldoAFavor ? { claseDelSaldoAFavor: edicion.claseDelSaldoAFavor } : {};
  return { ...comunes, ...clase, ...datosDeAnticipoInicial(edicion) };
}

const positivo = (texto: string): boolean => (aCentavos(monto(texto)) ?? 0) > 0;
const AYUDA_DE_MONTO = 'Escriba un monto mayor que cero, con hasta dos decimales.';

function erroresDeMontos(edicion: EdicionDeSaldoInicial): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!positivo(edicion.saldoPendiente)) errores.saldoPendiente = AYUDA_DE_MONTO;
  if (esSaldoAFavorInicial(edicion.tipo)) return errores;
  if (!positivo(edicion.total)) errores.total = AYUDA_DE_MONTO;
  else if ((aCentavos(monto(edicion.saldoPendiente)) ?? 0) > (aCentavos(monto(edicion.total)) ?? 0)) {
    errores.saldoPendiente = 'No puede pasar del total del documento.';
  }
  return errores;
}

function errorDeFecha(fecha: string, fechaDeInicio: string): string | null {
  if (!fecha) return 'Escriba la fecha.';
  return fecha < fechaDeInicio
    ? null
    : `Debe ser anterior al ${formatearFecha(fechaDeInicio)}; lo posterior se registra como venta, documento o cobro.`;
}

/** Lo que falta antes de enviar; las reglas las vuelve a revisar el servidor. */
export function erroresDeSaldoInicial(edicion: EdicionDeSaldoInicial, fechaDeInicio: string): Record<string, string> {
  const errores = erroresDeMontos(edicion);
  if (!edicion.clienteId) errores.clienteId = 'Escoja el cliente.';
  if (!esSaldoAFavorInicial(edicion.tipo) && !edicion.numero.trim()) errores.numero = 'Escriba el número.';
  const fecha = errorDeFecha(edicion.fechaEmision, fechaDeInicio);
  if (fecha) errores.fechaEmision = fecha;
  if (!esSaldoAFavorInicial(edicion.tipo)) return errores;
  if (!edicion.claseDelSaldoAFavor) errores.claseDelSaldoAFavor = 'Diga qué documento entregará por la venta.';
  return { ...errores, ...erroresDeAnticipoInicial(edicion) };
}

/** «Factura A-123», o el nombre del tipo si no lleva número. */
export function tituloDeSaldoInicial({ tipo, serie, numero }: Pick<SaldoInicial, 'tipo' | 'serie' | 'numero'>): string {
  if (esSaldoAFavorInicial(tipo)) return 'Saldo a favor';
  return `${NOMBRES_DE_TIPO_INICIAL[tipo]} ${[serie, numero].filter(Boolean).join('-')}`.trim();
}

export function detallesDeSaldoInicial(saldo: SaldoInicial) {
  const favor = !esCargoInicial(saldo.tipo);
  const detalles = [
    { etiqueta: 'Cliente', valor: saldo.clienteNombre },
    { etiqueta: favor ? 'Fecha' : 'Emisión', valor: formatearFecha(saldo.fechaEmision) },
    { etiqueta: favor ? 'A favor al empezar' : 'Debía al empezar', valor: formatearMonto(saldo.saldoPendiente) },
    { etiqueta: favor ? 'Sin usar hoy' : 'Debe hoy', valor: formatearMonto(saldo.saldoActual) },
  ];
  if (saldo.vencimiento) detalles.push({ etiqueta: 'Vence', valor: formatearFecha(saldo.vencimiento) });
  if (saldo.contrasenaDelCliente) detalles.push({ etiqueta: 'Contraseña', valor: saldo.contrasenaDelCliente });
  if (saldo.referencia) detalles.push({ etiqueta: 'Referencia anterior', valor: saldo.referencia });
  return detalles;
}

/** Lo que se lee antes de confirmar una corrección. */
export function resumenDeCorreccion(edicion: EdicionDeSaldoInicial, cliente: string): string {
  const titulo = tituloDeSaldoInicial({ tipo: edicion.tipo, serie: edicion.serie, numero: edicion.numero });
  return `${titulo} de ${cliente} queda con ${formatearMonto(monto(edicion.saldoPendiente))}. El saldo anterior se anula y queda en la auditoría.`;
}
