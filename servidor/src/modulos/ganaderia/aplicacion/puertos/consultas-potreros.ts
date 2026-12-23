import type { GrupoDeAnimales } from '../../dominio/carga-animal.js';
import type { FilaDePotrero } from '../dto/potrero.dto.js';

/** Lee los potreros y sus animales; la seguridad por empresa y por finca (RLS) limita lo que se ve. */
export interface ConsultasPotreros {
  /** Las parcelas que el operador ve, con sus datos ganaderos (vacíos si nunca se editaron), por código. */
  listar(): Promise<FilaDePotrero[]>;
  /** Las parcelas con uso Pastoreo vigente en la fecha, con animales o con datos de potrero escritos. */
  parcelasDePastoreo(fecha: string): Promise<Set<string>>;
  /** @throws RecursoNoEncontrado si la parcela no existe o no es de una finca que el operador ve. */
  obtener(parcelaId: string): Promise<FilaDePotrero>;
  /** Los animales en el hato hoy, por parcela, agrupados por especie y categoría. */
  gruposActuales(parcelaId?: string): Promise<Map<string, GrupoDeAnimales[]>>;
  /** Los animales que estaban en la parcela en `fecha`, agrupados por especie y categoría. */
  gruposEnFecha(parcelaId: string, fecha: string): Promise<GrupoDeAnimales[]>;
  /** Si algún animal está en la parcela en `fecha` o después. */
  hayAnimalesDesde(parcelaId: string, fecha: string): Promise<boolean>;
  /** Si algún animal estuvo alguna vez en la parcela. */
  tuvoAnimales(parcelaId: string): Promise<boolean>;
}
