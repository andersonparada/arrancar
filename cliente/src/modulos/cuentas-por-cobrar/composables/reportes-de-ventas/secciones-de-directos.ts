import { NOMBRES_DE_MEDIO } from '../../textos-de-cobros';
import type {
  CobradoSinCajaNiBanco,
  CobroDirecto,
  DevolucionDelEfectivo,
  VentaSinCaja,
} from '../../servicios/reportes-de-ventas.api';
import { dinero, fecha, filasDe, texto } from '../reportes-de-cartera/tabla-de-cartera';
import { nombreDelValor } from './nombres-de-valores';
import { seccionDe } from './vista-de-reporte';

type Fecha = (fecha: string) => string;

const medio = (clave: string | null): string | null =>
  clave ? (NOMBRES_DE_MEDIO[clave as keyof typeof NOMBRES_DE_MEDIO] ?? clave) : null;

const nombreDeClases = (clases: CobroDirecto['clases']): string =>
  clases.map((clase) => nombreDelValor('', 'clase', clase)).join(' y ');

const COLUMNAS_DE_COBRO = [
  texto('recibo', 'Recibo'),
  fecha('fecha', 'Fecha'),
  texto('cliente', 'Cliente'),
  texto('medio', 'Medio'),
  texto('cobro', 'Cobró'),
  texto('autorizo', 'Autorizó'),
  texto('vendio', 'Vendió'),
  texto('clase', 'Clase'),
  dinero('monto', 'Monto'),
  texto('baja', 'Anulación o rechazo'),
];

const autorizacionDe = ({ autorizacion }: Pick<CobroDirecto, 'autorizacion'>): string | null =>
  autorizacion && `${autorizacion.autorizadoPor}${autorizacion.autoaprobada ? ' (autoaprobado)' : ''}`;

function anulacionDe({ anulacion }: CobroDirecto, enFecha: Fecha): string | null {
  if (!anulacion) return null;
  const { fecha: cuando, motivo, anuladoPor, autorizadoPor, sinOtraPersona } = anulacion;
  const quien = [
    anuladoPor && `anuló ${anuladoPor}`,
    autorizadoPor && `autorizó ${autorizadoPor}`,
    sinOtraPersona && 'sin otra persona',
  ].filter(Boolean);
  return `${enFecha(cuando)}: ${motivo}${quien.length ? ` (${quien.join(', ')})` : ''}`;
}

function rechazoDe({ rechazo, rechazadoPor }: CobroDirecto, enFecha: Fecha): string | null {
  if (!rechazo) return null;
  const quien = rechazadoPor ? ` (lo registró ${rechazadoPor})` : '';
  return `Cheque rechazado el ${enFecha(rechazo.fecha)}: ${rechazo.motivo}${quien}`;
}

const cobros = (lista: CobroDirecto[], enFecha: Fecha) =>
  filasDe(lista, (c) => ({
    recibo: c.numeroImpreso,
    fecha: c.fecha,
    cliente: c.clienteNombre,
    medio: medio(c.medio),
    cobro: c.registradoPor,
    autorizo: autorizacionDe(c),
    vendio: c.vendedores.join(', '),
    clase: nombreDeClases(c.clases),
    monto: c.monto,
    baja: anulacionDe(c, enFecha) ?? rechazoDe(c, enFecha),
  }));

const COLUMNAS_DE_DEVOLUCION = [
  texto('numero', 'Devolución'),
  fecha('fecha', 'Fecha'),
  texto('cliente', 'Cliente'),
  texto('origen', 'Sale de'),
  texto('clase', 'Clase'),
  texto('medio', 'Medio'),
  texto('motivo', 'Motivo'),
  texto('cobro', 'Cobró'),
  texto('recibio', 'Recibió el dinero'),
  texto('registro', 'Registró'),
  texto('autorizo', 'Autorizó'),
  texto('hoja', 'Hoja firmada'),
  texto('autorizante', 'Sobre quien autorizó'),
  dinero('monto', 'Monto'),
  fecha('anulada', 'Anulada'),
];

function autorizanteDe({ autorizador }: DevolucionDelEfectivo, enFecha: Fecha): string | null {
  if (!autorizador) return null;
  const { usuarioDesde, dadoDeAltaPor, contrasenaPuestaPorOtro } = autorizador;
  return [
    `Usuario desde ${enFecha(usuarioDesde)}`,
    dadoDeAltaPor && `lo dio de alta ${dadoDeAltaPor}`,
    contrasenaPuestaPorOtro && 'otra persona le puso la contraseña en los 30 días anteriores',
  ]
    .filter(Boolean)
    .join('; ');
}

