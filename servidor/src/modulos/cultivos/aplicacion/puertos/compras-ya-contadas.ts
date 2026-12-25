import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { CompraYaContada, CompraYaContadaId } from '../../dominio/compra-ya-contada.js';
import type { ModoAlPasarDelSaldo } from '../../dominio/reglas-de-ya-contado.js';
import type { CompraYaContadaDto, FiltrosDeComprasYaContadas } from '../dto/compra-ya-contada.dto.js';

/** Guarda y recupera las marcas «ya está contado». La seguridad por empresa y localidad (RLS) limita lo que se ve. */
export interface RepositorioDeComprasYaContadas {
  /** La marca con su fila bloqueada hasta el fin de la transacción. */
  buscarBloqueando(id: CompraYaContadaId): Promise<CompraYaContada | null>;
  agregar(marca: CompraYaContada): Promise<void>;
  /** Guarda que se deshizo (lo único que cambia de una marca). */
  guardarAnulacion(marca: CompraYaContada): Promise<void>;
  /** Lo marcado en vigente en un ciclo, en centavos. */
  marcadoVigente(cicloId: string): Promise<number>;
}

export interface CicloConSaldoInicial {
  cicloId: string;
  localidadId: string;
  codigo: string;
  nombre: string;
}

export interface ConsultasDeComprasYaContadas {
  listar(filtros: FiltrosDeComprasYaContadas): Promise<CompraYaContadaDto[]>;
  /** @throws RecursoNoEncontrado si no existe o el operador no la ve. */
  obtener(id: string): Promise<CompraYaContadaDto>;
  /** El número con que se conoce la compra («serie-número»), para el evento. */
  documentoDe(documentoId: string): Promise<string>;
  /** Los ciclos visibles que tienen saldo inicial, también los cerrados. */
  ciclosConSaldo(): Promise<CicloConSaldoInicial[]>;
}

/** Lo que la empresa eligió para «ya está contado» (`cultivos.asignaciones.*`). */
export interface ConfiguracionDeYaContado {
  alPasarDelSaldo(operador: Operador): Promise<ModoAlPasarDelSaldo>;
  /** Meses desde el inicio en que todavía se ofrece. */
  meses(operador: Operador): Promise<number>;
}

/** El primer día abierto de Contabilidad desde una fecha; `null` si está abierta o el módulo está apagado. */
export interface MesesContables {
  primerDiaAbierto(operador: Operador, fecha: string): Promise<string | null>;
}
