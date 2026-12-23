import { RecursoNoEncontrado } from '../../../../core/compartido/aplicacion/errores.js';
import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { ConsultasDeCajas } from '../../puertos/puertos-de-cajas.js';
import { CasoDeUsoConFuncion, exento, type GuardiaDeFunciones } from '../../guardia-de-funciones.js';

/**
 * La «venta directa», donde viven las autorizaciones de lo que no pasa por una caja (devolver o anular un cobro
 * directo). Quien las pide no necesita ver las cajas: solo el id con el que armar la solicitud.
 */
export class ObtenerCajaDeAutorizaciones extends CasoDeUsoConFuncion<void, { cajaId: string }> {
  readonly requisito = exento('Solo lee; la segunda persona se pide sin importar la función encendida');

  constructor(private readonly dependencias: { guardia: GuardiaDeFunciones; cajas: Pick<ConsultasDeCajas, 'listar'> }) {
    super(dependencias.guardia);
  }

  /** @throws RecursoNoEncontrado */
  protected async correr(_operador: Operador): Promise<{ cajaId: string }> {
    const directa = (await this.dependencias.cajas.listar()).find(({ clase }) => clase === 'directa');
    if (!directa) throw new RecursoNoEncontrado('La venta directa');
    return { cajaId: directa.id };
  }
}
