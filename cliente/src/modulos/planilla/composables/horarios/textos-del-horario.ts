import { formatearFecha } from '@/modulos/core/utilidades/formato';
import type {
  HorarioCorto,
  HorarioSolicitado,
  HorariosCortos,
  ModoDeHorario,
} from '../../servicios/horarios-cortos.api';

export const DIAS_DE_LA_SEMANA = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo'];

export interface EdicionDeHorario {
  diaDeLaSemana: number;
  modo: ModoDeHorario;
  horas: string;
  vigenteDesde: string;
  motivo: string;
}

/** La ventana propone lo más común: el sábado, cuatro horas. */
export const horarioNuevo = (hoy: string): EdicionDeHorario => ({
  diaDeLaSemana: 6,
  modo: 'corto',
  horas: '4',
  vigenteDesde: hoy,
  motivo: '',
});

export const aSolicitud = (edicion: EdicionDeHorario, cuadrillaId: string | null): HorarioSolicitado => ({
  ...edicion,
  cuadrillaId,
  horas: edicion.modo === 'corto' ? String(edicion.horas).trim() : null,
});

export function opcionesDeModo(deCuadrilla: boolean): { valor: ModoDeHorario; texto: string }[] {
  const opciones: { valor: ModoDeHorario; texto: string }[] = [
    { valor: 'corto', texto: 'Se termina antes' },
    { valor: 'todo_el_dia', texto: 'Se trabaja todo el día' },
    { valor: 'se_pregunta', texto: 'Cambia cada semana' },
  ];
  return deCuadrilla ? [...opciones, { valor: 'como_la_empresa', texto: 'Igual que la empresa' }] : opciones;
}

const COMO: Record<ModoDeHorario, (horas: string) => string> = {
  corto: (horas) => `${Number(horas)} horas. Cuenta el día completo.`,
  todo_el_dia: () => 'todo el día.',
  se_pregunta: () => 'cambia cada semana: se pregunta al anotar.',
  como_la_empresa: () => 'igual que la empresa.',
};

function renglon(dia: number, modo: ModoDeHorario, horas: string | null): string {
  return `${DIAS_DE_LA_SEMANA[dia - 1]}: ${COMO[modo](horas ?? '')}`;
}

/** Lo que rige hoy, día por día; en una cuadrilla dice cuál viene de la empresa. */
export function lineasDeLoQueRige({ rigen }: HorariosCortos, deCuadrilla: boolean): string[] {
  return rigen
    .filter((r) => r.vigenteDesde !== null)
    .map((r) => {
      const deLaEmpresa = deCuadrilla && !r.deLaCuadrilla ? ' Igual que la empresa.' : '';
      return `${renglon(r.diaDeLaSemana, r.modo, r.horas)} Desde el ${formatearFecha(r.vigenteDesde!)}.${deLaEmpresa}`;
    });
}

/** Los propios de este nivel que siguen en pie: se pueden anular. */
export function propiosVigentes({ horarios }: HorariosCortos, cuadrillaId: string | null): HorarioCorto[] {
  return horarios.filter((h) => h.estado === 'vigente' && h.cuadrillaId === cuadrillaId);
}

export const textoDelHorario = (h: HorarioCorto) =>
  `Desde el ${formatearFecha(h.vigenteDesde)} · ${renglon(h.diaDeLaSemana, h.modo, h.horas)}`;

export function avisoDeAnotados(dias: number): string | null {
  if (dias === 0) return null;
  return dias === 1
    ? '1 día ya anotado desde esa fecha no cambia.'
    : `${dias} días ya anotados desde esa fecha no cambian.`;
}
