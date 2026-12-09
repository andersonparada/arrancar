import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { NumeracionDeControl } from '../../../dominio/numeracion-de-control.js';
import { NumeracionDeFormaFormal } from '../../errores-de-numeracion.js';
import type { NumeracionDto, SolicitudDeNumeracionNueva } from '../../dto/numeracion.dto.js';
import {
  exigirAlcanceDeLaCaja,
  type DependenciasDeNumeraciones,
} from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { exigirNumeracionUnica } from '../../apoyo/numeraciones/unicidad-de-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

export class CrearNumeracion extends CasoDeUsoConFuncion<SolicitudDeNumeracionNueva, NumeracionDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeNumeraciones) {
    super(dependencias.guardia);
  }

  /**
   * Queda en la auditoría (`configurar`). Una de caja exige acceso a esa caja; una general, ver todas las cajas.
   * @throws NumeracionInvalida, PrefijoInvalido o TituloNoPermitido si no cumple las reglas del dominio.
   * @throws NumeracionDeFormaFormal si es de una forma formal; RecursoNoEncontrado si la forma no existe.
   * @throws CajaNoEncontrada, PrefijoRepetido o NumeracionActivaRepetida.
   */
  protected async correr(operador: Operador, solicitud: SolicitudDeNumeracionNueva): Promise<NumeracionDto> {
    const { repositorio, consultas, auditoria } = this.dependencias;
    const numeracion = NumeracionDeControl.crear(Identificador.desde(operador.empresaId), {
      ...solicitud,
      activa: true,
    });
    await this.exigirDestinoValido(operador, solicitud);
    await exigirNumeracionUnica(repositorio, numeracion);
    await repositorio.agregar(numeracion);
    const creada = await consultas.obtener(numeracion.id.valor);
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.numeraciones',
      registroId: creada.id,
      accion: 'configurar',
      anterior: { antes: null, despues: creada },
    });
    return (await presentarNumeraciones(this.dependencias, operador, [creada]))[0]!;
  }

  private async exigirDestinoValido(operador: Operador, solicitud: SolicitudDeNumeracionNueva): Promise<void> {
    await exigirAlcanceDeLaCaja(this.dependencias, operador, solicitud.cajaId);
    if (solicitud.formaId === null) return;
    const clase = await this.dependencias.referencias.claseDeForma(solicitud.formaId);
    if (clase === null) throw new RecursoNoEncontrado('La forma de venta');
    if (clase === 'formal') throw new NumeracionDeFormaFormal();
  }
}
