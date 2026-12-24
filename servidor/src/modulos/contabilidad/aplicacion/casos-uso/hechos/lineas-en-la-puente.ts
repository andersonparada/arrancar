import type { LineaDeDocumentoRegistrado } from '../../../../core/contratos/libro-de-compras.contratos.js';
import type { DatosDeCambioDeMarca } from '../../../../core/contratos/libro-de-compras-inventario.contratos.js';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { despuesDeArmar } from '../../../dominio/hechos/momento-de-la-apertura.js';
import type { ContextoDeReglas, EventoParaRegla } from '../../../dominio/hechos/plan-de-hecho.js';
import { estabaEnLaPuente, type CambioDeLaLinea } from '../../../dominio/hechos/puente-al-corte.js';
import { fechaDeEfectoDeLaCompra } from '../../../dominio/hechos/reglas/fecha-de-efecto-de-la-compra.js';
import type { SituacionDeLaCompra } from '../../../dominio/hechos/reglas/libro-de-compras-recogida.js';
import type { DependenciasDeHechos } from './dependencias-de-hechos.js';

const CAMBIO_DE_MARCA = 'libro-de-compras.marca_de_inventario_cambiada';
const DESCARTADA = 'activos-fijos.linea_descartada';
const DEVUELTA = 'activos-fijos.linea_devuelta';

interface Pedido {
  /** La anulación de la compra: solo cuentan los cambios que llegaron antes. */
  evento: EventoParaRegla;
  contexto: ContextoDeReglas;
}

/** En Activos fijos solo queda fuera de la apertura lo hecho después de armar. */
function cambioDeActivos(evento: EventoParaRegla, contexto: ContextoDeReglas): CambioDeLaLinea | null {
  const datos = evento.datos as { enPuente?: boolean; descartadaEn?: string | null };
  if (!datos.enPuente) return null;
  const sacaDeLaPuente = evento.nombre === DESCARTADA;
  const momento = datos.descartadaEn ? { ocurridoEn: new Date(datos.descartadaEn) } : evento;
  return { sacaDeLaPuente, recogido: !despuesDeArmar(momento, contexto) };
}

/** En Inventarios, además, lo que tiene efecto desde el inicio contable: su saldo lo cuenta por fecha. */
function cambioDeMarca(evento: EventoParaRegla, contexto: ContextoDeReglas): CambioDeLaLinea {
  const datos = evento.datos as DatosDeCambioDeMarca;
  const fecha = fechaDeEfectoDeLaCompra(datos.fecha, contexto.inicioDeLaEmpresa);
  const recogido = fecha < contexto.fechaDeInicio && !despuesDeArmar(evento, contexto);
  return { sacaDeLaPuente: !datos.haciaElPuente, recogido, estabaEnElPuente: datos.estabaEnElPuente };
}

/** En qué puente trajo la apertura cada línea de una compra, según lo que se le hizo después de registrarla. */
export class LineasEnLaPuente {
  constructor(private readonly dependencias: Pick<DependenciasDeHechos, 'pendientes'>) {}

  async de(lineas: readonly LineaDeDocumentoRegistrado[], pedido: Pedido): Promise<SituacionDeLaCompra['puenteDe']> {
    const puentes = new Map<LineaDeDocumentoRegistrado, ReturnType<SituacionDeLaCompra['puenteDe']>>();
    for (const linea of lineas) puentes.set(linea, await this.deLaLinea(linea, pedido));
    return (linea) => puentes.get(linea) ?? null;
  }

  private async deLaLinea(
    linea: LineaDeDocumentoRegistrado,
    pedido: Pedido,
  ): Promise<{ rol: RolDeCuenta; dentro: boolean } | null> {
    const marca = linea.enPuenteDeInventario === true || linea.esActivoFijo;
    if (!linea.lineaId) return marca ? { rol: rolDe(linea), dentro: true } : null;
    const marcas = await this.cambiosDeMarca(linea.lineaId, pedido);
    if (!marca && marcas.length === 0) return null;
    // Una línea que iba a gasto y se marcó después pasa por la puente de inventario.
    const rol = marca ? rolDe(linea) : 'puente_compras_de_inventario';
    const cambios = rol === 'puente_compras_de_activos' ? await this.cambiosDeActivos(linea.lineaId, pedido) : marcas;
    return { rol, dentro: estabaEnLaPuente(marca, cambios) };
  }

  private async cambiosDeMarca(lineaId: string, { evento, contexto }: Pedido): Promise<CambioDeLaLinea[]> {
    const dato = { llave: 'lineaId', valor: lineaId };
    const cambios = await this.dependencias.pendientes.conDato([CAMBIO_DE_MARCA], dato);
    return cambios
      .filter((cambio) => esAnterior(cambio.evento, evento))
      .map((cambio) => cambioDeMarca(cambio.evento, contexto));
  }

  private async cambiosDeActivos(lineaId: string, { evento, contexto }: Pedido): Promise<CambioDeLaLinea[]> {
    const eventos = await this.dependencias.pendientes.clasificacionesDeLaLinea(lineaId);
    return eventos
      .filter(({ nombre }) => nombre === DESCARTADA || nombre === DEVUELTA)
      .filter((cambio) => esAnterior(cambio, evento))
      .flatMap((cambio) => cambioDeActivos(cambio, contexto) ?? []);
  }
}

const rolDe = (linea: LineaDeDocumentoRegistrado): RolDeCuenta =>
  linea.enPuenteDeInventario ? 'puente_compras_de_inventario' : 'puente_compras_de_activos';

const esAnterior = (cambio: EventoParaRegla, anulacion: EventoParaRegla): boolean =>
  (cambio.numero ?? 0) < (anulacion.numero ?? Number.MAX_SAFE_INTEGER);
