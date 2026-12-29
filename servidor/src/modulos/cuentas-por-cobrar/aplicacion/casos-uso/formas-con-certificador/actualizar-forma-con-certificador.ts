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
import { conCajasDeForma, sinPredeterminada } from '../../apoyo/formas/alcance-con-certificador.js';
import {
  alcanceDeFormaAlCambiar,
  exigirVerTodasParaCambiarElAlcanceGeneral,
} from '../../apoyo/formas/dependencias-de-formas.js';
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
   * El tipo de documento no cambia: las ventas pendientes se pidieron con él; para otro tipo se crea otra forma. El
   * alcance se cuida como el de las formas de control (§25.9).
   * @throws RecursoNoEncontrado, FormaInvalida, CajaNoEncontrada o AccesoDenegado.
   */
  protected async correr(operador: Operador, { formaId, datos }: Cambio): Promise<FormaConCertificadorDto> {
    const { repositorio, modulos, auditoria } = this.dependencias;
    await modulos.exigirActivos(operador);
    const anterior = await repositorio.buscar(formaId);
    if (!anterior) throw new RecursoNoEncontrado('La forma de venta');
    const nuevos = await this.cambiosPermitidos(operador, anterior, datos);
    const despues = await repositorio.actualizar(anterior, nuevos);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.formas',
      registroId: formaId,
      accion: 'configurar',
      anterior: { antes: anterior, despues },
    });
    return despues;
  }

  private async cambiosPermitidos(
    operador: Operador,
    anterior: FormaConCertificadorDto,
    datos: DatosDeFormaConCertificador,
  ): Promise<DatosDeFormaConCertificador> {
    const { repositorio, referencias } = this.dependencias;
    const solicitud = formaConCertificadorValida(datos);
    if (solicitud.tipoDte !== anterior.tipoDte) {
      throw new FormaInvalida('El tipo de documento no se cambia: cree otra forma.');
    }
    const conexionNueva = solicitud.conexionId !== anterior.conexionId;
    if (conexionNueva && !(await repositorio.conexionDisponible(solicitud.conexionId))) {
      throw new FormaInvalida('Elija una conexión activa con su certificador.');
    }
    exigirVerTodasParaCambiarElAlcanceGeneral(operador, { anterior, solicitud });
    const conAlcance = await alcanceDeFormaAlCambiar(referencias, operador.empresaId, {
      cajasDeAntes: conCajasDeForma(anterior).cajas,
      solicitud: conCajasDeForma(solicitud),
    });
    return sinPredeterminada(conAlcance);
  }
}
