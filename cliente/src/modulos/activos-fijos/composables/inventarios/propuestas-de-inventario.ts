import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { AvisoDeBaja, Baja, DatosDeBaja } from '../../servicios/bajas.api';
import type {
  Inventario,
  PropuestaDeBaja,
  PropuestaDeInventario,
  PropuestaDeTraslado,
} from '../../servicios/inventarios.api';
import { tituloDeInventario } from './edicion-de-inventario';

/** Lo que se escribe una sola vez para dar de baja todos los faltantes elegidos. */
export interface EdicionDeFaltantes {
  abierta: boolean;
  fecha: string;
  descripcion: string;
  autorizadaPor: string;
}

export const faltantesVacios = (): EdicionDeFaltantes => ({
  abierta: false,
  fecha: '',
  descripcion: '',
  autorizadaPor: '',
});

/** El texto que se propone en «Qué pasó»: el inventario que comprobó el faltante. */
export const descripcionDelFaltante = (inventario: Inventario): string =>
  `Faltante comprobado en el ${tituloDeInventario(inventario).toLowerCase()}.`;

/** La ventana ya abierta: con la fecha de hoy y el texto del inventario que comprobó el faltante. */
export const faltantesAbiertos = (inventario: Inventario | null, hoy: string): EdicionDeFaltantes => ({
  ...faltantesVacios(),
  abierta: true,
  fecha: hoy,
  descripcion: inventario ? descripcionDelFaltante(inventario) : '',
});

export const bajasPropuestas = (propuestas: PropuestaDeInventario[]): PropuestaDeBaja[] =>
  propuestas.filter((propuesta): propuesta is PropuestaDeBaja => propuesta.tipo === 'baja');

/** Los traslados propuestos agrupados por localidad de destino: una boleta por destino. */
export function trasladosPorDestino(propuestas: PropuestaDeInventario[]): Map<string, PropuestaDeTraslado[]> {
  const grupos = new Map<string, PropuestaDeTraslado[]>();
  for (const propuesta of propuestas) {
    if (propuesta.tipo !== 'traslado') continue;
    grupos.set(propuesta.localidadDestinoId, [...(grupos.get(propuesta.localidadDestinoId) ?? []), propuesta]);
  }
  return grupos;
}

/** Lo que falla antes de mandar, por campo y con cómo corregirlo; el servidor revisa igual. */
export function erroresDeFaltantes(edicion: EdicionDeFaltantes): Record<string, string> {
  const errores: Record<string, string> = {};
  if (!edicion.fecha) errores.fecha = 'Elija la fecha de las bajas.';
  if (!edicion.descripcion.trim()) errores.descripcion = 'Cuente qué pasó con los bienes.';
  if (!edicion.autorizadaPor.trim()) errores.autorizadaPor = 'Escriba quién autoriza las bajas: firma las actas.';
  return errores;
}

/** La baja de una propuesta; el grupo se divide solo si la propuesta lo dice. */
export function datosDeBajaPorFaltante(
  propuesta: PropuestaDeBaja,
  contexto: { inventarioId: string; edicion: EdicionDeFaltantes },
): DatosDeBaja {
  const { inventarioId, edicion } = contexto;
  return {
    activoId: propuesta.activoId,
    ...(propuesta.divide ? { cantidad: propuesta.cantidad } : {}),
    inventarioId,
    fecha: edicion.fecha,
    causa: 'faltante_de_inventario',
    descripcion: edicion.descripcion.trim(),
    autorizadaPor: edicion.autorizadaPor.trim(),
    destinoDelBien: null,
    numeroDeDenuncia: null,
    venta: null,
    costoFiscalDelContador: null,
  };
}

const piezas = (propuesta: PropuestaDeBaja): string =>
  propuesta.divide ? `${propuesta.cantidad} piezas de ${propuesta.codigo}` : propuesta.codigo;

/** Lo que pasará, para confirmar: cuántos activos y piezas se dan de baja, y qué le pasa a un grupo. */
export function mensajeDeFaltantes(propuestas: PropuestaDeBaja[], edicion: EdicionDeFaltantes): string {
  const lista = propuestas.map(piezas).join(', ');
  const divide = propuestas.some((propuesta) => propuesta.divide)
    ? ' En los grupos, las piezas que faltan pasan a un activo nuevo (con su parte del costo y de la depreciación) y es ese el que se da de baja; las que se encontraron siguen en uso.'
    : '';
  return (
    `Se dan de baja por faltante de inventario, con fecha ${formatearFecha(edicion.fecha)}: ${lista}.${divide} ` +
    'Cada baja genera su acta numerada y el activo deja de depreciarse. Una baja se puede anular, pero quedará registrada. ' +
    'Atención: un faltante sin causa comprobada genera débito de IVA aunque tenga acta (Ley del IVA, art. 3, num. 7), ' +
    'y en los bienes de terceros puede haber responsabilidad ante el dueño; al terminar se muestran los avisos de cada baja.'
  );
}

/** Los avisos fiscales de todas las bajas hechas, sin repetir los que tienen el mismo código. */
export function avisosSinRepetir(bajas: Pick<Baja, 'avisos'>[]): AvisoDeBaja[] {
  const vistos = new Map<string, AvisoDeBaja>();
  for (const baja of bajas)
    for (const aviso of baja.avisos) if (!vistos.has(aviso.codigo)) vistos.set(aviso.codigo, aviso);
  return [...vistos.values()];
}

/** Las bajas que se mandan, una por propuesta elegida. */
export function bajasDeFaltantes(
  propuestas: PropuestaDeBaja[],
  contexto: { inventarioId: string; edicion: EdicionDeFaltantes },
): DatosDeBaja[] {
  return propuestas.map((propuesta) => datosDeBajaPorFaltante(propuesta, contexto));
}
