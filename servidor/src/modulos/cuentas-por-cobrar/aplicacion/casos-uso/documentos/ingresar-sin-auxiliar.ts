import type { PublicadorEventos } from '../../../../core/compartido/aplicacion/publicador-eventos.js';
import type { Auditoria } from '../../../../core/compartido/aplicacion/auditoria.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { Reloj } from '../../../../core/compartido/aplicacion/reloj.js';
import type { ClaseSinCartera, PendienteSinCartera } from '../../../../core/contratos/libro-de-ventas.contratos.js';
import { avisoDeLimiteTrasIngresar } from '../../../dominio/avisos.js';
import { DocumentoIngresadoSinAuxiliar } from '../../../dominio/eventos-de-sin-cartera.js';
import { proponerVencimiento } from '../../../dominio/vencimiento.js';
import { datosDeDocumentoDto } from '../../dto/documento-por-cobrar.dto.js';
import type { CondicionesDeClientes } from '../../puertos/puertos-de-condiciones.js';
import type {
  DocumentoNuevo,
  PlazoPorOmision,
  RepositorioDeDocumentos,
  SaldosDeClientes,
} from '../../puertos/puertos-de-documentos.js';
import type { LibroSinCartera } from '../../puertos/puertos-sin-cartera.js';
import { CasoDeUsoConFuncion, requiere, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  libro: LibroSinCartera;
  documentos: RepositorioDeDocumentos;
  condiciones: CondicionesDeClientes;
  plazo: PlazoPorOmision;
  saldos: SaldosDeClientes;
  auditoria: Auditoria;
  publicadorEventos: PublicadorEventos;
  reloj: Reloj;
}

export interface SeleccionSinCartera {
  documentoId: string;
  clase: ClaseSinCartera;
}

export interface ResultadoDeIngresar {
  ingresados: number;
  /** Uno por cliente que quedó sobre su límite de crédito; no bloquean. */
  avisos: string[];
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
    const clientes = new Map<string, string>();
    for (const seleccion of enOrden) {
      const pendiente = await this.ingresar(operador, seleccion, fecha);
      clientes.set(pendiente.clienteId!, pendiente.clienteNombre ?? 'El cliente');
    }
    return { ingresados: enOrden.length, avisos: await this.avisosDeLimite(clientes) };
  }

  private async avisosDeLimite(clientes: ReadonlyMap<string, string>): Promise<string[]> {
    const { condiciones, saldos } = this.dependencias;
    const avisos: string[] = [];
    for (const [clienteId, nombre] of clientes) {
      const { limiteCentavos } = await condiciones.de(clienteId);
      if (limiteCentavos === null) continue;
      avisos.push(...avisoDeLimiteTrasIngresar(nombre, await saldos.saldoCentavos(clienteId), limiteCentavos));
    }
    return avisos;
  }

  private async ingresar(
    operador: Operador,
    seleccion: SeleccionSinCartera,
    fecha: string,
  ): Promise<PendienteSinCartera> {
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
    await this.publicar(operador, { nuevoId: nuevo.id, pendiente, fecha });
    return pendiente;
  }

  private publicar(
    operador: Operador,
    { nuevoId, pendiente, fecha }: { nuevoId: string; pendiente: PendienteSinCartera; fecha: string },
  ): Promise<void> {
    const { clase, documentoId, saldoCentavos: montoCentavos } = pendiente;
    const datos = { empresaId: operador.empresaId, idEnCartera: nuevoId, documentoId, clase, montoCentavos, fecha };
    return this.dependencias.publicadorEventos.publicar([new DocumentoIngresadoSinAuxiliar(datos)]);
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
