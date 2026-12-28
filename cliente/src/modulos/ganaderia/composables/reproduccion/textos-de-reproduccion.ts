import type {
  EstadoReproductivo,
  MetodoDeDiagnostico,
  ResultadoDeDiagnostico,
  TipoDeParto,
  TipoDeServicio,
} from '../../servicios/reproduccion.api';
import { tiene, type Especie } from '../especies';

export const NOMBRES_DE_ESTADO_REPRODUCTIVO: Record<EstadoReproductivo, string> = {
  vacia: 'Vacía',
  servida: 'Servida, sin confirmar',
  prenada: 'Preñada',
  parida: 'Parida',
  seca: 'Seca',
};

export const NOMBRES_DE_TIPO_DE_SERVICIO: Record<TipoDeServicio, string> = {
  monta_natural: 'Monta natural',
  inseminacion: 'Inseminación',
  transferencia: 'Transferencia de embrión',
};

/** A las cerdas (las que paren camada) no se les transfiere embriones: no se ofrece. */
export const admiteTipoDeServicio = (tipo: TipoDeServicio, especie?: Especie): boolean =>
  tipo !== 'transferencia' || !especie || !tiene(especie, 'camadas');

export const opcionesDeTipoDeServicio = (especie?: Especie) =>
  opcionesDeBotones(NOMBRES_DE_TIPO_DE_SERVICIO).filter(({ valor }) => admiteTipoDeServicio(valor, especie));

export const NOMBRES_DE_METODO_DE_DIAGNOSTICO: Record<MetodoDeDiagnostico, string> = {
  palpacion: 'Palpación',
  ecografia: 'Ecografía',
  otro: 'Otro',
};

export const NOMBRES_DE_RESULTADO: Record<ResultadoDeDiagnostico, string> = {
  prenada: 'Preñada',
  vacia: 'Vacía',
  dudosa: 'Dudosa: repetir',
};

export const NOMBRES_DE_TIPO_DE_PARTO: Record<TipoDeParto, string> = {
  normal: 'Normal',
  asistido: 'Asistido',
  cesarea: 'Cesárea',
  aborto: 'Aborto',
  nacido_muerto: 'Nació muerta la cría',
};

/** Lo que se dice al elegir «aborto»: ayuda a no confundirlo con una cría nacida muerta. No bloquea nada. */
export const AVISO_DE_ABORTO =
  'Aborto: la cría muere antes de ~260 días de preñez (unos 8.5 meses en bovinos). Si la preñez llegó a término, anote nacido muerto.';

/** Las opciones de un grupo de botones: el valor y su texto. */
export interface OpcionDeBoton<T extends string> {
  valor: T;
  texto: string;
}

/** Convierte un diccionario de nombres en las opciones de un grupo de botones, en el orden dado. */
export function opcionesDeBotones<T extends string>(nombres: Record<T, string>): OpcionDeBoton<T>[] {
  return (Object.entries(nombres) as [T, string][]).map(([valor, texto]) => ({ valor, texto }));
}

/** Cuántos días lleva o faltan, dicho para el operador: «hace 3 días», «hoy», «en 5 días». */
export function textoDeDias(diasDeAtraso: number): string {
  if (diasDeAtraso === 0) return 'hoy';
  const dias = Math.abs(diasDeAtraso);
  const unidad = dias === 1 ? 'día' : 'días';
  return diasDeAtraso > 0 ? `hace ${dias} ${unidad}` : `en ${dias} ${unidad}`;
}
