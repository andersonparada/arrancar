import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { Identificador } from '../../../../core/compartido/dominio/identificador.js';
import { mensajeDeLoteSinCabezas } from '../../../dominio/aplicacion-antes-del-alta.js';
import { AplicacionSanitaria, type DatosDeAplicacion } from '../../../dominio/aplicacion-sanitaria.js';
import { SaldoDeLoteInsuficiente } from '../../../dominio/errores-de-movimientos.js';
import { ProductoSanitarioInactivo } from '../../../dominio/errores-de-sanidad.js';
import { exigirFechaNoFutura } from '../../../dominio/fecha-no-futura.js';
import type { Lote } from '../../../dominio/lote.js';
import { exigirSinPasosSinRetiro } from '../../../dominio/pasos-y-retiros.js';
import type { ProductoSanitario } from '../../../dominio/producto-sanitario.js';
import { exigirRetiroConfirmado } from '../../../dominio/retiro.js';
import { saldoAl } from '../../../dominio/saldo-diario.js';
import type { AplicacionRegistradaDto, SolicitudDeAplicacionDeLote } from '../../dto/aplicacion-sanitaria.dto.js';
import { ClaveDeCapturaReutilizada } from '../../errores-de-pesajes.js';
import type { RepositorioLotes } from '../../puertos/repositorio-lotes.js';
import type { RepositorioMovimientosDeLote } from '../../puertos/repositorio-movimientos-de-lote.js';
import { lotesBloqueados, vigentes } from '../movimientos-de-lote/libro-del-lote.js';
import { paresCubiertos } from '../movimientos-de-lote/pares-cubiertos.js';
import { datosDeLaAplicacion, productoExistente } from './datos-de-la-aplicacion.js';
import type { DependenciasDeSanidad } from './dependencias-de-sanidad.js';
import { articuloDelProducto, descargarAplicacion } from './descarga-de-aplicacion.js';

export type DependenciasDeSanidadDeLote = DependenciasDeSanidad & {
  lotes: RepositorioLotes;
  movimientos: RepositorioMovimientosDeLote;
};

interface Pedido {
  solicitud: SolicitudDeAplicacionDeLote;
  datos: DatosDeAplicacion;
  lote: Lote;
  producto: ProductoSanitario;
}

export class RegistrarAplicacionDeLote {
  constructor(private readonly dependencias: DependenciasDeSanidadDeLote) {}

  /**
   * Aplica un producto a cabezas de un lote por cabezas; su retiro vale para todo el lote.
   * @throws RecursoNoEncontrado, LoteDeOtroManejo, LoteCerrado, FechaFutura o ProductoSanitarioInactivo.
   * @throws SaldoDeLoteInsuficiente si el lote no tenía tantas cabezas ese día.
   * @throws PasoSinRetiro si ya salieron cabezas del lote desde esa fecha y se fueron sin el retiro.
   * @throws RetiroSinConfirmar, AplicacionInvalida o ClaveDeCapturaReutilizada.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeAplicacionDeLote): Promise<AplicacionRegistradaDto> {
    const { unidadDeTrabajo, productos, consultas } = this.dependencias;
    return unidadDeTrabajo.ejecutar(operador, async () => {
      const [lote] = await lotesBloqueados(this.dependencias, [solicitud.loteId]);
      const producto = await productoExistente(productos, solicitud.productoId);
      const datos = datosDeLaAplicacion({ ...solicitud, jornadaId: null }, producto, lote!.instantanea().especie);
      const { loteId, cabezas } = solicitud;
      const previo = await this.reintento(operador, { ...datos, loteId, cabezas });
      if (previo) return { aplicacion: await consultas.obtener(previo), repetido: true };
      const id = await this.aplicar(operador, { solicitud, datos, lote: lote!, producto });
      return { aplicacion: await consultas.obtener(id), repetido: false };
    });
  }

  private async aplicar(operador: Operador, pedido: Pedido): Promise<string> {
    const { solicitud, datos, lote, producto } = pedido;
    const articuloId = solicitud.descarga ? articuloDelProducto(producto) : null;
    await this.exigirQuePuedaAplicarse(operador, pedido);
    const empresaId = Identificador.desde<'Empresa'>(operador.empresaId);
    const aplicacion = AplicacionSanitaria.registrar(empresaId, solicitud, datos);
    // La clave ya la buscó este mismo lote bloqueado: si choca, es de otra captura.
    if (!(await this.dependencias.repositorio.agregar(aplicacion))) throw new ClaveDeCapturaReutilizada();
    if (solicitud.descarga && articuloId) {
      const { localidadId } = lote.instantanea();
      const descarga = { operador, aplicacion, descarga: solicitud.descarga, articuloId, localidadId };
      await descargarAplicacion(this.dependencias, descarga);
    }
    return aplicacion.id.valor;
  }

  private async exigirQuePuedaAplicarse(operador: Operador, pedido: Pedido): Promise<void> {
    const { solicitud, datos, lote, producto } = pedido;
    const { reloj, movimientos } = this.dependencias;
    const { especie, fechaDeInicio } = lote.instantanea();
    lote.exigirAbierto();
    exigirFechaNoFutura(solicitud.fecha, await reloj.hoy(operador), 'Fecha de la aplicación');
    if (!producto.instantanea().activo)
      throw new ProductoSanitarioInactivo('El producto está inactivo: reactívelo o elija otro.');
    exigirRetiroConfirmado(especie, {
      leche: solicitud.diasDeRetiroDeLeche,
      carne: solicitud.diasDeRetiroDeCarne,
    });
    const libro = vigentes(await movimientos.delLote(lote.id.valor));
    const habia = solicitud.fecha < fechaDeInicio ? 0 : saldoAl(libro, solicitud.fecha);
    if (solicitud.cabezas > habia) await this.rechazarPorSaldo(operador, { habia, fecha: solicitud.fecha });
    const { retiroDeCarneHasta: hasta } = datos;
    if (!hasta) return;
    const periodo = { desde: solicitud.fecha, hasta };
    const cubiertos = await paresCubiertos(movimientos, libro, periodo);
    exigirSinPasosSinRetiro(libro, { ...periodo, codigo: lote.instantanea().codigo, cubiertos });
  }

  private async rechazarPorSaldo(operador: Operador, { habia, fecha }: { habia: number; fecha: string }) {
    const mensaje =
      habia === 0
        ? mensajeDeLoteSinCabezas(await this.dependencias.inventario.estaActivo(operador))
        : `El lote tenía ${habia} cabezas el ${fecha}.`;
    throw new SaldoDeLoteInsuficiente(mensaje, { disponibles: habia });
  }

  private async reintento(
    operador: Operador,
    pedido: DatosDeAplicacion & { loteId: string; cabezas: number },
  ): Promise<string | null> {
    if (pedido.claveDeCaptura === null) return null;
    const guardada = await this.dependencias.repositorio.buscarPorClave(pedido.claveDeCaptura);
    if (!guardada) return null;
    if (!guardada.aplicacion.coincideCon(pedido) || guardada.registradaPor !== operador.usuarioId)
      throw new ClaveDeCapturaReutilizada();
    return guardada.aplicacion.id.valor;
  }
}
