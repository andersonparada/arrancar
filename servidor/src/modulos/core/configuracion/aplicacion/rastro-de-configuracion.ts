import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import type { DefinicionConfiguracion, NivelConfiguracion } from '../../modulos-sistema/definicion-modulo.js';
import { MotivoDeConfiguracionRequerido, NivelNoPermitido } from '../dominio/errores.js';
import type { Alcance } from './dto/variable.dto.js';
import type { ValoresDeInstalacion } from './puertos/catalogo-de-variables.js';
import type { RepositorioConfiguraciones } from './puertos/repositorio-configuraciones.js';
import { resolverValor, valoresPorNivel, type OrigenValor } from './resolucion.js';

interface Dependencias {
  repositorio: RepositorioConfiguraciones;
  instalacion: ValoresDeInstalacion;
  auditoria: Auditoria;
  unidadDeTrabajo: UnidadDeTrabajo;
}

/** El cambio de una variable: lo que hace falta para auditarlo si su definición lo pide. */
export interface CambioDeConfiguracion extends Pick<Alcance, 'destino'> {
  definicion: DefinicionConfiguracion;
  nivel: NivelConfiguracion;
  /** El valor que queda en el nivel; `null` si se restablece. */
  valorNuevo: unknown;
  usuarioId?: string;
  motivo?: string;
}

/** Cómo estaba la variable para la empresa en un momento. */
interface Situacion {
  /** El valor que regía, viniera del nivel que viniera. */
  vigente: unknown;
  origen: OrigenValor;
  /** Lo guardado en el nivel que se cambia; `null` si no había nada. */
  guardado: unknown;
}

interface Rastro {
  motivo: string;
  antes: Situacion;
  despues: Situacion;
}

/** Recurso de auditoría de la configuración de un módulo; los módulos que lo usan lo hacen permanente. */
export function recursoDeConfiguracion(definicion: DefinicionConfiguracion): string {
  return `${definicion.clave.split('.')[0]}.configuracion`;
}

/**
 * Aplica un cambio de configuración. Si la variable es `auditada` exige el motivo y, en la misma transacción
 * del cambio, deja en la auditoría el valor que regía (también el predeterminado o el heredado de otro nivel), el
 * nuevo y lo que había guardado en el nivel; si no, solo lo aplica.
 */
export class RastroDeConfiguracion {
  constructor(private readonly dependencias: Dependencias) {}

  /**
   * @throws MotivoDeConfiguracionRequerido si la variable es auditada y no hay motivo.
   * @throws NivelNoPermitido si es auditada y se cambia sin una empresa (a nivel de instalación).
   */
  async aplicar(cambio: CambioDeConfiguracion, aplicar: () => Promise<void>): Promise<void> {
    if (!cambio.definicion.auditada) return aplicar();
    const motivo = cambio.motivo?.trim();
    if (!motivo) throw new MotivoDeConfiguracionRequerido();
    await this.dependencias.unidadDeTrabajo.ejecutar(this.contextoDe(cambio), async () => {
      const antes = await this.situacion(cambio);
      await aplicar();
      const despues = await this.situacion(cambio);
      await this.registrar(cambio, { motivo, antes, despues });
      const { nivel, definicion } = cambio;
      await definicion.alCambiar?.({ nivel, valorAnterior: antes.vigente, valorNuevo: despues.vigente });
    });
  }

  private contextoDe({ destino, nivel, usuarioId }: CambioDeConfiguracion): ContextoEmpresa {
    if (!destino.cuentaId || !destino.empresaId || !usuarioId) throw new NivelNoPermitido(nivel);
    return { cuentaId: destino.cuentaId, empresaId: destino.empresaId, usuarioId };
  }

  private async situacion({ destino, nivel, definicion }: CambioDeConfiguracion): Promise<Situacion> {
    const { repositorio, instalacion } = this.dependencias;
    const guardados = await repositorio.listar(destino);
    const { valor, origen } = resolverValor(definicion, valoresPorNivel(definicion.clave, guardados, instalacion));
    const guardado = guardados.find((g) => g.nivel === nivel && g.clave === definicion.clave)?.valor ?? null;
    return { vigente: valor, origen, guardado };
  }

  private registrar(cambio: CambioDeConfiguracion, { motivo, antes, despues }: Rastro) {
    const { definicion, nivel, valorNuevo } = cambio;
    return this.dependencias.auditoria.registrar({
      recurso: recursoDeConfiguracion(definicion),
      registroId: definicion.clave,
      accion: 'configurar',
      motivo,
      anterior: {
        clave: definicion.clave,
        nivel,
        valorAnterior: antes.vigente,
        origenAnterior: antes.origen,
        guardadoEnElNivel: antes.guardado,
        valorNuevo,
        valorQueQueda: despues.vigente,
      },
    });
  }
}
