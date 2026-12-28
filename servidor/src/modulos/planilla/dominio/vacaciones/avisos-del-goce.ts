import { aTexto, esMenor, type Fraccion } from '../calculo/fraccion.js';
import { numeroDeTexto } from '../calculo/dinero.js';
import { sumarMeses } from '../calculo/finiquito/fechas.js';

export interface AvisoDelGoce {
  codigo: string;
  detalle: string | null;
}

const MESES_DEL_ANIO = 12;
const aviso = (codigo: string, detalle: string | null = null): AvisoDelGoce => ({ codigo, detalle });

export interface DatosDeLosAvisos {
  antiguedadDesde: string;
  primerDia: string;
  diasHabiles: string;
  saldo: Fraccion | null;
  parte: number;
}

/** Lo que conviene mirar antes de dar el goce; nada de esto lo impide. */
export function avisosDeLosDias(datos: DatosDeLosAvisos): AvisoDelGoce[] {
  const { saldo, parte, primerDia, antiguedadDesde } = datos;
  const avisos: AvisoDelGoce[] = [];
  if (primerDia < sumarMeses(antiguedadDesde, MESES_DEL_ANIO)) avisos.push(aviso('goce_antes_del_anio'));
  if (saldo === null) avisos.push(aviso('saldo_de_vacaciones_desconocido'));
  else if (esMenor(saldo, numeroDeTexto(datos.diasHabiles))) {
    avisos.push(aviso('goce_mayor_que_el_saldo', aTexto(saldo)));
  }
  if (parte > 1) avisos.push(aviso('goce_partido', String(parte)));
  return avisos;
}
