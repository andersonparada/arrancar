import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { deCentavos } from '../../../../core/compartido/dominio/centavos.js';
import { esDeControl } from '../../../dominio/clase-del-cargo.js';
import { etiquetaDe } from '../../../dominio/documento-por-cobrar.js';
import type { DependenciasDeApertura } from '../../apoyo/cobros/dependencias-de-apertura.js';
import type { CargoParaAperturaDto } from '../../dto/cargo-para-apertura.dto.js';
import { CasoDeUsoConFuncion, requiere } from '../../guardia-de-funciones.js';
import type { FilaDeDocumento } from '../../puertos/puertos-de-consultas.js';

type Dependencias = Pick<DependenciasDeApertura, 'guardia' | 'consultas' | 'saldosIniciales'>;

/**
 * Lo que se puede dar por cobrado con la cuenta de apertura: todos los saldos iniciales del cliente que aún deben, sin
 * el tope de la lista de documentos y con el permiso de la propia cuenta de apertura.
 */
export class ListarCargosParaApertura extends CasoDeUsoConFuncion<string, CargoParaAperturaDto[]> {
  readonly requisito = requiere('cartera');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(_operador: Operador, clienteId: string): Promise<CargoParaAperturaDto[]> {
    const filas = await this.dependencias.consultas.saldosInicialesConSaldo(clienteId);
    const cargos: CargoParaAperturaDto[] = [];
    for (const fila of filas) cargos.push(await this.armar(fila));
    return cargos;
  }

  private async armar({ documento, saldoCentavos }: FilaDeDocumento): Promise<CargoParaAperturaDto> {
    return {
      id: documento.id,
      tipo: documento.tipo,
      etiqueta: etiquetaDe(documento),
      fecha: documento.fechaEmision,
      saldo: deCentavos(saldoCentavos),
      clase: esDeControl(documento) ? 'control' : 'formal',
      tieneMovimientos: await this.dependencias.saldosIniciales.tieneMovimientos(documento.id),
    };
  }
}
