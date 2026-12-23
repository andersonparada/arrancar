import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { RevisionDeCierreDeModulo } from '../../../../core/contratos/empresas.contratos.js';
import { revisarLaCarga, type DependenciasDeRevisarLaCarga } from '../../apoyo/saldos-iniciales/revisar-la-carga.js';
import type { CargaInicial, EstadoDeLaCarga } from '../../puertos/puertos-de-saldos-iniciales.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

export interface CuadreDeSaldosInicialesDto {
  carga: EstadoDeLaCarga;
  /** `null` si la empresa no tiene fecha de inicio o no usa caja ni cartera. */
  revision: RevisionDeCierreDeModulo | null;
}

type Dependencias = DependenciasDeRevisarLaCarga & { guardia: GuardiaDeFunciones; cargaInicial: CargaInicial };

/** Las cifras y los avisos de la carga, los mismos que verá quien la cierre, para la pantalla de saldos iniciales. */
export class ObtenerCuadreDeSaldosIniciales extends CasoDeUsoConFuncion<void, CuadreDeSaldosInicialesDto> {
  readonly requisito = exento('Solo lee; no cambia nada');

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
  }

  protected async correr(operador: Operador): Promise<CuadreDeSaldosInicialesDto> {
    const carga = await this.dependencias.cargaInicial.obtener(operador);
    const revision = carga.fechaDeInicio ? await revisarLaCarga(this.dependencias, carga.fechaDeInicio) : null;
    return { carga, revision };
  }
}
