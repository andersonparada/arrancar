import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { nombreDelModulo } from '../../../dominio/conceptos-reservados.js';
import { MonedaDeLaCuentaDistinta } from '../../../dominio/errores-de-moneda.js';
import { NotaMarcadaNoLigable } from '../../../dominio/errores-de-cheque-de-apertura.js';
import { ModuloDeOrigenInactivo } from '../../../dominio/errores-de-origen.js';
import { ligarNotaDeCredito } from '../../../dominio/ligadura-de-cheque-de-apertura.js';
import { Movimiento } from '../../../dominio/movimiento.js';
import type { ConceptosDeMovimientos } from '../../conceptos-de-movimientos.js';
import type { DesgloseDeMovimientos } from '../../desglose-de-movimientos.js';
import type { MovimientoDto } from '../../dto/movimiento.dto.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { ModulosDeOrigen } from '../../puertos/modulos-de-origen.js';
import type { RepositorioMovimientos } from '../../puertos/repositorio-movimientos.js';

type Orden = OrdenesEntreModulos['bancos.ligar_nota_de_credito_al_origen'];

export interface DependenciasDeLigarNotaDeCredito {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasMovimientos;
  repositorio: RepositorioMovimientos;
  conceptos: ConceptosDeMovimientos;
  desglose: DesgloseDeMovimientos;
  auditoria: Auditoria;
  modulosDeOrigen: ModulosDeOrigen;
}

/**
 * La orden `bancos.ligar_nota_de_credito_al_origen`: una nota de crédito que ya existía pasa a ser del documento que la
 * reclama (el depósito de caja que confirma con ella). Bloquea la nota, pone el origen, le pone el concepto `deposito_de_efectivo_cobrado`, quita su desglose y deja rastro (`corregir` en
 * `bancos.movimientos`) con la nota como estaba. Desde ahí Bancos avisa al módulo ante todo cambio.
 */
export class LigarNotaDeCreditoAlOrigen {
  constructor(private readonly dependencias: DependenciasDeLigarNotaDeCredito) {}

  /**
   * @throws RecursoNoEncontrado si la nota no existe.
   * @throws NotaMarcadaNoLigable si está marcada para otro módulo.
   * @throws MonedaDeLaCuentaDistinta si la nota es de una cuenta en moneda extranjera.
   * @throws ModuloDeOrigenInactivo si el módulo que lo pide está apagado.
   * @throws PagoSustitutoConOrigen si ya tiene origen; NotaDeCreditoNoLigable si no es un crédito suelto y vigente.
   */
  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    const { unidadDeTrabajo, modulosDeOrigen } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      if (!(await modulosDeOrigen.estaActivo(operador, datos.origen.modulo))) {
        throw new ModuloDeOrigenInactivo(datos.origen.modulo);
      }
      const anterior = await this.ligar(operador, datos);
      return { cuentaBancariaId: anterior.cuentaBancariaId };
    });
  }

  private async ligar(operador: Operador, datos: Orden['datos']): Promise<MovimientoDto> {
    const { consultas, repositorio, auditoria, conceptos, desglose } = this.dependencias;
    const movimiento = await repositorio.bloquear(Identificador.desde(datos.movimientoId));
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    const anterior = await consultas.obtener(datos.movimientoId);
    if (anterior.marcadaParaModulo) throw new NotaMarcadaNoLigable();
    if (anterior.moneda !== 'GTQ') throw new MonedaDeLaCuentaDistinta({ esperada: 'GTQ', cuenta: anterior.moneda });
    const concepto = await conceptos.deSistema(operador, 'deposito_de_efectivo_cobrado');
    const ligada = ligarNotaDeCredito(movimiento.instantanea(), {
      origen: datos.origen,
      conceptoId: concepto.id.valor,
    });
    await repositorio.guardar(Movimiento.reconstruir(ligada));
    await desglose.quitar(operador, anterior.id);
    await auditoria.registrar({
      recurso: 'bancos.movimientos',
      registroId: anterior.id,
      accion: 'corregir',
      anterior,
      motivo: `Ligada al documento ${datos.origen.documentoId} de ${nombreDelModulo(datos.origen.modulo)}`,
    });
    return anterior;
  }
}
