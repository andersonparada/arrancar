import type { Auditoria } from '../../compartido/aplicacion/auditoria.js';
import type { ContextoEmpresa } from '../../compartido/aplicacion/contexto-empresa.js';
import type { UnidadDeTrabajo } from '../../compartido/aplicacion/unidad-de-trabajo.js';
import type { DefinicionConfiguracion, NivelConfiguracion } from '../../modulos-sistema/definicion-modulo.js';
import { MotivoDeConfiguracionRequerido, NivelNoPermitido } from '../dominio/errores.js';
import type { Alcance } from './dto/variable.dto.js';
import type { RepositorioConfiguraciones } from './puertos/repositorio-configuraciones.js';

interface Dependencias {
  repositorio: RepositorioConfiguraciones;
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

/** Recurso de auditoría de la configuración de un módulo; los módulos que lo usan lo hacen permanente. */
export function recursoDeConfiguracion(definicion: DefinicionConfiguracion): string {
  return `${definicion.clave.split('.')[0]}.configuracion`;
}

/**
 * Aplica un cambio de configuración. Si la variable es `auditada` exige el motivo y, en la misma transacción
 * del cambio, deja en la auditoría el valor de antes y el de después; si no, solo lo aplica.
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
      const valorAnterior = await this.valorGuardado(cambio);
      await aplicar();
      await this.registrar(cambio, { motivo, valorAnterior });
      await cambio.definicion.alCambiar?.({ nivel: cambio.nivel, valorAnterior, valorNuevo: cambio.valorNuevo });
    });
  }

  private contextoDe({ destino, nivel, usuarioId }: CambioDeConfiguracion): ContextoEmpresa {
    if (!destino.cuentaId || !destino.empresaId || !usuarioId) throw new NivelNoPermitido(nivel);
    return { cuentaId: destino.cuentaId, empresaId: destino.empresaId, usuarioId };
  }

  private async valorGuardado({ destino, nivel, definicion }: CambioDeConfiguracion): Promise<unknown> {
    const guardados = await this.dependencias.repositorio.listar(destino);
    return guardados.find((g) => g.nivel === nivel && g.clave === definicion.clave)?.valor ?? null;
  }

  private registrar(cambio: CambioDeConfiguracion, { motivo, valorAnterior }: Record<string, unknown>) {
    const { definicion, nivel, valorNuevo } = cambio;
    return this.dependencias.auditoria.registrar({
      recurso: recursoDeConfiguracion(definicion),
      registroId: definicion.clave,
      accion: 'configurar',
      motivo: String(motivo),
      anterior: { clave: definicion.clave, nivel, valorAnterior, valorNuevo },
    });
  }
}
