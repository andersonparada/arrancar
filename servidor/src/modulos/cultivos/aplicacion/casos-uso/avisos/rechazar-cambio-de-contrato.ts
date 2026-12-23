import type { Operador } from '../../../../core/compartido/aplicacion/operador.js';
import type { UnidadDeTrabajo } from '../../../../core/compartido/aplicacion/unidad-de-trabajo.js';
import type { ContratoQueQuedara } from '../../../../core/contratos/parcelas.contratos.js';
import { exigirRentaSinAfectar } from '../../../dominio/reglas-de-cambio-de-contrato.js';
import type { RentasDeContrato } from '../../puertos/renta-en-especie.js';

/**
 * Responde al aviso `parcelas.contrato_por_cambiar`: corre en la transacción de Parcelas, con un operador que puede no
 * ver la localidad de los ciclos; por eso lee con una función `security definer` y el mensaje no nombra ciclos (S-1).
 */
export class RechazarCambioDeContrato {
  constructor(private readonly dependencias: { unidadDeTrabajo: UnidadDeTrabajo; rentas: RentasDeContrato }) {}

  /** @throws ContratoConRentaDevengada si el contrato tiene renta vigente que el cambio dejaría sin sustento. */
  ejecutar(operador: Operador, aviso: { contratoId: string; quedara: ContratoQueQuedara | null }): Promise<void> {
    return this.dependencias.unidadDeTrabajo.ejecutar(operador, async () => {
      const { rentas } = this.dependencias;
      const vigentes = await rentas.vigentesDe(aviso.contratoId);
      const ids = vigentes.flatMap(({ unidadId, unidadBaseId }) => [unidadId, unidadBaseId]);
      const unidades = await rentas.nombresDeUnidades(
        [...ids, aviso.quedara?.nuevaUnidad?.id].filter((id): id is string => !!id),
      );
      exigirRentaSinAfectar(vigentes, aviso.quedara, unidades);
    });
  }
}
