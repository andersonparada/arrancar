import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { FormaInactiva, FormaNoPermitida, VentaInvalida } from '../../../dominio/errores-de-ventas.js';
import type { PropiedadesDeForma } from '../../../dominio/forma-de-venta.js';
import { motivoDeControl } from '../../../dominio/motivo-y-fecha-de-venta.js';
import type { FuncionesDeLaEmpresa } from '../../puertos/puertos-de-ventas.js';
import { calcularLineas } from './calculo-de-la-venta.js';
import type { ResolutorDeCondicion } from './condiciones-de-la-venta.js';
import type { ResolutorDeCobroDirecto } from './resolutor-de-cobro-directo.js';
import type { ResolutorDeDescuento } from './resolutor-de-descuento.js';
import type { ResolutorDeFecha } from './resolutor-de-fecha.js';
import type { DependenciasDeVentas } from './dependencias-de-ventas.js';
import { puedeEscribirPrecio } from './permiso-del-precio.js';
import { funcionesParaVender, turnoParaVender } from './funciones-y-turno.js';
import type { EntradaDeVenta, VentaPreparada } from './venta-preparada.js';

/** Los resolutores que deciden lo que una venta necesita más allá de sus líneas. */
export interface ResolutoresDeVenta {
  descuentos: ResolutorDeDescuento;
  fechas: ResolutorDeFecha;
  cobrosDirectos: ResolutorDeCobroDirecto;
  condiciones: ResolutorDeCondicion;
  /** La venta con certificador no es de control: no declara motivo. */
  sinMotivoDeControl?: boolean;
}

/** Revisa y calcula una venta de control: todo menos el número, que se toma al final (§25.4). */
export class PrepararVenta {
  constructor(
    private readonly dependencias: DependenciasDeVentas,
    private readonly resolutores: ResolutoresDeVenta,
  ) {}

  async preparar(entrada: EntradaDeVenta): Promise<VentaPreparada> {
    const { operador, solicitud, caja } = entrada;
    const funciones = await funcionesParaVender(this.dependencias.paraVender, caja, solicitud);
    const turnoId = await turnoParaVender(this.dependencias.paraVender, caja);
    const forma = await this.formaDe(entrada);
    const { calculo, sinExistencia, loteVencido } = await this.calculoDe(entrada, funciones);
    const { inscrita, motivo } = await this.motivoDe(entrada);
    const { fecha, retrofecha } = await this.resolutores.fechas.resolver(entrada);
    const fiscal = await this.dependencias.paraVender.fotoFiscalDeLaEmpresa(operador.empresaId, fecha.fecha);
    const descuentoAutorizado = await this.resolutores.descuentos.resolver({ entrada, calculo });
    const cliente = await this.clienteDe(solicitud.clienteId);
    const condiciones = await this.resolutores.condiciones.resolver({
      ...{ entrada, calculo, funciones, forma, inscrita, fecha: fecha.fecha },
      clienteId: cliente.id,
    });
    const cobroDirecto = await this.cobroDirectoDe(entrada, condiciones.pagadoEnCentavos, fecha.fecha);
    return {
      ...{ caja, turnoId, forma, calculo, sinExistencia, loteVencido, fecha, retrofecha },
      ...{ motivo, inscrita, fiscal, cliente },
      ...condiciones,
      avisos: [...condiciones.avisos, ...(cobroDirecto?.avisos ?? [])],
      descuentoAutorizado,
      cobroDirecto,
    };
  }

  private calculoDe({ operador, solicitud, asignaciones }: EntradaDeVenta, funciones: FuncionesDeLaEmpresa) {
    const { lineas, fecha } = solicitud;
    const escribePrecio = puedeEscribirPrecio(asignaciones);
    return calcularLineas(this.dependencias, {
      ...{ operador, lineas, funciones, fecha },
      puedeEscribirPrecio: escribePrecio,
    });
  }

  /** En la caja directa las reglas del dinero van sobre lo que de verdad se recibe (§24.8-E). */
  private cobroDirectoDe({ operador, solicitud, caja }: EntradaDeVenta, recibido: number, fecha: string) {
    if (!caja.esDirecta || recibido === 0) return Promise.resolve(null);
    return this.resolutores.cobrosDirectos.resolver({
      ...{ operador, fecha, cajaId: solicitud.cajaId, referencia: solicitud.claveDeIdempotencia },
      pagos: solicitud.pagos,
      montoEnCentavos: recibido,
      autorizacionId: solicitud.autorizacionDeCobroDirectoId,
    });
  }

  private async motivoDe({ operador, solicitud }: EntradaDeVenta) {
    const inscrita = await this.dependencias.paraVender.estaInscrita(operador.empresaId);
    const pedido = { motivo: solicitud.motivoDeControl, texto: solicitud.motivoDeControlTexto };
    if (this.resolutores.sinMotivoDeControl) return { inscrita, motivo: { motivo: null, texto: null } };
    return { inscrita, motivo: motivoDeControl(pedido, { inscrita, entrega: solicitud.entrega }) };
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

  private async clienteDe(clienteId: string | null): Promise<{ id: string | null; nombre: string }> {
    if (!clienteId) return { id: null, nombre: 'Cliente de mostrador' };
    const cliente = await this.dependencias.paraVender.cliente(clienteId);
    if (!cliente) throw new VentaInvalida('El cliente elegido no existe.');
    return { id: clienteId, nombre: cliente.nombre };
  }
}
