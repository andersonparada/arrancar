import { computed, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  ayudaSinParcela,
  faltaDeLaParcela,
  nombreDeParcela,
  opcionesDeParcelas,
  parcelaPorMandar,
  type ParcelaDeCosecha,
  type PedirParcela,
} from './parcela-de-la-cosecha';
import type { EdicionDeCosecha } from './edicion-de-cosecha';

/** El campo de la parcela según la configuración de la empresa y las parcelas del ciclo elegido. */
export function usarParcelaDeCosecha(edicion: Ref<EdicionDeCosecha>, parcelas: Ref<ParcelaDeCosecha[]>) {
  const sesion = usarSesion();
  const pedir = () => sesion.config<PedirParcela>('cultivos.cosechas.pedir_parcela', 'opcional');
  const campo = computed(() => {
    const lista = parcelas.value;
    const sinElegir = pedir() === 'opcional' && !edicion.value.parcelaId;
    return {
      /** Hay varias entre las que elegir. */
      opciones: pedir() !== 'no_pedir' && lista.length > 1 ? opcionesDeParcelas(lista, pedir()) : null,
      /** La única del ciclo, que se muestra sin preguntar. */
      unica: pedir() !== 'no_pedir' && lista.length === 1 ? nombreDeParcela(lista[0]!) : '',
      obligatoria: pedir() === 'obligatoria',
      ayuda: sinElegir ? ayudaSinParcela(sesion.puede('parcelas.contratos.ver')) : undefined,
    };
  });
  return {
    campoDeParcela: campo,
    faltaLaParcela: () => faltaDeLaParcela(parcelas.value, pedir(), edicion.value.parcelaId),
    conParcela: (): EdicionDeCosecha => ({
      ...edicion.value,
      parcelaId: parcelaPorMandar(parcelas.value, pedir(), edicion.value.parcelaId),
    }),
  };
}
