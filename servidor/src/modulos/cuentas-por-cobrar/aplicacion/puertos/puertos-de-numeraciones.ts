import type { DocumentoNumerado, NumeracionDeControl, NumeracionId } from '../../dominio/numeracion-de-control.js';
import type { NumeracionRegistradaDto } from '../dto/numeracion.dto.js';

/** Para qué es una numeración: documento, forma y caja. Una sola puede estar activa por destino. */
export interface DestinoDeNumeracion {
  documento: DocumentoNumerado;
  formaId: string | null;
  cajaId: string | null;
}

/** Guarda y recupera las numeraciones de control. La seguridad por empresa (RLS) limita lo que se ve. */
export interface RepositorioNumeraciones {
  /** La numeración bloqueada para cambiarla (`for update`): choca con las ventas en curso, que la tienen con `for share`. */
  buscarParaActualizar(id: NumeracionId): Promise<NumeracionDeControl | null>;
  agregar(numeracion: NumeracionDeControl): Promise<void>;
  guardar(numeracion: NumeracionDeControl): Promise<void>;
  eliminar(numeracion: NumeracionDeControl): Promise<void>;
  /** Si algún prefijo, de cualquier numeración activa o no, es este (menos la que se está cambiando). */
  existePrefijo(prefijo: string, exceptoId: NumeracionId | null): Promise<boolean>;
  /** Si ya hay otra numeración activa para el destino. */
  hayActiva(destino: DestinoDeNumeracion, exceptoId: NumeracionId | null): Promise<boolean>;
  /**
   * Si hay ventas o cobros con la numeración, sin depender de lo que el usuario ve (función `numeracion_en_uso`, §25.2).
   * Se llama con la numeración ya bloqueada.
   */
  enUso(id: NumeracionId): Promise<boolean>;
  /** Las numeraciones de una forma, bloqueadas, para borrar las que no tienen uso al eliminar la forma. */
  deLaForma(formaId: string): Promise<NumeracionDeControl[]>;
}

/** Lecturas para pantallas: devuelven datos planos, sin el próximo número. */
export interface ConsultasNumeraciones {
  listar(): Promise<NumeracionRegistradaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o no es de la empresa. */
  obtener(numeracionId: string): Promise<NumeracionRegistradaDto>;
}

/** Lo que una numeración necesita saber de otras partes del módulo. */
export interface ReferenciasDeNumeracion {
  /** `control` o `formal`; `null` si la forma no existe en la empresa. */
  claseDeForma(formaId: string): Promise<'control' | 'formal' | null>;
}

/** Quién puede ver y configurar cada caja (§25.9): ver la caja no basta, hace falta tenerla asignada o ver todas. */
export interface AccesoACajas {
  /** Si la caja existe y se ve con la seguridad de la transacción. */
  existe(cajaId: string): Promise<boolean>;
  /** Los ids de las cajas que el usuario tiene asignadas. */
  asignadasA(usuarioId: string): Promise<string[]>;
}
