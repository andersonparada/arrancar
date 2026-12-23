import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { CalculoDeLineas, type CalculoDeVenta, type ProductoParaVender } from '../../../dominio/calculo-de-lineas.js';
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
import type { MenusDelDia } from '../../../dominio/precio-del-menu.js';
import type { PropiedadesDeForma } from '../../../dominio/forma-de-venta.js';
import { motivoDeControl } from '../../../dominio/motivo-y-fecha-de-venta.js';
import { revisarPagos, type PagoCalculado } from '../../../dominio/pagos-de-venta.js';
import type { SolicitudDeVenta } from '../../dto/venta.dto.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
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
}

/** Revisa y calcula una venta de contado de control: todo menos el número, que se toma al final (§25.4). */
export class PrepararVenta {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly resolutores: ResolutoresDeVenta,
  ) {}

  async preparar(entrada: EntradaDeVenta): Promise<VentaPreparada> {
    const { operador, solicitud, caja } = entrada;
    const funciones = await this.funcionesDe(caja);
    const turnoId = await this.turnoDe(caja);
    const forma = await this.formaDe(entrada);
    const { calculo, sinExistencia, loteVencido } = await this.calcular(entrada, funciones);
    const pagos = await this.pagosDe(solicitud, calculo);
    const inscrita = await this.dependencias.paraVender.estaInscrita(operador.empresaId);
    const motivo = motivoDeControl(
      { motivo: solicitud.motivoDeControl, texto: solicitud.motivoDeControlTexto },
      { inscrita },
    );
    const { fecha, retrofecha } = await this.resolutores.fechas.resolver(entrada);
    const fiscal = await this.dependencias.paraVender.fotoFiscalDeLaEmpresa(operador.empresaId, fecha.fecha);
    const descuentoAutorizado = await this.resolutores.descuentos.resolver({ entrada, calculo });
    const cliente = await this.clienteDe(solicitud.clienteId);
    const cobroDirecto = await this.resolutores.cobrosDirectos.resolver({ entrada, calculo });
    return {
      ...{ caja, turnoId, forma, calculo, sinExistencia, loteVencido, pagos, fecha, retrofecha },
      ...{ motivo, inscrita, fiscal, cliente },
      descuentoAutorizado,
      cobroDirecto,
    };
  }

  /** Con la caja encendida se vende con turno; la directa solo se usa con la caja apagada (§24.3). */
  private async funcionesDe(caja: Caja): Promise<FuncionesDeLaEmpresa> {
    const funciones = await this.dependencias.paraVender.funciones();
    if (!funciones) throw new FuncionesSinConfigurar('La empresa no tiene configuradas sus funciones de ventas.');
    if (caja.esDirecta && funciones.caja) {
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
    const { topeDeDescuentoSinPermiso, topeMaximoDeDescuento, sinExistencia, loteVencido } =
      await controles.de(operador);
    const calculadora = new CalculoDeLineas({
      controlaExistencias,
      menus: await this.menusDe(operador, solicitud),
      topes: {
        sinPermisoEnCentesimas: Math.round(topeDeDescuentoSinPermiso * 100),
        maximoEnCentesimas: Math.round(topeMaximoDeDescuento * 100),
      },
    });
    const porId = new Map<string, ProductoParaVender>(productos.map((p) => [p.id, p]));
    return { calculo: calculadora.calcular(solicitud.lineas, porId), sinExistencia, loteVencido };
  }

  /** Los menús nombrados que están activos el día de la venta. */
  private async menusDe(operador: Operador, { lineas, fecha }: SolicitudDeVenta): Promise<MenusDelDia> {
    const ids = [...new Set(lineas.flatMap((linea) => (linea.menuId ? [linea.menuId] : [])))];
    if (ids.length === 0) return new Map();
    const dia = fecha ?? (await this.dependencias.reloj.hoy(operador));
    return this.dependencias.paraVender.menus(ids, dia);
  }

  private async pagosDe(solicitud: SolicitudDeVenta, calculo: CalculoDeVenta): Promise<PagoCalculado[]> {
    const ids = [...new Set(solicitud.pagos.map((pago) => pago.medioId))];
    const medios = await this.dependencias.paraVender.mediosDePago(ids);
    return revisarPagos(
      { totalEnCentavos: calculo.totalEnCentavos, pagos: solicitud.pagos },
      new Map(medios.map((medio) => [medio.id.valor, medio])),
    );
  }

  private async clienteDe(clienteId: string | null): Promise<{ id: string | null; nombre: string }> {
    if (!clienteId) return { id: null, nombre: 'Cliente de mostrador' };
    const cliente = await this.dependencias.paraVender.cliente(clienteId);
    if (!cliente) throw new VentaInvalida('El cliente elegido no existe.');
    return { id: clienteId, nombre: cliente.nombre };
  }
}
