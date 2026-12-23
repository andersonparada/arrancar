import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CalculoDeLineas, type ProductoParaVender } from '../../../dominio/calculo-de-lineas.js';
import type { Caja } from '../../../dominio/caja.js';
import {
  CajaDirectaConCajaEncendida,
  FormaInactiva,
  FormaNoPermitida,
  FuncionApagada,
  FuncionesSinConfigurar,
  TurnoNoAbierto,
  VentaInvalida,
} from '../../../dominio/errores-de-ventas.js';
import type { PropiedadesDeForma } from '../../../dominio/forma-de-venta.js';
import { motivoDeControl } from '../../../dominio/motivo-y-fecha-de-venta.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import type { ResolutorDeCondicion } from './condiciones-de-la-venta.js';
import type { ResolutorDeCobroDirecto } from './resolutor-de-cobro-directo.js';
import type { ResolutorDeDescuento } from './resolutor-de-descuento.js';
import type { ResolutorDeFecha } from './resolutor-de-fecha.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

/** Los resolutores que deciden lo que una venta necesita más allá de sus líneas. */
export interface ResolutoresDeVenta {
  descuentos: ResolutorDeDescuento;
  fechas: ResolutorDeFecha;
  cobrosDirectos: ResolutorDeCobroDirecto;
  condiciones: ResolutorDeCondicion;
}

/** Revisa y calcula una venta de control: todo menos el número, que se toma al final (§25.4). */
export class PrepararVenta {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly resolutores: ResolutoresDeVenta,
  ) {}

  async preparar(entrada: EntradaDeVenta): Promise<VentaPreparada> {
    const { operador, solicitud, caja } = entrada;
    const funciones = await this.funcionesDe(entrada);
    const turnoId = await this.turnoDe(caja);
    const forma = await this.formaDe(entrada);
    const { calculo, sinExistencia } = await this.calcular(entrada, funciones);
    const { inscrita, motivo } = await this.motivoDe(entrada);
    const { fecha, retrofecha } = await this.resolutores.fechas.resolver(entrada);
    const fiscal = await this.dependencias.paraVender.fotoFiscalDeLaEmpresa(operador.empresaId, fecha.fecha);
    const descuentoAutorizado = await this.resolutores.descuentos.resolver({ entrada, calculo });
    const cliente = await this.clienteDe(solicitud.clienteId);
    const condiciones = await this.resolutores.condiciones.resolver({
      ...{ entrada, calculo, funciones, forma, inscrita, fecha: fecha.fecha },
      clienteId: cliente.id,
    });
    const cobroDirecto = await this.cobroDirectoDe(entrada, condiciones.pagadoEnCentavos);
    return {
      ...{ caja, turnoId, forma, calculo, sinExistencia, fecha, retrofecha, motivo, inscrita, fiscal, cliente },
      ...condiciones,
      descuentoAutorizado,
      cobroDirecto,
    };
  }

  /** En la caja directa las reglas del dinero van sobre lo que de verdad se recibe (§24.8-E). */
  private cobroDirectoDe({ operador, solicitud, caja }: EntradaDeVenta, recibido: number) {
    if (!caja.esDirecta || recibido === 0) return Promise.resolve(null);
    return this.resolutores.cobrosDirectos.resolver({
      ...{ operador, cajaId: solicitud.cajaId, referencia: solicitud.claveDeIdempotencia },
      pagos: solicitud.pagos,
      montoEnCentavos: recibido,
      autorizacionId: solicitud.autorizacionDeCobroDirectoId,
    });
  }

  private async motivoDe({ operador, solicitud }: EntradaDeVenta) {
    const inscrita = await this.dependencias.paraVender.estaInscrita(operador.empresaId);
    const pedido = { motivo: solicitud.motivoDeControl, texto: solicitud.motivoDeControlTexto };
    return { inscrita, motivo: motivoDeControl(pedido, { inscrita, entrega: solicitud.entrega }) };
  }

  /** Con la caja encendida se vende con turno; la directa solo se usa con la caja apagada (§24.3). */
  private async funcionesDe({ caja, solicitud }: EntradaDeVenta): Promise<FuncionesDeLaEmpresa> {
    const funciones = await this.dependencias.paraVender.funciones();
    if (!funciones) throw new FuncionesSinConfigurar('La empresa no tiene configuradas sus funciones de ventas.');
    const alFiado = solicitud.condicion === 'credito' && solicitud.pagos.length === 0;
    if (caja.esDirecta && funciones.caja && !alFiado) {
      throw new CajaDirectaConCajaEncendida('Con la caja encendida, la venta directa solo se hace a crédito sin pago.');
    }
    if (!caja.esDirecta && !funciones.caja) {
      throw new FuncionApagada('La caja está apagada para esta empresa: venda en la caja «Venta directa».');
    }
    return funciones;
  }

  private async turnoDe(caja: Caja): Promise<string | null> {
    if (caja.esDirecta) return null;
    const turnoId = await this.dependencias.paraVender.turnoAbierto(caja.id.valor);
    if (!turnoId) throw new TurnoNoAbierto('La caja no tiene un turno abierto: ábralo para vender.');
    return turnoId;
  }

  /** La forma de control, activa y permitida para esa caja y ese usuario (§3.3). */
  private async formaDe({ operador, solicitud, caja }: EntradaDeVenta): Promise<Readonly<PropiedadesDeForma>> {
    const forma = await this.dependencias.formas.buscar(Identificador.desde(solicitud.formaId));
    if (!forma) throw new RecursoNoEncontrado('La forma de venta');
    if (!forma.activa) throw new FormaInactiva('La forma de venta está inactiva.');
    if (!forma.admiteVenderEn({ cajaId: caja.id.valor, usuarioId: operador.usuarioId })) {
      throw new FormaNoPermitida('Esa forma de venta no se ofrece a esta caja o a este usuario.');
    }
    return forma.instantanea();
  }

  private async calcular({ operador, solicitud }: EntradaDeVenta, funciones: FuncionesDeLaEmpresa) {
    const { paraVender, controles } = this.dependencias;
    const ids = [...new Set(solicitud.lineas.map((linea) => linea.productoId))];
    const productos = await paraVender.productos(ids);
    const controlaExistencias =
      funciones.controlDeExistencias && (await paraVender.inventariosContratados(operador.cuentaId));
    const { topeDeDescuentoSinPermiso, topeMaximoDeDescuento, sinExistencia } = await controles.de(operador);
    const calculadora = new CalculoDeLineas({
      controlaExistencias,
      topes: {
        sinPermisoEnCentesimas: Math.round(topeDeDescuentoSinPermiso * 100),
        maximoEnCentesimas: Math.round(topeMaximoDeDescuento * 100),
      },
    });
    const porId = new Map<string, ProductoParaVender>(productos.map((p) => [p.id, p]));
    return { calculo: calculadora.calcular(solicitud.lineas, porId), sinExistencia };
  }

  private async clienteDe(clienteId: string | null): Promise<{ id: string | null; nombre: string }> {
    if (!clienteId) return { id: null, nombre: 'Cliente de mostrador' };
    const cliente = await this.dependencias.paraVender.cliente(clienteId);
    if (!cliente) throw new VentaInvalida('El cliente elegido no existe.');
    return { id: clienteId, nombre: cliente.nombre };
  }
}
