import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { ContratoDeRenta } from '../../core/contratos/parcelas.contratos.js';
import type { AjusteDeRentaDto, CierreDeCicloDto } from '../aplicacion/dto/cierre.dto.js';
import type {
  AjustePedido,
  AjusteDeRentaNuevo,
  CierreNuevo,
  CierreVigente,
  ConsultasDeCierres,
  ConsultasParaCerrar,
  InventarioParaCerrar,
  MovimientoDelCiclo,
  RenglonDeCosechaParaCerrar,
  RepositorioDeCierres,
  TotalesDelCiclo,
} from '../aplicacion/puertos/cierres.js';
import type {
  ContratosDeRenta,
  DevengoDeRenta,
  ProductoDelCultivo,
  RentasDelCiclo,
} from '../aplicacion/puertos/renta-en-especie.js';
import type { Plantacion, PlantacionId } from '../dominio/plantacion.js';
import type { RepositorioPlantaciones } from '../aplicacion/puertos/repositorio-plantaciones.js';
import type { AuxiliarEnMemoria } from './dobles-de-labores.js';

/** Las plantaciones en memoria: lo que el cierre de una formación con pérdida total necesita para marcarlas. */
const ajusteComoDto = (a: AjusteDeRentaNuevo): AjusteDeRentaDto => ({
  ...{ contratoId: a.contratoId, sentido: a.montoCentavos < 0 ? 'revertir' : 'devengar' },
  ...{ cantidad: a.cantidad, cantidadPropuesta: a.cantidadPropuesta, valorUnitario: a.valorUnitario },
  ...{
    numeroDeContrato: 1,
    arrendante: 'Juan Pérez',
    articuloId: a.articuloId,
    articuloNombre: 'Maíz',
    unidad: 'quintal',
  },
  ...{ mesDelUltimoDevengo: null, precioPropuesto: null, porcentaje: a.porcentaje },
  monto: deCentavos(a.montoCentavos),
  motivo: a.motivo,
  articuloDistinto: null,
});

export class PlantacionesEnMemoria implements RepositorioPlantaciones {
  constructor(readonly plantaciones: Plantacion[] = []) {}

  async buscarBloqueando(id: PlantacionId) {
    return this.plantaciones.find((plantacion) => plantacion.id.valor === id.valor) ?? null;
  }
  async buscarPorCodigo() {
    return null;
  }
  async agregar(plantacion: Plantacion) {
    this.plantaciones.push(plantacion);
  }
  async guardar() {}
  async eliminarSinHistoria() {
    return 'no_encontrado' as const;
  }
}

/** Lo que el ciclo lleva en el auxiliar y sus cosechas, fijo por prueba. */
export class CostosParaCerrarFijos implements ConsultasParaCerrar {
  totalesFijos: TotalesDelCiclo = {
    ...{ costoRealCentavos: 0, costoProvisionalCentavos: 0, perdidasCentavos: 0 },
    ...{ saldoCentavos: 0, trasladoAActivoCentavos: 0 },
  };
  renglonesFijos: RenglonDeCosechaParaCerrar[] = [];
  perdidasFijas: { ultimaFecha: string | null; hayPerdidaTotal: boolean } = {
    ultimaFecha: null,
    hayPerdidaTotal: false,
  };
  movimiento: string | null = null;
  conSubproductos = false;
  trasElCierre = 0;
  catalogo: Array<{ articuloId: string; precioDeReferencia: string }> = [];
  posteriores: MovimientoDelCiclo[] = [];

  constructor(private readonly auxiliar: AuxiliarEnMemoria) {}

  async totales() {
    return this.totalesFijos;
  }
  async renglones() {
    return this.renglonesFijos;
  }
  async perdidas() {
    return this.perdidasFijas;
  }
  async ultimoMovimiento() {
    return this.movimiento;
  }
  async montoLiquidado(cierreId: string) {
    return this.auxiliar.filas
      .filter((fila) => fila.origen === 'liquidacion' && fila.origenId === cierreId && !fila.esReversa)
      .reduce((suma, fila) => suma + fila.montoCentavos, 0);
  }
  async campanasDeLaPlantacion() {
    return 0;
  }
  async mesesDeFormacionDelCultivo() {
    return null;
  }
  async cosechasRecibidasTrasElCierre() {
    return this.trasElCierre;
  }
  async cultivoConSubproductos() {
    return this.conSubproductos;
  }
  async movimientosDespuesDe(_cicloId: string, fecha: string) {
    return this.posteriores.filter((movimiento) => movimiento.fecha > fecha);
  }
  unidades: Record<string, string> = {};
  async unidadesDeArticulos(ids: readonly string[]) {
    return Object.fromEntries(ids.map((id) => [id, this.unidades[id] ?? 'unidad']));
  }
  async preciosDelCatalogo() {
    return this.catalogo;
  }
}

/** Los cierres y sus ajustes de renta en memoria: responden de repositorio y de consultas. */
export class CierresEnMemoria implements RepositorioDeCierres, ConsultasDeCierres {
  readonly cierres: Array<CierreNuevo & { estado: 'vigente' | 'revertido'; motivo: string | null }> = [];

