import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { AvisoSinAceptar, FaltaLaTasaDeReferencia } from '../../../dominio/intereses/errores-de-intereses.js';
import { VERSION_DEL_AVISO } from '../../../dominio/intereses/aviso.js';
import {
  estanEncendidos,
  RECURSO_DE_INTERESES,
  type DependenciasDeIntereses,
} from '../../apoyo/intereses/dependencias-de-intereses.js';
import { dtoDeEstado, type EstadoDeInteresesDto } from '../../dto/intereses.dto.js';
import { CasoDeUsoConFuncion, exento, requiere } from '../../guardia-de-funciones.js';

async function estadoActual(dependencias: DependenciasDeIntereses, operador: Operador) {
  const { activaciones, configuracion } = dependencias;
  return dtoDeEstado(await activaciones.ultima(), {
    diasDeGracia: await configuracion.diasDeGracia(operador),
    referencia: await configuracion.referencia(operador),
  });
}

/** Cómo está el interés por mora en la empresa y con qué tasa de referencia se revisan los pactos. */
export class ObtenerEstadoDeIntereses extends CasoDeUsoConFuncion<void, EstadoDeInteresesDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected correr(operador: Operador): Promise<EstadoDeInteresesDto> {
    return estadoActual(this.dependencias, operador);
  }
}

export interface Encendido {
  motivo: string;
  versionDelAviso: string;
}

/**
 * Encenderlo no cobra nada a nadie: solo permite registrar pactos. Queda quién, cuándo, por qué y qué aviso aceptó.
 */
export class EncenderIntereses extends CasoDeUsoConFuncion<Encendido, EstadoDeInteresesDto> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  /**
   * @throws AvisoSinAceptar si no aceptó la versión vigente del aviso.
   * @throws FaltaLaTasaDeReferencia si la instalación no la ha registrado.
   */
  protected async correr(operador: Operador, { motivo, versionDelAviso }: Encendido): Promise<EstadoDeInteresesDto> {
    const { activaciones, configuracion, auditoria } = this.dependencias;
    if (versionDelAviso !== VERSION_DEL_AVISO) {
      throw new AvisoSinAceptar('Lea y acepte el aviso sobre el interés por mora.');
    }
    if (!(await configuracion.referencia(operador))) {
      throw new FaltaLaTasaDeReferencia(
        'Falta la tasa de referencia del Banco de Guatemala (promedio, fuente y fecha). La registra quien administra la instalación.',
      );
    }
    if (!(await estanEncendidos(activaciones))) {
      const anterior = await estadoActual(this.dependencias, operador);
      await activaciones.registrar({ encendido: true, motivo, versionDelAviso });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_INTERESES, registroId: operador.empresaId, accion: 'configurar' },
        ...{ motivo, anterior: { ...anterior, versionDelAvisoAceptado: versionDelAviso } },
      });
    }
    return estadoActual(this.dependencias, operador);
  }
}

/** Apagarlo detiene los cálculos; lo ya documentado sigue en la cartera. */
export class ApagarIntereses extends CasoDeUsoConFuncion<{ motivo: string }, EstadoDeInteresesDto> {
  readonly requisito = exento('Apagar siempre se puede, aunque la cartera esté apagada');

  constructor(private readonly dependencias: DependenciasDeIntereses) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador, { motivo }: { motivo: string }): Promise<EstadoDeInteresesDto> {
    const { activaciones, auditoria } = this.dependencias;
    if (await estanEncendidos(activaciones)) {
      const anterior = await estadoActual(this.dependencias, operador);
      await activaciones.registrar({ encendido: false, motivo, versionDelAviso: null });
      await auditoria.registrar({
        ...{ recurso: RECURSO_DE_INTERESES, registroId: operador.empresaId, accion: 'configurar' },
        ...{ motivo, anterior },
      });
    }
    return estadoActual(this.dependencias, operador);
  }
}
