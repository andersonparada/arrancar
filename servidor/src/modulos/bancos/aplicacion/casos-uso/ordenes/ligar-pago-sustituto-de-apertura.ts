import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import type { AvisoDeBancos } from '../../../../core/contratos/bancos.contratos.js';
import type { OrdenesEntreModulos } from '../../../../core/contratos/mediador.contratos.js';
import { aCentavos, deCentavos } from '../../../dominio/centavos.js';
import { nombreDelModulo } from '../../../dominio/conceptos-reservados.js';
import { PagoSustitutoMarcado, PagoSustitutoNoLigable } from '../../../dominio/errores-de-cheque-de-apertura.js';
import { ModuloDeOrigenInactivo } from '../../../dominio/errores-de-origen.js';
import { avisoDeMontoDistintoDelPagoSustituto } from '../../avisos-de-cheque-de-apertura.js';
import type { ConceptosDeMovimientos } from '../../conceptos-de-movimientos.js';
import type { DesgloseDeMovimientos } from '../../desglose-de-movimientos.js';
import type { MovimientoDto } from '../../dto/movimiento.dto.js';
import type { CargaInicial } from '../../puertos/carga-inicial.js';
import type { ConsultasMovimientos } from '../../puertos/consultas-movimientos.js';
import type { ModulosDeOrigen } from '../../puertos/modulos-de-origen.js';
import type { RepositorioMovimientos } from '../../puertos/repositorio-movimientos.js';
import type { RevisorDeCambios } from '../../revisor-de-cambios.js';

type Orden = OrdenesEntreModulos['bancos.ligar_pago_sustituto_de_apertura'];

export interface DependenciasDeLigarPagoSustituto {
  unidadDeTrabajo: UnidadDeTrabajo;
  consultas: ConsultasMovimientos;
  repositorio: RepositorioMovimientos;
  conceptos: ConceptosDeMovimientos;
  desglose: DesgloseDeMovimientos;
  auditoria: Auditoria;
  modulosDeOrigen: ModulosDeOrigen;
  cargaInicial: CargaInicial;
  revisor: RevisorDeCambios;
}

/**
 * La orden `bancos.ligar_pago_sustituto_de_apertura` (diseño CP-AP §2.7): el movimiento con que se pagó, después del
 * corte, la factura de un cheque de apertura anulado pasa a ser de la decisión que lo pide, con el concepto
 * `pago_a_proveedor`. Deja rastro (`corregir` en `bancos.cheques`) con el movimiento como estaba. Un monto distinto
 * del esperado solo avisa. Antes de guardar avisa a los demás módulos que el movimiento se reclasifica (con un costo
 * asignado, Cultivos lo rechaza).
 */
export class LigarPagoSustitutoDeApertura {
  constructor(private readonly dependencias: DependenciasDeLigarPagoSustituto) {}

  /**
   * @throws RecursoNoEncontrado si el movimiento no existe.
   * @throws ModuloDeOrigenInactivo si el módulo que lo pide está apagado.
   * @throws PagoSustitutoConOrigen si el movimiento ya tiene origen.
   * @throws PagoSustitutoMarcado si es una nota marcada para Cuentas por pagar.
   * @throws PagoSustitutoNoLigable si no es un débito vigente, posterior al corte y fuera de la carga inicial.
   * También lo que rechace quien escucha `bancos.movimiento_por_cambiar`.
   */
  ejecutar(operador: Operador, datos: Orden['datos']): Promise<Orden['respuesta']> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      await this.exigirModuloActivo(operador, datos.origen.modulo);
      const anterior = await this.ligar(operador, datos);
      return this.respuesta(anterior, datos.montoEsperadoCentavos);
    });
  }

  private async ligar(operador: Operador, datos: Orden['datos']): Promise<MovimientoDto> {
    const { repositorio, consultas, conceptos, desglose, revisor } = this.dependencias;
    const movimiento = await repositorio.bloquear(Identificador.desde(datos.movimientoId));
    if (!movimiento) throw new RecursoNoEncontrado('El movimiento');
    const anterior = await consultas.obtener(datos.movimientoId);
    if (anterior.marcadaParaModulo) throw new PagoSustitutoMarcado();
    const concepto = await conceptos.deSistema(operador, 'pago_a_proveedor');
    const primerDia = await this.primerDiaPosteriorAlCorte(operador);
    movimiento.ligarPagoSustituto({ origen: datos.origen, conceptoId: concepto.id.valor, primerDia });
    await revisor.revisar(operador, { movimiento: anterior, cambio: 'reclasificar' });
    await repositorio.guardar(movimiento);
    await desglose.quitar(operador, anterior.id);
    await this.dejarRastro(datos.origen, anterior);
    return anterior;
  }

  private dejarRastro(origen: Orden['datos']['origen'], anterior: MovimientoDto): Promise<void> {
    const motivo = `Ligado como pago sustituto de la decisión ${origen.documentoId} de ${nombreDelModulo(origen.modulo)}`;
    return this.dependencias.auditoria.registrar({
      recurso: 'bancos.cheques',
      registroId: anterior.id,
      accion: 'corregir',
      anterior,
      motivo,
    });
  }

  private async primerDiaPosteriorAlCorte(operador: Operador): Promise<string> {
    const { fechaDeInicio } = await this.dependencias.cargaInicial.obtener(operador);
    if (!fechaDeInicio) throw new PagoSustitutoNoLigable();
    return fechaDeInicio;
  }

  private async exigirModuloActivo(operador: Operador, modulo: string): Promise<void> {
    if (!(await this.dependencias.modulosDeOrigen.estaActivo(operador, modulo)))
      throw new ModuloDeOrigenInactivo(modulo);
  }

  private respuesta(pago: MovimientoDto, esperadoCentavos: number): Orden['respuesta'] {
    const montoCentavos = aCentavos(pago.monto);
    const avisos: AvisoDeBancos[] =
      montoCentavos === esperadoCentavos
        ? []
        : [avisoDeMontoDistintoDelPagoSustituto(pago.monto, deCentavos(esperadoCentavos))];
    return { fecha: pago.fecha, montoCentavos, cuentaBancariaId: pago.cuentaBancariaId, avisos };
  }
}