function autorizoDe({ autorizadoPor, autoaprobada, delDueno }: DevolucionDelEfectivo): string | null {
  if (delDueno) return `${autorizadoPor ?? ''} (dueño, sin otra persona)`.trim();
  return autoaprobada ? `${autorizadoPor ?? ''} (autoaprobada)`.trim() : autorizadoPor;
}

const devoluciones = (lista: DevolucionDelEfectivo[], enFecha: Fecha) =>
  filasDe(lista, (d) => ({
    numero: d.anioDeNumero ? `${d.anioDeNumero}-${d.numero}` : String(d.numero),
    fecha: d.fecha,
    cliente: d.clienteNombre,
    origen: `${d.recibo} del ${enFecha(d.fechaDelRecibo)}`,
    clase: nombreDeClases(d.clases),
    medio: [medio(d.medio), d.referencia].filter(Boolean).join(' '),
    motivo: d.motivo,
    cobro: d.cobradoPor,
    recibio: d.recibidoPor,
    registro: d.registradoPor,
    autorizo: autorizoDe(d),
    hoja: d.hojaArchivada ? 'Archivada' : 'Falta',
    autorizante: autorizanteDe(d, enFecha),
    monto: d.monto,
    anulada: d.fechaDeAnulacion,
  }));

const COLUMNAS_DE_CONTADO = [
  texto('numero', 'Venta'),
  fecha('fecha', 'Fecha'),
  texto('cliente', 'Cliente'),
  texto('vendedor', 'Vendedor'),
  texto('medio', 'Medio'),
  texto('autorizo', 'Autorizó'),
  texto('clase', 'Clase'),
  dinero('monto', 'Monto'),
  fecha('anulada', 'Anulada'),
  texto('devueltoA', 'Devuelto a'),
  texto('referencia', 'Referencia de la devolución'),
];

const contado = (ventas: VentaSinCaja[]) =>
  filasDe(ventas, ({ autorizacion, ...v }) => ({
    ...v,
    autorizo: autorizacionDe({ autorizacion }),
    clase: nombreDeClases([v.clase]),
    anulada: v.fechaDeAnulacion,
    devueltoA: v.recibioLaDevolucion,
    referencia: v.referenciaDeDevolucion,
  }));

const COLUMNAS_DE_JUNTOS = [
  fecha('fecha', 'Fecha'),
  texto('cliente', 'Cliente'),
  texto('recibos', 'Recibos'),
  texto('cantidad', 'Cobros'),
  dinero('total', 'Total'),
];

const juntos = (lista: CobradoSinCajaNiBanco['juntosSobreElTope']) =>
  filasDe(lista, (j) => ({
    fecha: j.fecha,
    cliente: j.clienteNombre,
    recibos: j.recibos,
    cantidad: String(j.cantidad),
    total: j.total,
  }));

/** Los listados del reporte; los vacíos no salen. */
export function seccionesDeDetalle(reporte: CobradoSinCajaNiBanco, enFecha: Fecha) {
  return [
    seccionDe('Cobros del período', COLUMNAS_DE_COBRO, cobros(reporte.cobros, enFecha)),
    seccionDe(
      'Anulados de períodos anteriores',
      COLUMNAS_DE_COBRO,
      cobros(reporte.anuladosDePeriodosAnteriores, enFecha),
    ),
    seccionDe(
      'Rechazados de períodos anteriores',
      COLUMNAS_DE_COBRO,
      cobros(reporte.rechazadosDePeriodosAnteriores, enFecha),
    ),
    seccionDe('Mismo cliente y día: juntos pasan del tope', COLUMNAS_DE_JUNTOS, juntos(reporte.juntosSobreElTope)),
    seccionDe('Devoluciones', COLUMNAS_DE_DEVOLUCION, devoluciones(reporte.devoluciones, enFecha)),
    seccionDe('Ventas de contado sin caja', COLUMNAS_DE_CONTADO, contado(reporte.contadoSinCaja.ventas)),
  ].filter(({ tabla }) => tabla.secciones.some(({ filas }) => filas.length > 0));
}
