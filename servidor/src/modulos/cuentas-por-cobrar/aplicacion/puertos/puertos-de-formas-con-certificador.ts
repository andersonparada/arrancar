import type { Auditoria } from '../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { DatosDeFormaConCertificador } from '../../dominio/forma-con-certificador.js';
import type { GuardiaDeFunciones } from '../guardia-de-funciones.js';
import type { ReferenciasDeForma } from './puertos-de-formas.js';

export interface FormaConCertificadorDto extends DatosDeFormaConCertificador {
  id: string;
  activa: boolean;
}

export interface RepositorioFormasConCertificador {
  listar(): Promise<FormaConCertificadorDto[]>;
  buscar(formaId: string): Promise<FormaConCertificadorDto | null>;
  /** Si la conexión es de la empresa, de operación y está activa. */
  conexionDisponible(conexionId: string): Promise<boolean>;
  agregar(empresaId: string, datos: DatosDeFormaConCertificador): Promise<FormaConCertificadorDto>;
  /** Al cambiar de certificador. */
  /** De toda la empresa, aunque quien pregunta no tenga todas las cajas. */
  contarPedidosSinEntregar(conexionId: string): Promise<number>;
  cambiarConexion(formaId: string, conexionId: string): Promise<void>;
  cambiarEstado(formaId: string, activa: boolean): Promise<void>;
  actualizar(anterior: FormaConCertificadorDto, datos: DatosDeFormaConCertificador): Promise<FormaConCertificadorDto>;
  /** @throws FormaConVentas si ya se vendió con ella. */
  eliminar(formaId: string): Promise<void>;
}

export interface ModulosDeLaCertificacion {
  /**
   * Bajo el candado de módulos de la cuenta: Factura electrónica y Libro de ventas activos.
   * @throws RecursoNoEncontrado si no, para no nombrar lo que la cuenta no tiene.
   */
  exigirActivos(operador: Operador): Promise<void>;
}

/** Para quien solo quiere saber si ofrecer algo: con los módulos apagados no es un error. */
export interface ModulosQueSeConsultan {
  estanActivos(operador: Operador): Promise<boolean>;
}

export interface DependenciasDeFormasConCertificador {
  guardia: GuardiaDeFunciones;
  repositorio: RepositorioFormasConCertificador;
  modulos: ModulosDeLaCertificacion;
  referencias: Pick<ReferenciasDeForma, 'cajasExisten' | 'cajasVisibles' | 'sonDeLaEmpresa'>;
  auditoria: Auditoria;
}
