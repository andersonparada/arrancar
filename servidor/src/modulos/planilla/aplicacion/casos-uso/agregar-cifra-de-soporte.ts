import { AccesoDenegado } from '../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { NuevaCifra } from '../../dominio/cifras.js';
import type { BitacoraDeCifras } from '../puertos/bitacora-de-cifras.js';
import type { RepositorioDeVigencias } from '../puertos/repositorio-de-vigencias.js';

export interface DependenciasDeCifra<F extends { id: string; version: number }> {
  unidadDeTrabajo: UnidadDeTrabajo;
  repositorio: RepositorioDeVigencias<F>;
  bitacora: BitacoraDeCifras;
}

/**
 * Soporte agrega una cifra de la ley (`docs/modulos/diseno-planilla.md` §3.4). Nunca se cambia ni se borra una fila: una
 * cifra mal cargada se corrige con otra de la misma vigencia y versión mayor. Cada alta queda en la bitácora de
 * superacceso dentro de la misma transacción. Cada tabla aporta cómo verificar, qué había antes y cómo se resume.
 */
export abstract class AgregarCifraDeSoporte<F extends { id: string; version: number }> {
  constructor(private readonly dependencias: DependenciasDeCifra<F>) {}

  /** Nombre de la tabla para la bitácora. */
  protected abstract readonly tabla: string;
  protected abstract verificar(nueva: NuevaCifra<F>): void;
  /** La fila que regía antes de esta alta para la misma cifra y vigencia (la de versión mayor), o `null`. */
  protected abstract anteriorDe(historial: readonly F[], nueva: NuevaCifra<F>): F | null;
  /** Cifra, vigencia, versión y valor, en el formato de la bitácora. */
  protected abstract resumen(fila: F | NuevaCifra<F>): Record<string, unknown>;

  /**
   * @throws AccesoDenegado si quien llama no es de soporte.
   * @throws VigenciaInvalida | ParametroLegalInvalido si la cifra no cumple sus reglas.
   */
  async ejecutar(operador: Operador, nueva: NuevaCifra<F>): Promise<F> {
    if (!operador.esSuperacceso) throw new AccesoDenegado('Solo el equipo de soporte puede cargar cifras de la ley.');
    this.verificar(nueva);
    const { unidadDeTrabajo, repositorio, bitacora } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const anterior = this.anteriorDe(await repositorio.listar(), nueva);
      const creada = await repositorio.agregar(nueva);
      await bitacora.registrarAgregada({
        usuarioId: operador.usuarioId,
        detalle: {
          tabla: this.tabla,
          ...this.resumen(creada),
          anterior: anterior ? this.resumen(anterior) : null,
        },
      });
      return creada;
    });
  }
}
