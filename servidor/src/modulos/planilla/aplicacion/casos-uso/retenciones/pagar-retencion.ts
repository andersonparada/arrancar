import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { NombreDelBeneficiarioCambiado } from '../../../dominio/embargos/errores-de-pago-de-retencion.js';
import { prepararPago, type PagoPreparado } from '../../../dominio/embargos/preparar-pago-de-retencion.js';
import { MontosSinPermiso } from '../../../dominio/errores-de-puesto.js';
import type { AvisoDePago } from '../../../dominio/pagos/avisos-de-pago.js';
import type { VistaDeDescuentos } from '../../dto/descuento.dto.js';
import type { PagoDeRetencionDto } from '../../dto/pago-de-retencion.dto.js';
import type { DestinoDelPago, PagoPorRegistrar } from '../../puertos/puertos-de-pagos-de-retenciones.js';
import { ejecutarUnaVez } from '../../operacion-idempotente.js';
import { fechaDeOperacion } from '../pagos/dependencias-de-pagos.js';
import { aPagoDeRetencionDto } from './a-dto-de-pago-de-retencion.js';
import { avisosAlPagar } from './avisos-al-pagar.js';
import {
  RECURSO_DE_PAGOS_DE_RETENCIONES,
  pagoVisible,
  type DependenciasDeRetenciones,
} from './dependencias-de-retenciones.js';
import { estadoDeLasRetenciones, type LineaConEstado } from './estado-de-las-retenciones.js';
import {
  medioDelPago,
  ordenarLaNotaDeRetencion,
  type DatosDeLaSalida,
  type MedioDelPago,
  type SolicitudDePagoDeRetencion,
} from './salida-del-dinero.js';

const CLAVE_DEL_CORRELATIVO = 'planilla.pagos-de-retenciones';

export interface PedidoDePago {
  solicitud: SolicitudDePagoDeRetencion;
  vista: VistaDeDescuentos;
}

interface Registrado {
  pagoId: string;
  avisos: AvisoDePago[];
}

/**
 * Paga a un tercero lo retenido que no está en disputa (§43.6). El monto y el receptor los pone el servidor; la base
 * vuelve a comprobar quién puede pagar, cuánto y con qué fecha. Todo, con la nota de Bancos, va en una transacción.
 */
export class PagarRetencion {
  constructor(private readonly dependencias: DependenciasDeRetenciones) {}