  async agregar(cierre: CierreNuevo) {
    this.cierres.push({ ...cierre, estado: 'vigente', motivo: null });
  }
  async ajustesDe(cierreId: string): Promise<AjusteDeRentaNuevo[]> {
    return this.cierres.find((cierre) => cierre.id === cierreId)?.ajustesDeRenta ?? [];
  }
  async vigenteDe(cicloId: string): Promise<CierreVigente | null> {
    return this.cierres.find((cierre) => cierre.cicloId === cicloId && cierre.estado === 'vigente') ?? null;
  }
  async marcarRevertido(entrada: { cierreId: string; motivo: string }) {
    const cierre = this.cierres.find((fila) => fila.id === entrada.cierreId);
    if (cierre) Object.assign(cierre, { estado: 'revertido', motivo: entrada.motivo });
  }
  async deCiclo(cicloId: string) {
    const del = this.cierres.filter((cierre) => cierre.cicloId === cicloId).at(-1);
    return del ? this.obtener(del.id) : null;
  }
  async obtener(cierreId: string): Promise<CierreDeCicloDto> {
    const c = this.cierres.find((cierre) => cierre.id === cierreId)!;
    return {
      ...{ id: c.id, cicloId: c.cicloId, fecha: c.fecha, estado: c.estado },
      ...{ costoReal: deCentavos(c.totales.costoRealCentavos), perdidas: deCentavos(c.totales.perdidasCentavos) },
      costoProvisional: deCentavos(c.totales.costoProvisionalCentavos),
      ...{ diferencia: deCentavos(c.diferenciaCentavos), ajustado: deCentavos(c.ajustadoCentavos) },
      ...{ deterioro: deCentavos(c.deterioroCentavos), absorbido: deCentavos(c.absorbidoCentavos) },
      aResultados: deCentavos(c.aResultadosCentavos),
      documentosDeInventarioIds: [c.documentoAdicionalId, c.documentoDeRebajaId].filter((id) => id !== null),
      ajustesDeRenta: c.ajustesDeRenta.map(ajusteComoDto),
      preciosDeReferencia: c.preciosDeReferencia.map((precio) => ({ ...precio })),
      metodo: { ...c.metodo },
      fechaDeReversion: null,
      motivoDeReversion: c.motivo,
    };
  }
}

/** Inventarios en memoria: guarda lo que se le pide y todo entra al valor de las existencias. */
export class InventarioParaCerrarEnMemoria implements InventarioParaCerrar {
  readonly pedidos: AjustePedido[] = [];
  readonly anulados: Array<{ cierreId: string; clase: string }> = [];

  async ajustar(_operador: Operador, pedido: AjustePedido) {
    this.pedidos.push(pedido);
    const monto = pedido.partes.reduce((suma, parte) => suma + parte.montoCentavos, 0);
    return { documentoId: crypto.randomUUID(), absorbidoCentavos: monto, aResultadosCentavos: 0 };
  }
  async anular(_operador: Operador, entrada: { cierreId: string; clase: string }) {
    this.anulados.push({ cierreId: entrada.cierreId, clase: entrada.clase });
  }
}

/** Las rentas de un ciclo que cada prueba ponga: los devengos por contrato y lo que el cultivo ofrece. */
export class RentasDelCicloEnMemoria implements RentasDelCiclo {
  devengos = new Map<string, DevengoDeRenta[]>();
  /** Los productos de cada cultivo; `''` vale para cualquiera. */
  productos = new Map<string, ProductoDelCultivo[]>();
  /** El artículo de la última renta de cada contrato. */
  ultimos = new Map<string, string>();
  arrendamiento: string | null = null;
  articulos = new Map<string, { nombre: string; unidad: string }>();
  bloquearRentasDelContrato: RentasDelCiclo['bloquearRentasDelContrato'] = async () => undefined;

  /** El único producto, principal y sin destino, para cualquier cultivo. */
  principal(articuloId: string, precioDeReferencia: string | null) {
    this.productos.set('', [{ articuloId, papel: 'principal', destinoId: null, precioDeReferencia }]);
  }
  async contratosConDevengos() {
    return [...this.devengos.keys()];
  }
  async devengosDelContrato(entrada: { contratoId: string }) {
    return this.devengos.get(entrada.contratoId) ?? [];
  }
  async productosDelCultivo(cultivoId: string) {
    return this.productos.get(cultivoId) ?? this.productos.get('') ?? [];
  }
  async ultimoArticuloDelContrato(contratoId: string) {
    return this.ultimos.get(contratoId) ?? null;
  }
  async rubroDeArrendamiento() {
    return this.arrendamiento;
  }
  async descripcionDeArticulo(articuloId: string) {
    return this.articulos.get(articuloId) ?? { nombre: 'Maíz', unidad: 'quintal' };
  }
}

/** Los contratos de renta de las parcelas del ciclo, fijos por prueba. */
export class ContratosDeRentaFijos implements ContratosDeRenta {
  contratos: ContratoDeRenta[] = [];

  async obtener(_operador: Operador, contratoId: string) {
    return this.contratos.find((contrato) => contrato.contratoId === contratoId)!;
  }
  async enEspecieDeParcelas() {
    return this.contratos;
  }
}
