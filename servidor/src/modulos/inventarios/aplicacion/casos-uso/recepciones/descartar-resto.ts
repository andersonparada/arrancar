import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { CausaDeResto } from '../../../../core/contratos/inventarios-restos.contratos.js';
import { avisosDelResto } from '../../../dominio/avisos-de-resto.js';
import { aCentavosEnteros } from '../../../dominio/decimales.js';
import { motivoDeDescarteValido } from '../../../dominio/descarte.js';
import { RestoDeCompraDescartado } from '../../../dominio/eventos-de-restos.js';
import { LineaNoRecibible } from '../../../dominio/errores-de-recepcion.js';
import { consumidoDeLinea, type LineaDeCompra } from '../../../dominio/linea-de-compra.js';
import { exigirRestoValido } from '../../../dominio/resto.js';
import type { RestoDescartadoDto, SolicitudDeResto } from '../../dto/restos.dto.js';
import type { NuevoResto } from '../../puertos/repositorio-de-restos.js';
import { restoParaAuditoria } from './auditoria-del-resto.js';
import type { DependenciasDeRecepciones } from './dependencias-de-recepciones.js';
import { entornoDeSaldosIniciales } from './entorno-del-descarte.js';
import { datosDelResto } from './evento-del-resto.js';

interface Pedido {
  solicitud: SolicitudDeResto;
  motivo: string;
}

export class DescartarResto {
  constructor(private readonly dependencias: DependenciasDeRecepciones) {}

  /**
   * Saca de lo pendiente solo el monto que nunca llegó, sin quitarle la marca a la línea ni tocar lo recibido, con su
   * motivo, auditoría y el evento que lo lleva a la cuenta de su causa. Con la causa `nota_de_credito` se descuenta a la
   * vez de la línea de la factura y de la nota. Toma el candado de las dos líneas.
   * @throws RestoNoDescartable, CausaDeRestoNoAplica, MontoDeRestoInvalido, LineaSobrerrecibida, MotivoDeDescarteInvalido.
   */
  ejecutar(operador: Operador, solicitud: SolicitudDeResto): Promise<RestoDescartadoDto> {
    const motivo = motivoDeDescarteValido(solicitud.motivo);
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, () => this.descartar(operador, { solicitud, motivo }));
  }

  private async descartar(operador: Operador, pedido: Pedido): Promise<RestoDescartadoDto> {
    const { lineas, fechaDeInicio } = await this.leer(operador, pedido.solicitud);
    const resto = this.nuevo(operador, { pedido, lineas });
    exigirRestoValido({
      ...{ linea: lineas[0]!, nota: lineas[1] ?? null },
      ...{ causa: resto.causa, montoCentavos: resto.montoCentavos, fechaDeInicio },
    });
    resto.fecha = await this.fecha(operador, fechaDeInicio);
    const id = await this.dependencias.restos.agregar(resto);
    await this.anotar({ ...resto, id }, lineas);
    return { restoId: id, lineaId: resto.lineaId, avisos: await this.avisos(operador, { lineas, causa: resto.causa }) };
  }

  private async leer(operador: Operador, { lineaId, lineaCompensadaId }: SolicitudDeResto) {
    const { lineas, cargaInicial } = this.dependencias;
    const ids = [lineaId, ...(lineaCompensadaId ? [lineaCompensadaId] : [])];
    await lineas.bloquear(ids);
    const halladas = await lineas.buscar(ids);
    const enOrden = ids.map((id) => halladas.find((linea) => linea.lineaId === id));
    if (enOrden.some((linea) => !linea)) throw new LineaNoRecibible();
    const { fechaDeInicio } = await cargaInicial.obtener(operador);
    return { lineas: enOrden as LineaDeCompra[], fechaDeInicio };
  }

  private nuevo(
    { empresaId }: Operador,
    { pedido, lineas: [linea, nota] }: { pedido: Pedido; lineas: readonly LineaDeCompra[] },
  ): NuevoResto {
    const { causa, monto } = pedido.solicitud;
    return {
      empresaId,
      ...{ documentoId: linea!.documentoId, lineaId: linea!.lineaId },
      ...{ documentoDeNotaId: nota?.documentoId ?? null, lineaDeNotaId: nota?.lineaId ?? null },
      ...{ causa, montoCentavos: aCentavosEnteros(monto), motivo: pedido.motivo, fecha: '' },
    };
  }

  /** El día en que se hace, nunca antes del inicio de la empresa. */
  private async fecha(operador: Operador, fechaDeInicio: string | null): Promise<string> {
    const hoy = await this.dependencias.reloj.hoy(operador);
    return fechaDeInicio && fechaDeInicio > hoy ? fechaDeInicio : hoy;
  }

  private async anotar(resto: NuevoResto & { id: string }, lineas: readonly LineaDeCompra[]): Promise<void> {
    const { auditoria, publicadorEventos } = this.dependencias;
    await auditoria.registrar({
      recurso: 'inventarios.recepciones',
      registroId: resto.lineaId,
      accion: 'descartar',
      anterior: restoParaAuditoria(resto, lineas),
      motivo: resto.motivo,
    });
    const desde = lineas.map(consumidoDeLinea);
    const datos = datosDelResto({ resto, lineas, desde, fecha: resto.fecha });
    await publicadorEventos.publicar([new RestoDeCompraDescartado(datos)]);
  }

  private async avisos(
    operador: Operador,
    { lineas, causa }: { lineas: readonly LineaDeCompra[]; causa: CausaDeResto },
  ): Promise<string[]> {
    const linea = lineas[0]!;
    const deSaldos = causa === 'saldos_iniciales' ? causa : null;
    const saldosIniciales = await entornoDeSaldosIniciales(this.dependencias, operador, { linea, causa: deSaldos });
    return avisosDelResto({ linea, causa, saldosIniciales });
  }
}
