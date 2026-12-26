import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import { REGLAS_DE_ACCION, type AccionSolicitable } from '../../../dominio/acciones-autorizables.js';
import { textoDeLaVentana, type CasoDeAutorizacion } from '../../../dominio/textos-de-quien-autoriza.js';
import {
  QuienPuedeAutorizar,
  type DependenciasDeQuienAutoriza,
} from '../../apoyo/autorizaciones/quien-puede-autorizar.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';
import type { ConfiguracionDeCobros } from '../../puertos/puertos-de-cobros.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';

export interface ConsultaDeQuienAutoriza {
  cajaId: string;
  /** Una acción que admite autoaprobación. */
  accion: AccionSolicitable;
}

export interface QuienAutorizaDto {
  caso: CasoDeAutorizacion;
  texto: string;
}

interface Dependencias extends DependenciasDeQuienAutoriza {
  guardia: GuardiaDeFunciones;
  cajas: Pick<ConsultasDeCajas, 'obtener'>;
  configuracion: Pick<ConfiguracionDeCobros, 'topeDelDirectoCentavos'>;
}

/**
 * Lo que la ventana de autorización dice antes de escribir las credenciales: si quien pide es la única persona, si tiene
 * que ser otra (con su nombre) o si está bloqueado. Solo informa: al autorizar se comprueba todo de nuevo.
 */
export class VerQuienAutoriza extends CasoDeUsoConFuncion<ConsultaDeQuienAutoriza, QuienAutorizaDto> {
  readonly requisito = exento('Solo lee; la segunda persona se pide sin importar la función encendida');
  private readonly quien: QuienPuedeAutorizar;

  constructor(private readonly dependencias: Dependencias) {
    super(dependencias.guardia);
    this.quien = new QuienPuedeAutorizar(dependencias);
  }

  /** @throws RecursoNoEncontrado si la caja no existe o el operador no la ve. */
  protected async correr(operador: Operador, { cajaId, accion }: ConsultaDeQuienAutoriza): Promise<QuienAutorizaDto> {
    const caja = await this.dependencias.cajas.obtener(cajaId);
    const situacion = await this.quien.situacionDe({ operador, caja, regla: REGLAS_DE_ACCION[accion] });
    const topeEnCentavos =
      accion === 'cobro_directo_sobre_tope'
        ? await this.dependencias.configuracion.topeDelDirectoCentavos(operador)
        : null;
    return { caso: situacion.caso, texto: textoDeLaVentana({ accion, topeEnCentavos, ...situacion }) };
  }
}
