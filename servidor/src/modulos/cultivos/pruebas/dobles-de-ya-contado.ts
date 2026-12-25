import { deCentavos } from '../../core/compartido/dominio/centavos.js';
import type { CompraYaContadaDto } from '../aplicacion/dto/compra-ya-contada.dto.js';
import type {
  ConsultasDeComprasYaContadas,
  RepositorioDeComprasYaContadas,
} from '../aplicacion/puertos/compras-ya-contadas.js';
import type { CompraYaContada, CompraYaContadaId } from '../dominio/compra-ya-contada.js';

/** Las marcas «ya está contado» en memoria, para guardar y para leer. */
export class ComprasYaContadasEnMemoria implements RepositorioDeComprasYaContadas, ConsultasDeComprasYaContadas {
  private readonly marcas = new Map<string, CompraYaContada>();

  async buscarBloqueando(id: CompraYaContadaId): Promise<CompraYaContada | null> {
    return this.marcas.get(id.valor) ?? null;
  }

  async agregar(marca: CompraYaContada): Promise<void> {
    this.marcas.set(marca.id.valor, marca);
  }

  async guardarAnulacion(marca: CompraYaContada): Promise<void> {
    this.marcas.set(marca.id.valor, marca);
  }

  async marcadoVigente(cicloId: string): Promise<number> {
    const vigentes = [...this.marcas.values()]
      .map((marca) => marca.instantanea())
      .filter((marca) => marca.cicloId === cicloId && marca.estado === 'vigente');
    return vigentes.reduce((suma, { montoCentavos }) => suma + montoCentavos, 0);
  }

  async listar(): Promise<CompraYaContadaDto[]> {
    return Promise.all([...this.marcas.keys()].map((id) => this.obtener(id)));
  }

  async obtener(id: string): Promise<CompraYaContadaDto> {
    const p = this.marcas.get(id)!.instantanea();
    return {
      ...{ id, cicloId: p.cicloId, cicloCodigo: 'MAIZ-1', localidadId: p.localidadId },
      ...{ documentoDeCompraId: p.documentoDeCompraId, documento: 'A-1', proveedorNombre: 'Fletes' },
      ...{ fechaDelOrigen: p.fechaDelOrigen, monto: deCentavos(p.montoCentavos), estado: p.estado },
      ...{ registradoEn: '2027-01-20T00:00:00.000Z', registradoPorNombre: null, avisos: [] },
      fechaDeAnulacion: p.anulacion?.fecha ?? null,
      motivoDeAnulacion: p.anulacion?.motivo ?? null,
    };
  }

  async documentoDe(): Promise<string> {
    return 'A-1';
  }

  async ciclosConSaldo() {
    return [];
  }
}
