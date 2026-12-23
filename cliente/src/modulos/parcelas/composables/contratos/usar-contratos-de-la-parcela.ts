import { reactive } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiContratos, type Contrato, type ContratoQueCubre } from '../../servicios/contratos.api';
import { ordenarContratosDeLaParcela } from './orden-de-contratos';

interface ContratosDeLaParcela {
  contratos: Contrato[];
  deArriba: ContratoQueCubre[];
}

const NINGUNO: ContratosDeLaParcela = { contratos: [], deArriba: [] };

async function traer(parcelaId: string): Promise<ContratosDeLaParcela> {
  const [contratos, deArriba] = await Promise.all([
    apiContratos.listar({ parcelaId }),
    apiContratos.queCubren(parcelaId),
  ]);
  return { contratos: ordenarContratosDeLaParcela(contratos), deArriba };
}

/**
 * Los contratos de la parcela de la ficha: los que la nombran y los de sus terrenos de arriba que la cubren. Solo se
 * piden si el usuario puede ver contratos: ver una parcela no da derecho a ver lo que la empresa paga de renta.
 */
export function usarContratosDeLaParcela(parcelaId: string, puedeVer: boolean) {
  const carga = usarCarga(
    () => (puedeVer ? traer(parcelaId) : Promise.resolve(NINGUNO)),
    NINGUNO,
    'No se pudieron cargar los contratos de la parcela.',
  );
  const estado = reactive({ datos: carga.datos, cargando: carga.cargando, fallo: carga.fallo });
  return { estado, recargar: carga.cargar };
}
