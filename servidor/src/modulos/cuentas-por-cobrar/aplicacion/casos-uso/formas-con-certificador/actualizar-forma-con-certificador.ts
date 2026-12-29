import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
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
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface Cambio {
  formaId: string;
  datos: DatosDeFormaConCertificador;
}

export class ActualizarFormaConCertificador extends CasoDeUsoConFuncion<Cambio, FormaConCertificadorDto> {
  readonly requisito = exento('Catálogo de configuración: se prepara antes de vender con él');

  constructor(private readonly dependencias: DependenciasDeFormasConCertificador) {
    super(dependencias.guardia);
  }

  /**
   * El tipo de documento no cambia: las ventas pendientes se pidieron con él; para otro tipo se crea otra forma.
   * @throws RecursoNoEncontrado o FormaInvalida.
   */
  protected async correr(operador: Operador, { formaId, datos }: Cambio): Promise<FormaConCertificadorDto> {
    const { repositorio, modulos, auditoria } = this.dependencias;
    await modulos.exigirActivos(operador);
    const anterior = await repositorio.buscar(formaId);
    if (!anterior) throw new RecursoNoEncontrado('La forma de venta');
    const nuevos = formaConCertificadorValida(datos);
    if (nuevos.tipoDte !== anterior.tipoDte) {
      throw new FormaInvalida('El tipo de documento no se cambia: cree otra forma.');
    }
    if (nuevos.conexionId !== anterior.conexionId && !(await repositorio.conexionDisponible(nuevos.conexionId))) {
      throw new FormaInvalida('Elija una conexión activa con su certificador.');
    }
    const despues = await repositorio.actualizar(anterior, nuevos);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: formaId,
      accion: 'configurar',
      anterior: { antes: anterior, despues },
    });
    return despues;
  }
}
