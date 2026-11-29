import type { Operador } from '../../core/compartido/aplicacion/operador.js';
import type {
  ParteSeparada,
  PedidoDeParteSeparada,
  SeparadorDePartes,
} from '../aplicacion/puertos/separador-de-partes.js';
import { ActivoDividido } from '../dominio/eventos.js';
import { separarActivo } from '../dominio/separar-activo.js';
import type { ActivosEnMemoria } from './dobles-de-activos.js';

/** Un evento de división con los montos en cero: lo que se prueba aquí es quién lo recibe, no sus cifras. */
function eventoDeDivision(
  origen: PedidoDeParteSeparada['origen'],
  { nuevoId, cantidad, fecha, causa }: { nuevoId: string; cantidad: number; fecha: string; causa: string },
): ActivoDividido {
  const { empresaId, id, claseId, localidadId, departamentoId } = origen.instantanea();
  return new ActivoDividido({
    ...{ empresaId: empresaId.valor, activoId: id.valor, claseId, localidadId, departamentoId, fecha, causa },
    ...{ incisoFiscal: 'maquinaria_y_vehiculos', periodo: `${fecha.slice(0, 7)}-01`, divisionId: crypto.randomUUID() },
    ...{ activoOrigenId: id.valor, activoNuevoId: nuevoId, cantidadSeparada: cantidad },
    ...{ costoCentavos: 0, costoFiscalCentavos: 0, acumuladaContableCentavos: 0, acumuladaFiscalCentavos: 0 },
  } as ConstructorParameters<typeof ActivoDividido>[0]);
}

/** Un separador que solo reparte la cantidad (los montos se prueban en las divisiones reales) y guarda lo que le pidieron. */
export class SeparadorEnMemoria implements SeparadorDePartes {
  readonly pedidos: PedidoDeParteSeparada[] = [];
  /** Si no es nulo, el error que lanza en vez de dividir. */
  fallo: Error | null = null;

  constructor(private readonly activos: ActivosEnMemoria) {}

  async separar(_operador: Operador, pedido: PedidoDeParteSeparada): Promise<ParteSeparada> {
    if (this.fallo) throw this.fallo;
    this.pedidos.push(pedido);
    const { origen, cantidad, fecha, causa } = pedido;
    const nuevo = separarActivo(origen, { cantidad, codigo: `PARTE-${this.pedidos.length}` });
    await this.activos.agregar(nuevo);
    const evento = eventoDeDivision(origen, { nuevoId: nuevo.id.valor, cantidad, fecha, causa });
    return { nuevo, evento };
  }
}
