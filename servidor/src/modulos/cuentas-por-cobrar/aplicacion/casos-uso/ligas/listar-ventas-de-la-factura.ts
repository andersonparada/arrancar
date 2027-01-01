import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { VentaCubiertaDto } from '../../dto/liga.dto.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  ventasDeLaFactura(documentoId: string): Promise<VentaCubiertaDto[]>;
}

/** «Ventas que cubre», en la ficha de una factura del Libro de ventas: solo las que el usuario puede ver. */
export class ListarVentasDeLaFactura extends CasoDeUsoConFuncion<string, VentaCubiertaDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected correr(_operador: Operador, documentoId: string): Promise<VentaCubiertaDto[]> {
    return this.dependencias.ventasDeLaFactura(documentoId);
  }
}
