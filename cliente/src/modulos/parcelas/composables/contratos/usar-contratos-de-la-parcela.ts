import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiContratos, type Contrato } from '../../servicios/contratos.api';
import { ordenarContratosDeLaParcela } from './orden-de-contratos';

/**
 * Los contratos que cubren la parcela de la ficha. Solo se piden si el usuario puede ver contratos: ver una parcela no
 * da derecho a ver lo que la empresa paga de renta.
 */
export function usarContratosDeLaParcela(parcelaId: string, puedeVer: boolean) {
  const carga = usarCarga(
    async () => (puedeVer ? ordenarContratosDeLaParcela(await apiContratos.listar({ parcelaId })) : []),
    [] as Contrato[],
    'No se pudieron cargar los contratos de la parcela.',
  );
  return { contratos: carga.datos, cargando: carga.cargando };
}
