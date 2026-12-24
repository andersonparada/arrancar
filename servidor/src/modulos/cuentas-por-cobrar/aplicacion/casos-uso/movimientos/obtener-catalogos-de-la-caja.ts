import { AccesoDenegado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { PermisosDeUsuario } from '../../../../core/identidad/aplicacion/puertos/contextos-vecinos.js';
import type { DependenciasDeConceptosDeCaja } from '../../apoyo/conceptos-de-caja/dependencias-de-conceptos-de-caja.js';
import { SembrarConceptosDeCaja } from '../../apoyo/conceptos-de-caja/sembrar-conceptos-de-caja.js';
import type { DependenciasDeMediosDePago } from '../../apoyo/medios-de-pago/dependencias-de-medios-de-pago.js';
import { SembrarMediosDePago } from '../../apoyo/medios-de-pago/sembrar-medios-de-pago.js';
import type { ConceptoDeCajaDto } from '../../dto/concepto-de-caja.dto.js';
import type { MedioDePagoDto } from '../../dto/medio-de-pago.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import { tienePermiso } from '../../tiene-permiso.js';

/** Con cualquiera de estos se trabaja en la caja: registrar un movimiento de dinero o contar. */
export const PERMISOS_PARA_OPERAR_LA_CAJA = ['ingresar', 'gastar', 'comprar', 'retirar', 'depositar', 'trasladar']
  .map((accion) => `cuentas-por-cobrar.movimientos.${accion}`)
  .concat('cuentas-por-cobrar.arqueos.crear');

export interface CatalogosDeLaCajaDto {
  medios: MedioDePagoDto[];
  conceptos: ConceptoDeCajaDto[];
}

export interface DependenciasDeCatalogosDeLaCaja {
  guardia: GuardiaDeFunciones;
  permisosDeUsuario: PermisosDeUsuario;
  medios: Pick<DependenciasDeMediosDePago, 'consultas' | 'repositorio'>;
  conceptos: Pick<DependenciasDeConceptosDeCaja, 'consultas' | 'repositorio'>;
}

/**
 * Los medios de pago y conceptos activos que la pantalla Caja necesita. Quien opera la caja los lee sin el permiso de
 * ver cada catálogo (igual que el mostrador), así que una cajera no depende de que se lo hayan dado aparte.
 */
export class ObtenerCatalogosDeLaCaja extends CasoDeUsoConFuncion<void, CatalogosDeLaCajaDto> {
  readonly requisito = exento(
    'Solo muestra las listas; la primera vez siembra los medios y conceptos iniciales, sin depender de ninguna función',
  );

  constructor(private readonly dependencias: DependenciasDeCatalogosDeLaCaja) {
    super(dependencias.guardia);
  }

  /** @throws AccesoDenegado si no puede registrar movimientos ni hacer arqueos. */
  protected async correr(operador: Operador): Promise<CatalogosDeLaCajaDto> {
    await this.exigirQueOpereLaCaja(operador);
    const { medios, conceptos } = this.dependencias;
    await new SembrarMediosDePago(medios).ejecutar(operador);
    await new SembrarConceptosDeCaja(conceptos).ejecutar(operador);
    return {
      medios: (await medios.consultas.listar()).filter((medio) => medio.activo),
      conceptos: (await conceptos.consultas.listar()).filter((concepto) => concepto.activo),
    };
  }

  private async exigirQueOpereLaCaja({ usuarioId, cuentaId, esSuperacceso }: Operador): Promise<void> {
    // Soporte no tiene roles en la cuenta y solo lee: sus escrituras las niega la guardia de soporte.
    if (esSuperacceso) return;
    const asignaciones = await this.dependencias.permisosDeUsuario.enCuenta(usuarioId, cuentaId);
    if (!PERMISOS_PARA_OPERAR_LA_CAJA.some((permiso) => tienePermiso(asignaciones, permiso))) {
      throw new AccesoDenegado('Su usuario no puede registrar movimientos ni contar en la caja.');
    }
  }
}
