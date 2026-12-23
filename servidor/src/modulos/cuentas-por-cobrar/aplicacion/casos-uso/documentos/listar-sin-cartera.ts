import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import {
  dtoDePendiente,
  dtoDeSinAclarar,
  type PendienteSinCarteraDto,
  type SinAclararDto,
} from '../../dto/sin-cartera.dto.js';
import type { LibroSinCartera } from '../../puertos/puertos-sin-cartera.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

interface Dependencias {
  guardia: GuardiaDeFunciones;
  libro: LibroSinCartera;
}

/** La bandeja «Por cobrar sin cartera»: lo que está en «Clientes sin auxiliar» y los saldos a favor sin cartera. */
export class ListarSinCartera extends CasoDeUsoConFuncion<void, PendienteSinCarteraDto[]> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<PendienteSinCarteraDto[]> {
    return (await this.dependencias.libro.pendientes(operador)).map(dtoDePendiente);
  }
}

/** Lo que no sale en la bandeja porque el libro no dice cómo se cobró. */
export class ObtenerSinAclarar extends CasoDeUsoConFuncion<void, SinAclararDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<SinAclararDto> {
    return dtoDeSinAclarar(await this.dependencias.libro.sinAclarar(operador));
  }
}
