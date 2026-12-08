import { auditarCambioDeEstado } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDeControl } from '../../../dominio/numeracion-de-control.js';
import type {
  NumeracionDto,
  NumeracionRegistradaDto,
  SolicitudDeCambioDeNumeracion,
} from '../../dto/numeracion.dto.js';
import {
  exigirAlcanceDeLaCaja,
  numeracionParaActualizar,
  type DependenciasDeNumeraciones,
} from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { exigirNumeracionUnica } from '../../apoyo/numeraciones/unicidad-de-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface CambioDeNumeracion {
  numeracionId: string;
  solicitud: SolicitudDeCambioDeNumeracion;
}

export class ActualizarNumeracion extends CasoDeUsoConFuncion<CambioDeNumeracion, NumeracionDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeNumeraciones) {
    super(dependencias.guardia);
  }

  /**
   * Cambia el nombre, el prefijo y la caja, o la inactiva o reactiva. Toma la numeración con `for update` y pregunta
   * por su uso con la función de la base, que no depende de lo que el usuario ve. Con documentos solo cambian el nombre
   * y si está activa; para otro prefijo o caja, se reemplaza.
   * @throws RecursoNoEncontrado, CajaNoEncontrada, AccesoDenegado, NumeracionUsada, PrefijoRepetido o NumeracionActivaRepetida.
   */
  protected async correr(operador: Operador, { numeracionId, solicitud }: CambioDeNumeracion): Promise<NumeracionDto> {
    const { repositorio, consultas } = this.dependencias;
    const numeracion = await numeracionParaActualizar(repositorio, numeracionId);
    const anterior = await consultas.obtener(numeracionId);
    await this.cambiar(operador, numeracion, solicitud);
    await repositorio.guardar(numeracion);
    const actual = await consultas.obtener(numeracionId);
    await this.auditar(anterior, actual);
    return (await presentarNumeraciones(this.dependencias, operador, [actual]))[0]!;
  }

  private async cambiar(
    operador: Operador,
    numeracion: NumeracionDeControl,
    { activa, ...cambio }: SolicitudDeCambioDeNumeracion,
  ): Promise<void> {
    const { repositorio } = this.dependencias;
    await exigirAlcanceDeLaCaja(this.dependencias, operador, numeracion.instantanea().cajaId);
    if (cambio.cajaId !== numeracion.instantanea().cajaId) {
      await exigirAlcanceDeLaCaja(this.dependencias, operador, cambio.cajaId);
    }
    numeracion.cambiar(cambio, { enUso: await repositorio.enUso(numeracion.id) });
    numeracion.cambiarActiva(activa);
    await exigirNumeracionUnica(repositorio, numeracion);
  }

  private async auditar(anterior: NumeracionRegistradaDto, actual: NumeracionRegistradaDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'cuentas-por-cobrar.numeraciones', registroId: anterior.id };
    const { activa: activaAntes, ...restoAntes } = anterior;
    const { activa: activaDespues, ...restoDespues } = actual;
    if (JSON.stringify(restoAntes) !== JSON.stringify(restoDespues)) {
      await auditoria.registrar({ ...entrada, accion: 'configurar', anterior: { antes: anterior, despues: actual } });
    }
    await auditarCambioDeEstado(auditoria, {
      ...entrada,
      anterior,
      activoAntes: activaAntes,
      activoDespues: activaDespues,
    });
  }
}
