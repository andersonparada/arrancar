import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  formaConCertificadorValida,
  type DatosDeFormaConCertificador,
} from '../../../dominio/forma-con-certificador.js';
import { FormaInvalida } from '../../../dominio/forma-de-venta.js';
import type {
  DependenciasDeFormasConCertificador,
  FormaConCertificadorDto,
} from '../../puertos/puertos-de-formas-con-certificador.js';
import { conCajasDeForma } from '../../apoyo/formas/alcance-con-certificador.js';
import { verificarAlcanceDeForma } from '../../apoyo/formas/dependencias-de-formas.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearFormaConCertificador extends CasoDeUsoConFuncion<
  DatosDeFormaConCertificador,
  FormaConCertificadorDto
> {
  readonly requisito = exento('Catálogo de configuración: se prepara antes de vender con él');

  constructor(private readonly dependencias: DependenciasDeFormasConCertificador) {
    super(dependencias.guardia);
  }

  /**
   * La forma nace activa, para todas las cajas y usuarios y sin numeración propia: la serie y el número los pone el
   * certificador.
   * @throws FormaInvalida si la conexión no está activa o algún usuario no es de la empresa; CajaNoEncontrada si alguna
   * caja no se ve; RecursoNoEncontrado con sus módulos apagados.
   */
  protected async correr(operador: Operador, solicitud: DatosDeFormaConCertificador): Promise<FormaConCertificadorDto> {
    const { repositorio, modulos, referencias, auditoria } = this.dependencias;
    await modulos.exigirActivos(operador);
    const datos = formaConCertificadorValida(solicitud);
    if (!(await repositorio.conexionDisponible(datos.conexionId))) {
      throw new FormaInvalida('Elija una conexión activa con su certificador.');
    }
    await verificarAlcanceDeForma(referencias, operador.empresaId, conCajasDeForma(datos));
    const creada = await repositorio.agregar(operador.empresaId, datos);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: creada.id,
      accion: 'configurar',
      anterior: { antes: null, despues: creada },
    });
    return creada;
  }
}
