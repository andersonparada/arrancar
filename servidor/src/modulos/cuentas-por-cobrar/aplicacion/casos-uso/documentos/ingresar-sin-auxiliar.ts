import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ClaseSinCartera, PendienteSinCartera } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { proponerVencimiento } from '../../../dominio/vencimiento.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type { DocumentoNuevo, PlazoPorOmision, RepositorioDeDocumentos } from '../../puertos/puertos-de-documentos.js';
import type { LibroSinCartera } from '../../puertos/puertos-sin-cartera.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  libro: LibroSinCartera;
  documentos: RepositorioDeDocumentos;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
  auditoria: Auditoria;
  reloj: Reloj;
}

export interface SeleccionSinCartera {
  documentoId: string;
  clase: ClaseSinCartera;
}

export interface ResultadoDeIngresar {
  ingresados: number;
}

/**
 * Pasa a la cartera lo elegido en la bandeja «Por cobrar sin cartera» (§24.10-L1), todo o nada: Libro de ventas da de
 * baja el saldo (orden `dar_baja_sin_cartera`) y aquí nace, por ese saldo y no por el total, un cargo (lo por cobrar)
 * o un abono libre (el saldo a favor) con origen `sin_auxiliar`. Es la única excepción a R-1: ya hay una liquidación
 * que lo respalda. El cargo vence según las condiciones del cliente contadas desde su emisión.
 */
export class IngresarSinAuxiliar extends CasoDeUsoConFuncion<
  { documentos: readonly SeleccionSinCartera[] },
  ResultadoDeIngresar
> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws SinSaldoSinCartera, NoPuedeEntrarALaCartera (de Libro de ventas) */
  protected async correr(
    operador: Operador,
    { documentos }: { documentos: readonly SeleccionSinCartera[] },
  ): Promise<ResultadoDeIngresar> {
    const fecha = await this.dependencias.reloj.hoy(operador);
    // En orden de id: dos ingresos a la vez toman los candados en el mismo orden y no se bloquean entre sí.
    const enOrden = [...documentos].sort((a, b) => a.documentoId.localeCompare(b.documentoId));
    for (const seleccion of enOrden) await this.ingresar(operador, seleccion, fecha);
    return { ingresados: enOrden.length };
  }

  private async ingresar(operador: Operador, seleccion: SeleccionSinCartera, fecha: string): Promise<void> {
    const { libro, documentos, auditoria } = this.dependencias;
    const id = crypto.randomUUID();
    const pendiente = await libro.darDeBaja(operador, { ...seleccion, referenciaEnDestinoId: id, fecha });
    const nuevo = await documentos.agregar(await this.documentoDe(operador, { id, fecha, pendiente }));
    await auditoria.registrar({
      recurso: 'cuentas-por-cobrar.documentos',
      registroId: nuevo.id,
      accion: 'crear',
      anterior: datosDeDocumentoDto(nuevo),
    });
  }

  /** El cargo o el abono libre por lo que se dio de baja (el saldo, no el total). */
  private async documentoDe(
    operador: Operador,
    { id, fecha, pendiente }: { id: string; fecha: string; pendiente: PendienteSinCartera },
  ): Promise<DocumentoNuevo> {
    const esCargo = pendiente.clase === 'por_cobrar_sin_cartera';
    return {
      id,
      origen: 'sin_auxiliar',
      ingresadoEl: fecha,
      documentoId: pendiente.documentoId,
      tipo: pendiente.tipo,
      clase: esCargo ? 'cargo' : 'abono',
      clienteId: pendiente.clienteId!,
      serie: pendiente.serie,
      numero: pendiente.numero,
      documentoAfectadoId: null,
      fechaEmision: pendiente.fechaEmision,
      vencimiento: esCargo ? await this.vencimientoDe(operador, pendiente) : null,
      totalCentavos: pendiente.saldoCentavos,
    };
  }

  private async vencimientoDe(operador: Operador, pendiente: PendienteSinCartera): Promise<string> {
    const { condiciones, plazo } = this.dependencias;
    const { diasDeCredito } = await condiciones.de(pendiente.clienteId!);
    return proponerVencimiento({
      fechaEmision: pendiente.fechaEmision,
      diasDeCredito,
      mesesPorOmision: await plazo.meses(operador),
    });
  }
}
