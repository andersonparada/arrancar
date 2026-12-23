import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha, formatearMonto, formatearSiNo, formatearTexto } from '@/modulos/core/utilidades/formato';
import type {
  ClaseDeCuadrilla,
  Cuadrilla,
  DatoDelPlazo,
  DocumentoDeCobro,
  EstadoDeCuadrilla,
} from '../../servicios/cuadrillas.api';

export const NOMBRES_DE_CLASE: Record<ClaseDeCuadrilla, string> = {
  propia: 'Personas de la empresa',
  contratista: 'De un contratista',
};

export const NOMBRES_DE_DOCUMENTO: Record<DocumentoDeCobro, string> = {
  factura: 'Factura',
  factura_especial: 'Factura especial',
};

const NOMBRES_DEL_DATO: Record<DatoDelPlazo, string> = {
  vigenteHasta: 'la fecha final estimada («Vigente hasta»)',
  descripcionDelHecho: 'el hecho que da fin al trabajo',
};

/** Qué datos del plazo le faltan a la cuadrilla para poder dar de alta al repartir. */
export const textoDeLoQueFaltaDelPlazo = (falta: DatoDelPlazo[]): string =>
  `El puesto es de temporada y para dar de alta a alguien al repartir falta ${falta.map((d) => NOMBRES_DEL_DATO[d]).join(' y ') || 'un dato del plazo'}. Puede guardar la cuadrilla así y completarlo después.`;

/** Qué significa cada aviso de una cuadrilla y qué hacer. */
export function textoDeAviso(codigo: string, motivos: string[], falta: DatoDelPlazo[] = []): string {
  const textos: Record<string, string> = {
    posible_intermediario: `El contratista podría ser solo un intermediario (${motivos.join(', ')}): la empresa puede responder con él por salarios y prestaciones.`,
    cuadrilla_sin_plazo: textoDeLoQueFaltaDelPlazo(falta),
    cuadrilla_sin_encargado: 'Falta decir quién la dirige.',
    jornadas_sin_repartir_al_cerrar: 'Quedaron jornadas sin repartir: esas personas todavía no tienen pago.',
  };
  return textos[codigo] ?? codigo;
}

export interface FiltrosDeCuadrillas {
  texto: string;
  clase: ClaseDeCuadrilla | null;
  conCerradas: boolean;
}

export const SIN_FILTROS_DE_CUADRILLAS: FiltrosDeCuadrillas = { texto: '', clase: null, conCerradas: false };

const sinTildes = (texto: string) =>
  texto
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase();

const estaAbierta = (estado: EstadoDeCuadrilla) => estado === 'abierta';

/** Las cuadrillas que cumplen los filtros, por nombre; las cerradas con jornadas sin repartir se ven siempre. */
export function filtrarCuadrillas(cuadrillas: Cuadrilla[], filtros: FiltrosDeCuadrillas): Cuadrilla[] {
  const buscado = sinTildes(filtros.texto.trim());
  return cuadrillas
    .filter((c) => filtros.conCerradas || estaAbierta(c.estado) || c.jornadasSinRepartir > 0)
    .filter((c) => filtros.clase === null || c.clase === filtros.clase)
    .filter((c) =>
      sinTildes(`${c.nombre} ${c.localidadNombre} ${c.encargadoNombre} ${c.contratistaNombre}`).includes(buscado),
    )
    .sort((a, b) => a.nombre.localeCompare(b.nombre, 'es'));
}

const quienDirige = (c: Cuadrilla): DetalleDeRegistro =>
  c.clase === 'propia'
    ? { etiqueta: 'Encargado', valor: formatearTexto(c.encargadoNombre) }
    : { etiqueta: 'Contratista', valor: formatearTexto(c.contratistaNombre) };

export const detallesDeLaTarjetaDeCuadrilla = (c: Cuadrilla): DetalleDeRegistro[] => [
  { etiqueta: 'Clase', valor: NOMBRES_DE_CLASE[c.clase] },
  { etiqueta: 'Localidad', valor: formatearTexto(c.localidadNombre) },
  quienDirige(c),
  { etiqueta: 'Jornadas sin repartir', valor: c.clase === 'propia' ? String(c.jornadasSinRepartir) : 'No se reparten' },
];

const detallesDePropia = (c: Cuadrilla): DetalleDeRegistro[] => [
  { etiqueta: 'Grupo de pago', valor: formatearTexto(c.grupoDePagoNombre) },
  { etiqueta: 'Puesto', valor: formatearTexto(c.puestoNombre) },
  { etiqueta: 'Hecho que da fin al trabajo', valor: formatearTexto(c.descripcionDelHecho) },
];

function detallesDeContratista(c: Cuadrilla, verMontos: boolean): DetalleDeRegistro[] {
  const tarifa = (valor: string | null) => (valor === null ? '—' : formatearMonto(valor));
  const si = (valor: boolean | null) => (valor === null ? '—' : formatearSiNo(valor));
  const montos = [
    { etiqueta: 'Tarifa por día', valor: tarifa(c.tarifaDiaria) },
    { etiqueta: 'Tarifa por unidad', valor: tarifa(c.tarifaPorUnidad) },
  ];
  return [
    { etiqueta: 'Número patronal', valor: formatearTexto(c.numeroPatronalDelContratista) },
    { etiqueta: 'Contrato escrito', valor: si(c.contratoEscrito) },
    { etiqueta: 'Trabaja con sus medios', valor: si(c.mediosPropios) },
    { etiqueta: 'La empresa dirige el trabajo', valor: si(c.empresaDirigeElTrabajo) },
    { etiqueta: 'Cobra con', valor: c.documentoDeCobro ? NOMBRES_DE_DOCUMENTO[c.documentoDeCobro] : '—' },
    ...(verMontos ? montos : []),
  ];
}

export function detallesDeLaFichaDeCuadrilla(c: Cuadrilla, verMontos: boolean): DetalleDeRegistro[] {
  return [
    { etiqueta: 'Clase', valor: NOMBRES_DE_CLASE[c.clase] },
    { etiqueta: 'Localidad', valor: formatearTexto(c.localidadNombre) },
    quienDirige(c),
    { etiqueta: 'Unidad', valor: formatearTexto(c.unidad) },
    ...(c.clase === 'propia' ? detallesDePropia(c) : detallesDeContratista(c, verMontos)),
    { etiqueta: 'Vigente desde', valor: formatearFecha(c.vigenteDesde) },
    { etiqueta: 'Vigente hasta', valor: c.vigenteHasta ? formatearFecha(c.vigenteHasta) : 'Sin fecha final' },
    { etiqueta: 'Observaciones', valor: formatearTexto(c.observaciones) },
  ];
}
