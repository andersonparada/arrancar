import type { AjusteDeConteo } from '../../dominio/conteos/ajuste-de-conteo.js';
import type { ConteoDeValores } from '../../dominio/conteos/conteo.js';
import type { AjusteVigente } from '../../dominio/conteos/papeles-atrasados.js';

/** La clave con que se reenvía el mismo conteo sin duplicarlo, y con qué contenido. */
export interface HuellaDeConteo {
  claveDeIdempotencia: string | null;
  hashDelContenido: string | null;
}

export type ConteoNuevo = Omit<ConteoDeValores, 'contadoEn' | 'registradoPorId'> & HuellaDeConteo;

/** Un conteo con lo que se calcula al leerlo. */
export interface FilaDeConteo {
  conteo: ConteoDeValores;
  registradoPor: string | null;
}

export interface FilaDeAjusteDeConteo {
  ajuste: AjusteDeConteo;
  registradoPorId: string;
  registradoPor: string | null;
  anulacion: { fecha: string; motivo: string } | null;
}

/** Cada método corre en la transacción en curso. */
export interface RepositorioDeConteos {
  /** El instante del conteo lo pone la base al insertar, ya con el candado del dinero. */
  agregar(conteo: ConteoNuevo): Promise<void>;
  porClave(clave: string): Promise<{ id: string; hashDelContenido: string | null } | null>;
  buscar(id: string): Promise<FilaDeConteo | null>;
  listar(paginacion: { pagina: number; limite: number }): Promise<{ filas: FilaDeConteo[]; total: number }>;
  ultimoId(): Promise<string | null>;
  fechaDelPrimero(): Promise<string | null>;
  /** Si no hay otro conteo anterior en el mismo mes. */
  esElPrimeroDeSuMes(conteo: ConteoDeValores): Promise<boolean>;
}

export interface AnulacionDeAjusteDeConteo {
  fecha: string;
  anuladoPor: string;
  motivo: string;
}

export interface RepositorioDeAjustesDeConteo {
  agregar(ajustes: readonly AjusteDeConteo[]): Promise<void>;
  /** El ajuste con la fila bloqueada; `null` si no existe en la empresa. */
  bloquear(id: string): Promise<AjusteDeConteo | null>;
  marcarAnulado(id: string, anulacion: AnulacionDeAjusteDeConteo): Promise<void>;
  /** Vigentes y anulados de esos conteos. */
  deLosConteos(conteoIds: readonly string[]): Promise<FilaDeAjusteDeConteo[]>;
  antecedentesDelSaldoInicial(): Promise<{ hayAjusteVigente: boolean; huboSaldoInicialAnulado: boolean }>;
}

/** Lo que las ventas, los cobros y los depósitos necesitan saber de los ajustes. */
export interface AjustesVigentes {
  /** Los ajustes vigentes de conteos de esa fecha en adelante. */
  desde(fecha: string): Promise<AjusteVigente[]>;
}