  /**
   * @throws MontosSinPermiso, RequiereBancos, PagoSinBancoConBancosActivo, RetencionNoPagable, PagaOtraPersona,
   *   NombreDelBeneficiarioCambiado, FechaDePagoInvalida, PeriodoContableCerrado y lo que rechacen la base o Bancos.
   */
  async ejecutar(operador: Operador, pedido: PedidoDePago): Promise<PagoDeRetencionDto> {
    const { vista, solicitud } = pedido;
    if (!vista.verMontos) throw new MontosSinPermiso('Para pagar lo retenido necesita el permiso de ver montos.');
    const { unidadDeTrabajo, operaciones, pagos } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      let avisos: AvisoDePago[] = [];
      const identidad = { empresaId: operador.empresaId, usuarioId: operador.usuarioId };
      const unaVez = { ...identidad, clave: solicitud.claveDeIdempotencia, operacion: 'pagar_retencion' };
      // Solo se guarda el identificador: la respuesta se vuelve a leer con los permisos de quien pregunta.
      const { pagoId } = await ejecutarUnaVez(operaciones, unaVez, async () => {
        const registrado: Registrado = await this.registrar(operador, pedido);
        avisos = registrado.avisos;
        return { pagoId: registrado.pagoId };
      });
      return aPagoDeRetencionDto(await pagoVisible(pagos, { id: pagoId, vista }), { vista, avisos });
    });
  }

  private async registrar(operador: Operador, { solicitud, vista }: PedidoDePago): Promise<Registrado> {
    const medio = await medioDelPago(this.dependencias, operador, solicitud);
    const fecha = await fechaDeOperacion(this.dependencias, operador, solicitud.fecha);
    const { elegidas, preparado } = await this.preparar(operador, { solicitud, vista });
    const destino = await this.destinoVigente(preparado);
    const { numero, anio } = await this.dependencias.correlativos.siguiente(CLAVE_DEL_CORRELATIVO, fecha);
    const reservado = { id: crypto.randomUUID(), numero, anio };
    const planillaIds = [...new Set(elegidas.map(({ linea }) => linea.planillaId))];
    const salida = { solicitud, preparado, destino, reservado, planillaIds, fecha };
    const nota = medio.forma === 'transferencia' ? await this.ordenar(operador, salida) : null;
    const pago = this.pagoDe(operador, { ...salida, medio, movimientoId: nota?.movimientoId ?? null, elegidas });
    await this.dependencias.pagos.guardar(pago, preparado.renglones);
    await this.auditar(reservado.id, vista);
    const deBancos = (nota?.avisos ?? []).map((detalle) => ({ codigo: 'aviso_de_bancos', detalle }));
    return { pagoId: reservado.id, avisos: [...deBancos, ...avisosAlPagar(elegidas)] };
  }

  private ordenar(operador: Operador, salida: DatosDeLaSalida) {
    return ordenarLaNotaDeRetencion(this.dependencias, operador, salida);
  }

  /** Toma los candados antes de medir y arma el pago con lo que hoy se puede pagar. */
  private async preparar(operador: Operador, { solicitud, vista }: PedidoDePago) {
    const lineaIds = [...new Set(solicitud.lineaIds)];
    await this.dependencias.pagos.bloquear({ descuentoIds: [], lineaIds });
    const opciones = { conEmbargos: vista.verEmbargos };
    const estado = await estadoDeLasRetenciones(this.dependencias, operador, opciones);
    const porId = new Map(estado.lineas.map((linea) => [linea.linea.lineaId, linea]));
    const elegidas = lineaIds.map((id): LineaConEstado => {
      const linea = porId.get(id);
      if (!linea) throw new RecursoNoEncontrado('La línea retenida');
      return linea;
    });
    const preparado = prepararPago(
      elegidas.map(({ linea, estado: suyo, presentacion }) => ({ linea, estado: suyo, ...presentacion })),
      { motivo: solicitud.motivoDeSeparacion ?? null, sinExcepcion: estado.sinExcepcion },
    );
    return { elegidas, preparado };
  }

  /** A quién se entrega hoy. Si el tercero cambió de nombre, hay que guardar la entrega de nuevo. */
  private async destinoVigente(preparado: PagoPreparado): Promise<DestinoDelPago> {
    const destino = await this.dependencias.pagos.destino(preparado.descuentoId);
    if (destino.entrega === 'al_beneficiario' && destino.receptor !== destino.nombreDeHoy) {
      throw new NombreDelBeneficiarioCambiado();
    }
    return destino;
  }

  private pagoDe(
    operador: Operador,
    datos: DatosDeLaSalida & { medio: MedioDelPago; movimientoId: string | null; elegidas: LineaConEstado[] },
  ): PagoPorRegistrar {
    const { solicitud, preparado, destino, reservado, medio, movimientoId, elegidas, fecha } = datos;
    const { presentacion } = elegidas[0]!;
    const { deEmbargo, beneficiarioId, montoCentavos, coincidencias, separacion, motivoDeSeparacion } = preparado;
    return {
      ...reservado,
      ...medio,
      empresaId: operador.empresaId,
      descuentoId: deEmbargo ? preparado.descuentoId : null,
      localidadId: deEmbargo ? presentacion.localidadId : null,
      grupoDePagoId: deEmbargo ? presentacion.grupoDePagoId : null,
      entrega: destino.entrega,
      receptor: destino.receptor,
      cuentaDeEntrega: destino.cuentaDeEntrega,
      comprobanteNumero: solicitud.comprobante?.numero ?? null,
      comprobanteFecha: solicitud.comprobante?.fecha ?? null,
      ...{ beneficiarioId, montoCentavos, coincidencias, separacion, motivoDeSeparacion, movimientoId, fecha },
    };
  }

  private async auditar(pagoId: string, vista: VistaDeDescuentos): Promise<void> {
    const pago = await pagoVisible(this.dependencias.pagos, { id: pagoId, vista });
    await this.dependencias.auditoria.registrar({
      recurso: RECURSO_DE_PAGOS_DE_RETENCIONES,
      registroId: pagoId,
      accion: 'pagar',
      anterior: aPagoDeRetencionDto(pago, { vista }),
    });
  }
}
