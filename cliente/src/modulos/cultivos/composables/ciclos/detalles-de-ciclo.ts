import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearCantidad, formatearFecha, formatearOpcion, formatearTexto } from '@/modulos/core/utilidades/formato';
import type { Ciclo } from '../../servicios/ciclos.api';
import { centesimasATexto, textoACentesimas } from '../superficie/edicion-de-superficie';
import { OPCIONES_DE_CLASE_DE_CICLO, OPCIONES_DE_ESTADO_DE_CICLO } from './edicion-de-ciclo';

/** Cómo se muestran los m² del servidor (en la unidad de la empresa). */
type MostrarSuperficie = (metrosCuadrados: string | null) => string;

/** Los m² de todas las parcelas del ciclo, sumados en centésimas enteras. */
export const areaTotalDelCiclo = (ciclo: Pick<Ciclo, 'parcelas'>): string =>
  centesimasATexto(ciclo.parcelas.reduce((suma, { areaSembradaM2 }) => suma + textoACentesimas(areaSembradaM2), 0));

const fechaOGuion = (fecha: string | null): string => (fecha ? formatearFecha(fecha) : formatearTexto(null));

/** Lo que muestra la tarjeta del ciclo en la lista: lo esencial; el resto está en la ficha. */
export const resumenDeCiclo = (ciclo: Ciclo, mostrar: MostrarSuperficie): DetalleDeRegistro[] => [
  {
    etiqueta: 'Cultivo',
    valor: ciclo.variedadNombre ? `${ciclo.cultivoNombre} · ${ciclo.variedadNombre}` : ciclo.cultivoNombre,
  },
  { etiqueta: 'Localidad', valor: ciclo.localidadNombre },
  { etiqueta: 'Siembra', valor: fechaOGuion(ciclo.fechaDeSiembra ?? ciclo.fechaDeSiembraPlaneada) },
  { etiqueta: 'Área sembrada', valor: mostrar(areaTotalDelCiclo(ciclo)) },
];

/** Todos los datos de la ficha del ciclo, ya con formato. */
export const detallesDeCiclo = (ciclo: Ciclo, mostrar: MostrarSuperficie): DetalleDeRegistro[] => [
  { etiqueta: 'Estado', valor: formatearOpcion(OPCIONES_DE_ESTADO_DE_CICLO, ciclo.estado) },
  { etiqueta: 'Clase', valor: formatearOpcion(OPCIONES_DE_CLASE_DE_CICLO, ciclo.clase) },
  { etiqueta: 'Cultivo', valor: ciclo.cultivoNombre },
  { etiqueta: 'Variedad', valor: formatearTexto(ciclo.variedadNombre) },
  { etiqueta: 'Destino', valor: formatearTexto(ciclo.destinoNombre) },
  { etiqueta: 'Localidad', valor: ciclo.localidadNombre },
  { etiqueta: 'Plantación', valor: formatearTexto(ciclo.plantacionCodigo) },
  { etiqueta: 'Siembra planeada', valor: fechaOGuion(ciclo.fechaDeSiembraPlaneada) },
  { etiqueta: 'Siembra real', valor: fechaOGuion(ciclo.fechaDeSiembra) },
  { etiqueta: 'Cosecha esperada', valor: fechaOGuion(ciclo.fechaDeCosechaEsperada) },
  { etiqueta: 'Producción esperada', valor: formatearCantidad(ciclo.produccionEsperada) },
  { etiqueta: 'Área sembrada', valor: mostrar(areaTotalDelCiclo(ciclo)) },
  { etiqueta: 'Observaciones', valor: formatearTexto(ciclo.observaciones) },
];

/** Los avisos que dicen cómo sigue el ciclo según su estado; quien lo lee sabe qué le falta hacer. */
export function avisosDelCiclo(ciclo: Ciclo): string[] {
  const avisos: string[] = [];
  if (ciclo.estado === 'planificado') avisos.push('Todavía no se sembró. Registre la siembra cuando se haga.');
  if (ciclo.estado === 'anulado') {
    avisos.push(`Anulado el ${fechaOGuion(ciclo.fechaDeAnulacion)}: ${ciclo.motivoDeAnulacion ?? 'sin motivo'}.`);
  }
  if (ciclo.asociadoACicloId)
    avisos.push('Es un ciclo asociado: no suma área, y entra al reparto con su factor de ocupación.');
  if (ciclo.divididoDeCicloId) avisos.push('Este ciclo salió de dividir otro.');
  return [...avisos, ...(ciclo.avisos ?? []).map((aviso) => aviso.mensaje)];
}

/** Las parcelas del ciclo para la ficha; en un ciclo asociado dice qué parte ocupa para el reparto. */
export const parcelasDelCiclo = (ciclo: Ciclo, mostrar: MostrarSuperficie) =>
  ciclo.parcelas.map((parcela) => ({
    clave: parcela.parcelaId,
    codigo: parcela.parcelaCodigo,
    nombre: parcela.parcelaNombre,
    area: mostrar(parcela.areaSembradaM2),
    detalle: ciclo.asociadoACicloId ? `Ocupa ${parcela.factorDeOcupacion} para el reparto` : undefined,
  }));
