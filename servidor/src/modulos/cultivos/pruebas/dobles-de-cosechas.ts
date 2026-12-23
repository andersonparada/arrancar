import type { CuentasDeRentaDelCiclo } from '../aplicacion/casos-uso/cierres/revisor-de-renta-del-cierre.js';
import { politica } from '../dominio/reglas-de-renta.soporte.js';
import { RecursoNoEncontrado } from '../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { CosechaDto } from '../aplicacion/dto/cosecha.dto.js';
import type {
  ConfiguracionDeCosechas,
  ConsultasDeCosechas,
  ConsultasParaCostear,
  CoproductoDelCiclo,
  CostosParaCosechar,
  EntradaHecha,
  EntradaPedida,
  InventarioParaCosechar,
  ParametrosDeCosecha,
  ProductoParaCosechar,
  ReferenciasDeCosechas,
  ValorCosechado,
  RepositorioDeCosechas,
} from '../aplicacion/puertos/cosechas.js';
import type { Cosecha, CosechaId } from '../dominio/cosecha.js';

function aDto(cosecha: Cosecha): CosechaDto {
  const p = cosecha.instantanea();
  const { id, empresaId, renglones, costoTotalCentavos, anulacion, ...resto } = p;
  return {
    ...resto,
    id: id.valor,
    cicloCodigo: 'C-1',
    bodegaNombre: 'Bodega',
    costoTotal: deCentavos(costoTotalCentavos),
    fechaDeAnulacion: anulacion?.fecha ?? null,
    motivoDeAnulacion: anulacion?.motivo ?? null,
    renglones: renglones.map((renglon, indice) => ({
      id: `renglon-${indice}`,
      articuloCodigo: 'A-1',
      articuloNombre: 'Producto',
      costo: deCentavos(renglon.costoCentavos),
      ...renglon,
    })),
    avisos: [],
  } as unknown as CosechaDto;
}

/** Cosechas en memoria: responden de repositorio y de consultas. */
export class CosechasEnMemoria implements RepositorioDeCosechas, ConsultasDeCosechas {
  private readonly registros = new Map<string, Cosecha>();

  async buscarBloqueando(id: CosechaId): Promise<Cosecha | null> {
    return this.registros.get(id.valor) ?? null;
  }

  async agregar(cosecha: Cosecha): Promise<void> {
    this.registros.set(cosecha.id.valor, cosecha);
  }

  async guardarAnulacion(cosecha: Cosecha): Promise<void> {
    this.registros.set(cosecha.id.valor, cosecha);
  }

  async listar(): Promise<CosechaDto[]> {
    return [...this.registros.values()].map(aDto);
  }

  async obtener(cosechaId: string): Promise<CosechaDto> {
    const cosecha = this.registros.get(cosechaId);
    if (!cosecha) throw new RecursoNoEncontrado('La cosecha');
    return aDto(cosecha);
  }
}

/** Un producto del cultivo con valores por omisión de un principal. */
export const productoDePrueba = (
  cambios: Partial<ProductoParaCosechar> & { articuloId: string },
): ProductoParaCosechar => ({
  nombre: 'Producto',
  tipoDeInventario: 'producto_terminado',
  papel: 'principal',
  destinoId: null,
  precioDeReferencia: null,
  costosDeVentaEstimados: null,
  cuentaEnProduccion: true,
  ...cambios,
});

/** Productos del cultivo, carencia y conversión de toneladas conocidos. */
export class ReferenciasDeCosechasEnMemoria implements ReferenciasDeCosechas {
  carenciaHasta: string | null = null;
  /** Las toneladas se vuelven kilos con este factor al pasarlas a la unidad base. */
  factorDeToneladas = 1000;

  constructor(private readonly productos: readonly ProductoParaCosechar[]) {}

  async productosDelCultivo(): Promise<ProductoParaCosechar[]> {
    return [...this.productos];
  }

  async carenciaDelCiclo(): Promise<string | null> {
    return this.carenciaHasta;
  }

