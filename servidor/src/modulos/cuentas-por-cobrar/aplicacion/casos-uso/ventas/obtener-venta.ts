import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VentaDto } from '../../dto/venta.dto.js';
import type { MotivoAdmitido } from '../../../dominio/motivo-y-fecha-de-venta.js';
import { exigeMotivoAlEntregar } from '../../apoyo/ventas/fiscal-de-entrega.js';
import type { ConsultasDeVentas, ConsultasParaVender } from '../../puertos/puertos-de-ventas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  consultas: ConsultasDeVentas;
  paraVender: Pick<ConsultasParaVender, 'estaInscrita'>;
}

export class ObtenerVenta extends CasoDeUsoConFuncion<string, VentaDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado si no existe o el operador no la ve (cada caja ve sus ventas; en la directa, cada quien las suyas). */
  protected async correr(operador: Operador, ventaId: string): Promise<VentaDto> {
    const { consultas, paraVender } = this.dependencias;
    const venta = await consultas.obtener(ventaId);
    if (venta.entrega !== 'pendiente') return venta;
    const inscrita = await paraVender.estaInscrita(operador.empresaId);
    const pedido = {
      motivoDeControl: venta.motivoDeControl as MotivoAdmitido | null,
      inscritaAlVender: venta.inscritaAlVender ?? false,
    };
    return { ...venta, pideMotivoAlEntregar: exigeMotivoAlEntregar(pedido, inscrita) };
  }
}
