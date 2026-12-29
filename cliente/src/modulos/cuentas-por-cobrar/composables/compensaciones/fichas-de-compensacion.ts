import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto } from '@/modulos/core/utilidades/formato';
import type {
  Compensacion,
  CompensacionConDetalle,
  ConsultaDeCompensaciones,
  EstadoDeCompensacion,
  SolicitudDeAnulacion,
} from '../../servicios/tipos-de-compensaciones';
import { NOMBRES_DE_RESPALDO } from '../../textos-de-compensaciones';
import { notaDeRespaldo } from './nota-de-respaldo';

export const COMPENSACIONES_POR_PAGINA = 50;

export interface FiltrosDeCompensaciones {
  clienteId: string | null;
  estado: EstadoDeCompensacion | '';
  desde: string;
  hasta: string;
}

export const consultaDeCompensaciones = (
  { clienteId, estado, desde, hasta }: FiltrosDeCompensaciones,
  pagina: number,
): ConsultaDeCompensaciones => ({
  pagina,
  limite: COMPENSACIONES_POR_PAGINA,
  ...(clienteId ? { clienteId } : {}),
  ...(estado ? { estado } : {}),
  ...(desde ? { desde } : {}),
  ...(hasta ? { hasta } : {}),
});

export const tituloDeCompensacion = ({ numero }: Pick<Compensacion, 'numero'>): string => `Compensación ${numero}`;

export const detallesDeCompensacion = (compensacion: Compensacion): DetalleDeRegistro[] => [
  { etiqueta: 'Con', valor: compensacion.nombre },
  { etiqueta: 'Fecha', valor: formatearFecha(compensacion.fecha) },
  { etiqueta: 'Monto', valor: formatearMonto(compensacion.monto) },
  { etiqueta: 'Acuerdo', valor: compensacion.referenciaDelAcuerdo },
];

const opcional = (etiqueta: string, valor: string | null | undefined): DetalleDeRegistro[] =>
  valor ? [{ etiqueta, valor }] : [];

function respaldoDe({ tipoDeRespaldo, numeroDeRespaldo, fechaDeRespaldo }: Compensacion): string {
  const papel = numeroDeRespaldo ? ` ${numeroDeRespaldo}` : '';
  const fecha = fechaDeRespaldo ? ` del ${formatearFecha(fechaDeRespaldo)}` : '';
  return `${NOMBRES_DE_RESPALDO[tipoDeRespaldo]}${papel}${fecha}`;
}

const porQuien = (quien: string | null): string => (quien ? ` por ${quien}` : '');

function detallesDeAnulacion({ anulacion }: Compensacion): DetalleDeRegistro[] {
  if (!anulacion) return [];
  const { fecha, por, motivo, referencia, porErrorDeRegistro } = anulacion;
  return [
    { etiqueta: 'Anulada', valor: `${formatearFecha(fecha)}${porQuien(por)}` },
    { etiqueta: 'Motivo de anulación', valor: motivo, largo: true },
    porErrorDeRegistro
      ? { etiqueta: 'Por qué no hay acuerdo', valor: 'Error de registro: no se llegó a firmar.' }
      : { etiqueta: 'Acuerdo de anulación', valor: referencia ?? '' },
  ];
}

export function detallesDeLaFicha(compensacion: Compensacion): DetalleDeRegistro[] {
  const { registradaEl, registradaPor, motivoDeLaFecha, observaciones, sumaDelMes } = compensacion;
  return [
    ...detallesDeCompensacion(compensacion),
    { etiqueta: 'Respaldo', valor: respaldoDe(compensacion) },
    { etiqueta: 'Registrada', valor: `${formatearFecha(registradaEl)}${porQuien(registradaPor)}` },
    ...opcional('Por qué es de otro mes', motivoDeLaFecha),
    ...opcional('Observaciones', observaciones),
    ...opcional('Pagado a esta persona en el mes', sumaDelMes && formatearMonto(sumaDelMes)),
    ...detallesDeAnulacion(compensacion),
  ];
}

const AVISO_GUARDADO_DEL_UMBRAL =
  'Se registró con aviso de bancarización: sin escritura pública, la SAT podría rechazar el gasto o el crédito del IVA. Consulte a su contador.';

/** Lo que la ficha deja a la vista: el aviso con que se registró o, sin escritura, la nota de respaldo. */
export function avisoDeRespaldo({ avisoDelUmbral, tipoDeRespaldo, estado }: Compensacion): string | null {
  if (avisoDelUmbral) return AVISO_GUARDADO_DEL_UMBRAL;
  return estado === 'anulado' ? null : notaDeRespaldo(tipoDeRespaldo);
}

export interface EdicionDeAnulacion {
  motivo: string;
  /** Si nunca se firmó el papel; si no, va el acuerdo de ambos para anular. */
  porErrorDeRegistro: boolean;
  referencia: string;
}

export const anulacionNueva = (): EdicionDeAnulacion => ({ motivo: '', porErrorDeRegistro: false, referencia: '' });

export function erroresDeAnulacion({ motivo, porErrorDeRegistro, referencia }: EdicionDeAnulacion) {
  const errores: Record<string, string> = {};
  if (!motivo.trim()) errores.motivo = 'Escriba el motivo: queda registrado.';
  if (!porErrorDeRegistro && !referencia.trim()) {
    errores.referenciaDeAnulacion = 'Escriba el acuerdo de ambos, o marque que fue un error de registro.';
  }
  return errores;
}

export const solicitudDeAnulacion = (edicion: EdicionDeAnulacion): SolicitudDeAnulacion => ({
  motivo: edicion.motivo.trim(),
  porErrorDeRegistro: edicion.porErrorDeRegistro,
  ...(edicion.porErrorDeRegistro ? {} : { referenciaDeAnulacion: edicion.referencia.trim() }),
});

export const resumenDeAnular = (compensacion: CompensacionConDetalle): string =>
  `Se anula la ${tituloDeCompensacion(compensacion).toLowerCase()} completa: ${compensacion.nombre} le vuelve a deber ` +
  `${formatearMonto(compensacion.monto)} y usted le vuelve a deber lo mismo. Queda con la fecha de hoy y no se borra.`;
