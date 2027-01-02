import { contar } from '@/modulos/core/utilidades/contar';
import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearFechaHora, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Conteo, EstadoDeConteo } from '../../servicios/conteos.api';
import type { VistaDeLineas } from './lineas-de-conteo';

export const ETIQUETAS_DE_ESTADO_DE_CONTEO: Record<EstadoDeConteo, string> = {
  en_curso: 'En curso',
  cerrado: 'Cerrado',
  anulado: 'Anulado',
};

export const OPCIONES_DE_ESTADO_DE_CONTEO = [
  { valor: null, texto: 'Todos los estados' },
  ...(Object.entries(ETIQUETAS_DE_ESTADO_DE_CONTEO) as [EstadoDeConteo, string][]).map(([valor, texto]) => ({
    valor: valor as EstadoDeConteo | null,
    texto,
  })),
];

/** «Inventario físico n.º 3». */
export const tituloDeConteo = (conteo: Pick<Conteo, 'numero'>): string => `Inventario físico n.º ${conteo.numero}`;

/** Lo que muestra la tarjeta de la lista: dónde, cuándo y cómo va. */
export function detallesDeLaTarjetaDeConteo(conteo: Conteo): DetalleDeRegistro[] {
  const { resumen } = conteo;
  return [
    { etiqueta: 'Fecha', valor: formatearFecha(conteo.fecha) },
    { etiqueta: 'Bodega', valor: formatearTexto(conteo.bodegaNombre) },
    { etiqueta: 'Categoría', valor: conteo.categoriaNombre ?? 'Toda la bodega' },
    {
      etiqueta: 'Avance',
      valor:
        conteo.estado === 'anulado' ? '' : `${resumen.contados} de ${contar(resumen.esperados, 'contada', 'contadas')}`,
    },
  ].filter((detalle) => detalle.valor !== '');
}

/** Lo que muestra la cabecera del conteo y su acta. */
export function detallesDeLaFichaDeConteo(conteo: Conteo): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Bodega', valor: formatearTexto(conteo.bodegaNombre) },
    { etiqueta: 'Categoría', valor: conteo.categoriaNombre ?? 'Toda la bodega' },
    { etiqueta: 'Fecha', valor: formatearFecha(conteo.fecha) },
    { etiqueta: 'Estado', valor: ETIQUETAS_DE_ESTADO_DE_CONTEO[conteo.estado] },
    { etiqueta: 'Existencia congelada', valor: formatearFechaHora(conteo.congeladoEn) },
  ];
  const opcionales: [string, string | null][] = [
    ['Cerrado', conteo.cerradoEn ? formatearFechaHora(conteo.cerradoEn) : null],
    ['Participantes', conteo.participantes],
    ['Observaciones', conteo.observaciones],
    ['Motivo de la anulación', conteo.motivoDeAnulacion],
    ['Ajuste por aprobar', conteo.ajusteNumero === null ? null : `Ajuste n.º ${conteo.ajusteNumero}`],
  ];
  opcionales.forEach(([etiqueta, valor]) => valor && detalles.push({ etiqueta, valor }));
  return detalles;
}

/** Lo que el operador debe saber de la bodega mientras cuenta: si admite movimientos o no. */
export const avisoDeLaBodegaEnConteo = (conteo: Pick<Conteo, 'bloqueaLaBodega'>): string =>
  conteo.bloqueaLaBodega
    ? 'Mientras se cuenta, esta bodega no admite entradas, salidas ni traslados.'
    : 'Esta bodega sigue en movimiento mientras se cuenta: al cerrar, la existencia incluye lo que se registre después de congelarla.';

/** El mensaje de lo que pasó al cerrar: si hubo diferencias, dónde quedó el ajuste que alguien debe aprobar. */
export function mensajeDeCierre(conteo: Pick<Conteo, 'ajusteNumero'>): string {
  return conteo.ajusteNumero === null
    ? 'Inventario físico cerrado: no hubo diferencias.'
    : `Inventario físico cerrado. Las diferencias quedaron en el ajuste ${conteo.ajusteNumero}, por aprobar: el inventario no cambia hasta que se apruebe.`;
}

/** Qué decir cuando la lista de líneas está vacía, según lo escrito, la vista y si el conteo sigue en curso. */
export function textosDeListaVacia(datos: { busqueda: string; vista: VistaDeLineas; enCurso: boolean }) {
  const { busqueda, vista, enCurso } = datos;
  const titulo = busqueda
    ? 'Nada coincide con lo escrito'
    : vista === 'pendientes'
      ? 'No queda nada por contar'
      : 'Sin líneas';
  const terminar = enCurso && !busqueda && vista === 'pendientes';
  return { titulo, descripcion: terminar ? 'Cuando termine, cierre el inventario.' : undefined };
}