  async toneladasABase(_articuloId: string, toneladas: string): Promise<string> {
    return (Number(toneladas) * this.factorDeToneladas).toFixed(4);
  }
}

/** Lo que el ciclo lleva a la fecha, escrito por la prueba. */
export class CostosParaCostearFijos implements ConsultasParaCostear {
  costos: CostosParaCosechar = {
    saldoCentavos: 0,
    costoRealCentavos: 0,
    presupuestoTotalCentavos: 0,
    presupuestoPosteriorCentavos: 0,
    cosechadoQueCuenta: '0.0000',
  };

  /** Lo cosechado y vigente del ciclo, escrito por la prueba. */
  valor: ValorCosechado = { totalCentavos: 0, subproductosCentavos: 0 };

  /** Lo esperado y lo cosechado de cada coproducto del ciclo, escrito por la prueba. */
  coproductos: CoproductoDelCiclo[] = [];

  async coproductosDelCiclo(): Promise<CoproductoDelCiclo[]> {
    return this.coproductos;
  }

  async aLaFecha(): Promise<CostosParaCosechar> {
    return this.costos;
  }

  async valorCosechado(): Promise<ValorCosechado> {
    return this.valor;
  }
}

export class ConfiguracionDeCosechasFija implements ConfiguracionDeCosechas {
  parametros: ParametrosDeCosecha = {
    costoProvisional: 'estimado',
    bloquearPorCarencia: false,
    coproductoAparte: 'equivalente_por_valor',
    subproductoAparte: 'valor_neto_con_tope',
    umbralSubproductoImportante: 10,
    sinProduccionEsperada: 'avisar',
    avisarCostoSinAbsorber: true,
    subproductoTrasCierre: 'rechazar',
    diasSubproductoTrasCierre: 90,
    pedirParcela: 'opcional',
    baseDeLaCosecha: 'parcela_anotada',
  };

  async obtener(): Promise<ParametrosDeCosecha> {
    return this.parametros;
  }
}

/** Inventarios en memoria: cada producto entra con el lote del ciclo y la cantidad que se pidió. */
export class InventarioDeCosechasEnMemoria implements InventarioParaCosechar {
  readonly entradas: EntradaPedida[] = [];
  readonly anuladas: string[] = [];
  falloAlAnular: Error | null = null;

  async meter(_operador: Operador, pedido: EntradaPedida): Promise<EntradaHecha> {
    this.entradas.push(pedido);
    return {
      documentoId: crypto.randomUUID(),
      renglones: pedido.renglones.map((renglon) => ({
        movimientoId: crypto.randomUUID(),
        articuloId: renglon.articuloId,
        loteId: crypto.randomUUID(),
        cantidadBase: renglon.cantidad,
      })),
    };
  }

  async anular(_operador: Operador, entrada: { cosechaId: string }): Promise<void> {
    if (this.falloAlAnular) throw this.falloAlAnular;
    this.anuladas.push(entrada.cosechaId);
  }
}

/** La revisión de la renta en porcentaje, con lo que la prueba diga: sin excesos, o los que se pongan. */
export class RevisorDeRentaFijo {
  excesos: CuentasDeRentaDelCiclo['excesos'] = [];
  topeDuro = true;
  /** El tope de cada contrato antes de anular; después es el del exceso (así baja con la anulación). */
  topeAntes = '10.0000';
  private revisiones = 0;

  private cuentas(): CuentasDeRentaDelCiclo['cuentas'] {
    this.revisiones += 1;
    const antes = this.revisiones % 2 === 1;
    return this.excesos.map(
      (exceso) =>
        ({
          cuenta: { ...exceso, tope: antes ? this.topeAntes : exceso.tope },
        }) as unknown as CuentasDeRentaDelCiclo['cuentas'][0],
    );
  }

  async revisar(): Promise<CuentasDeRentaDelCiclo> {
    return {
      ...{ cuentas: this.cuentas(), excesos: this.excesos, faltantes: [], hechos: [], avisos: [] },
      ...{ topeDuro: this.topeDuro, politica: politica() },
    };
  }
}
