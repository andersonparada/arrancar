import type { DetalleDeRegistro } from '@/modulos/core/tipos';
import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type { Dibujo } from '../../servicios/dibujos.api';
import type { Medicion } from '../../servicios/mediciones.api';
import type { MostrarSuperficie } from '../parcelas/detalles-de-parcela';
import type { AjustesDeSuperficie } from '../superficie/unidades-de-superficie';
import { areaAproximada } from './figura';

const METODOS: Record<Dibujo['metodo'], string> = {
  esquinas: 'Caminado por esquinas',
  recorrido: 'Caminado',
  mixto: 'Caminado',
  archivo: 'De un archivo',
  tabla: 'De una tabla de coordenadas',
};

export const areaDe = (dibujo: Dibujo, ajustes: AjustesDeSuperficie): string =>
  areaAproximada(Number(dibujo.areaCalculadaM2), dibujo.margenM2 === null ? null : Number(dibujo.margenM2), ajustes);

export function detallesDeDibujo(dibujo: Dibujo, ajustes: AjustesDeSuperficie): DetalleDeRegistro[] {
  const detalles: DetalleDeRegistro[] = [
    { etiqueta: 'Área', valor: areaDe(dibujo, ajustes), largo: true },
    { etiqueta: 'Cómo se hizo', valor: METODOS[dibujo.metodo] },
    { etiqueta: dibujo.metodo === 'esquinas' ? 'Esquinas' : 'Puntos', valor: String(dibujo.vertices) },
    { etiqueta: 'Perímetro', valor: `${Math.round(Number(dibujo.perimetroM))} m` },
  ];
  if (dibujo.nombreDeArchivo) {
    detalles.push({ etiqueta: 'Archivo indicado por quien lo subió', valor: dibujo.nombreDeArchivo, largo: true });
  }
  if (dibujo.avisos.length > 0 && dibujo.estado === 'vigente') {
    detalles.push({ etiqueta: 'Revise', valor: dibujo.avisos.join(' '), largo: true });
  }
  if (dibujo.estado === 'anulado') {
    detalles.push({ etiqueta: 'Motivo de la anulación', valor: dibujo.motivoDeAnulacion ?? '', largo: true });
  }
  return detalles;
}

export const tituloDeDibujo = ({ hechoEl }: Dibujo): string => `Dibujo del ${formatearFecha(hechoEl)}`;

export function insigniaDeDibujo({ estado, enElPlano }: Dibujo): string | undefined {
  if (estado === 'anulado') return 'Anulado';
  return enElPlano ? 'En el plano' : undefined;
}

export const usadoEnMedicion = ({ id }: Dibujo, mediciones: Medicion[]): boolean =>
  mediciones.some((medicion) => medicion.dibujoId === id && medicion.estado === 'vigente');

/** Las tres cifras juntas: «Título 10.00 mz · Agrimensor 9.62 mz · Caminada 9.7 mz, aproximada (…)». */
export function resumenDeSuperficies(
  datos: { tituloM2: string | null; mediciones: Medicion[]; dibujos: Dibujo[] },
  mostrar: MostrarSuperficie,
  ajustes: AjustesDeSuperficie,
): string {
  const plano = datos.mediciones.find((m) => m.estado === 'vigente' && m.fuente === 'plano_topografico');
  const caminado = datos.dibujos.find((d) => d.enElPlano && d.margenM2 !== null);
  return [
    datos.tituloM2 && `Título ${mostrar(datos.tituloM2)}`,
    plano && `Agrimensor ${mostrar(plano.superficieTotalM2)}`,
    caminado && `Caminada ${areaDe(caminado, ajustes)}`,
  ]
    .filter(Boolean)
    .join(' · ');
}
