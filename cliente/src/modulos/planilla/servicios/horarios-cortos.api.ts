import { clienteHttp, type ClienteHttp } from '@/modulos/core/servicios/cliente-http';

export type ModoDeHorario = 'corto' | 'todo_el_dia' | 'se_pregunta' | 'como_la_empresa';

export interface HorarioQueRige {
  diaDeLaSemana: number;
  modo: Exclude<ModoDeHorario, 'como_la_empresa'>;
  horas: string | null;
  vigenteDesde: string | null;
  deLaCuadrilla: boolean;
}

export interface HorarioCorto {
  id: string;
  cuadrillaId: string | null;
  diaDeLaSemana: number;
  modo: ModoDeHorario;
  horas: string | null;
  vigenteDesde: string;
  estado: 'vigente' | 'anulado';
  motivo: string;
}

export interface HorariosCortos {
  hoy: string;
  rigen: HorarioQueRige[];
  horarios: HorarioCorto[];
}

export interface HorarioSolicitado {
  cuadrillaId: string | null;
  diaDeLaSemana: number;
  modo: ModoDeHorario;
  horas: string | null;
  vigenteDesde: string;
  motivo: string;
}

const RUTA = '/planilla/horarios-cortos';

export class ApiHorariosCortos {
  constructor(private readonly http: ClienteHttp) {}

  /** Con cuadrilla, los de ella y los de la empresa; sin ella, los de la empresa. */
  consultar(cuadrillaId: string | null) {
    return this.http.obtener<HorariosCortos>(cuadrillaId ? `${RUTA}?cuadrillaId=${cuadrillaId}` : RUTA);
  }

  definir(horario: HorarioSolicitado) {
    return this.http.crear<{ id: string; diasAnotados: number }>(RUTA, horario);
  }

  anular(id: string, motivo: string) {
    return this.http.crear<void>(`${RUTA}/${id}/anular`, { motivo });
  }
}

export const apiHorariosCortos = new ApiHorariosCortos(clienteHttp);
