import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { nombreDelModulo } from '../../../dominio/conceptos-reservados.js';
import { ModuloDeOrigenInactivo } from '../../../dominio/errores-de-origen.js';
import { ligarNotaDeCredito } from '../../../dominio/ligadura-de-cheque-de-apertura.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { ModulosDeOrigen } from '../../puertos/modulos-de-origen.js';
import type { RepositorioMovimientos } from '../../puertos/repositorio-movimientos.js';

type Orden = OrdenesEntreModulos['bancos.ligar_nota_de_credito_al_origen'];

export interface DependenciasDeLigarNotaDeCredito {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasMovimientos;
  repositorio: RepositorioMovimientos;
  auditoria: Auditoria;
  modulosDeOrigen: ModulosDeOrigen;
}

/**
 * La orden `bancos.ligar_nota_de_credito_al_origen`: una nota de crédito que ya existía pasa a ser del documento que la
 * reclama (el depósito de caja que confirma con ella). Bloquea la nota, pone el origen y deja rastro (`corregir` en
 * `bancos.movimientos`) con la nota como estaba. Desde ahí Bancos avisa al módulo ante todo cambio.
 */
export class LigarNotaDeCreditoAlOrigen {
  constructor(private readonly dependencias: DependenciasDeLigarNotaDeCredito) {}

  /**
   * @throws RecursoNoEncontrado si la nota no existe.
   * @throws ModuloDeOrigenInactivo si el módulo que lo pide está apagado.
   * @throws PagoSustitutoConOrigen si ya tiene origen; NotaDeCreditoNoLigable si no es un crédito suelto y vigente.
   */
  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, consultas, repositorio, auditoria, modulosDeOrigen } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await modulosDeOrigen.estaActivo(operador, datos.origen.modulo))) {
        throw new ModuloDeOrigenInactivo(datos.origen.modulo);
      }
      const movimiento = await repositorio.bloquear(Identificador.desde(datos.movimientoId));
      if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
      const anterior = await consultas.obtener(datos.movimientoId);
      const ligada = ligarNotaDeCredito(movimiento.instantanea(), datos.origen);
      await repositorio.guardar(Movimiento.reconstruir(ligada));
      await auditoria.registrar({
        recurso: 'bancos.movimientos',
        registroId: anterior.id,
        accion: 'corregir',
        anterior,
        motivo: `Ligada al documento ${datos.origen.documentoId} de ${nombreDelModulo(datos.origen.modulo)}`,
      });
      return { cuentaBancariaId: anterior.cuentaBancariaId };
    });
  }
}
