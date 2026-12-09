import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { NumeracionDto, NumeracionRegistradaDto } from '../../dto/numeracion.dto.js';
import {
  exigirAlcanceDeLaCaja,
  numeracionParaActualizar,
  type DependenciasDeNumeraciones,
} from '../../apoyo/numeraciones/dependencias-de-numeraciones.js';
import { presentarNumeraciones } from '../../apoyo/numeraciones/presentar-numeraciones.js';
import { exigirNumeracionUnica } from '../../apoyo/numeraciones/unicidad-de-numeraciones.js';
import { CasoDeUsoConFuncion, exento } from '../../guardia-de-funciones.js';

interface ReemplazoDeNumeracion {
  numeracionId: string;
  prefijo: string;
  nombre: string;
}

export class ReemplazarNumeracion extends CasoDeUsoConFuncion<ReemplazoDeNumeracion, NumeracionDto> {
  readonly requisito = exento(
    'Catálogo de configuración: se mantiene aunque la función esté apagada, porque se prepara antes de encenderla',
  );

  constructor(private readonly dependencias: DependenciasDeNumeraciones) {
    super(dependencias.guardia);
  }

  /**
   * Cambia el prefijo de una numeración que ya tiene documentos: inactiva la vieja y crea la nueva con el mismo documento,
   * forma y caja, en una sola transacción. La nueva empieza en 1. Las dos quedan en la auditoría (`configurar`).
   * @throws RecursoNoEncontrado, CajaNoEncontrada, AccesoDenegado, PrefijoInvalido, TituloNoPermitido o PrefijoRepetido.
   */
  protected async correr(operador: Operador, pedido: ReemplazoDeNumeracion): Promise<NumeracionDto> {
    const { repositorio, consultas } = this.dependencias;
    const vieja = await numeracionParaActualizar(repositorio, pedido.numeracionId);
    await exigirAlcanceDeLaCaja(this.dependencias, operador, vieja.instantanea().cajaId);
    const nueva = vieja.sustituirCon({ prefijo: pedido.prefijo, nombre: pedido.nombre });
    const antes = await consultas.obtener(pedido.numeracionId);
    vieja.cambiarActiva(false);
    await repositorio.guardar(vieja);
    await exigirNumeracionUnica(repositorio, nueva);
    await repositorio.agregar(nueva);
    const despues = await consultas.obtener(nueva.id.valor);
    await this.auditar(antes, despues);
    return (await presentarNumeraciones(this.dependencias, operador, [despues]))[0]!;
  }

  /** Las dos quedan en la auditoría (`configurar`), cada una con la otra a la vista para seguir la cadena de prefijos. */
  private async auditar(antes: NumeracionRegistradaDto, despues: NumeracionRegistradaDto): Promise<void> {
    const { auditoria } = this.dependencias;
    const entrada = { recurso: 'cuentas-por-cobrar.numeraciones', accion: 'configurar' } as const;
    await auditoria.registrar({
      ...entrada,
      registroId: antes.id,
      anterior: { antes, despues: { ...antes, activa: false }, reemplazadaPor: despues.id },
    });
    await auditoria.registrar({
      ...entrada,
      registroId: despues.id,
      anterior: { antes: null, despues, reemplazaA: antes.id },
    });
  }
}
