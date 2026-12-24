import { computed, ref, type Ref } from 'vue';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import {
  ayudaSinParcela,
  faltaDeLaParcela,
  laMismaParcela,
  nombreDeParcela,
  opcionesDeParcelas,
  parcelaPorMandar,
  type BaseDeLaCosecha,
  type ParcelaDeCosecha,
  type PedirParcela,
  type UltimaParcela,
} from './parcela-de-la-cosecha';
import type { EdicionDeCosecha } from './edicion-de-cosecha';
import { usarPedirParcela } from './usar-pedir-parcela';

/** La ayuda de «No sé» según quién mira y la base de la renta: la del ciclo o, si aún no tiene, la de la empresa. */
function usarAyudaSinParcela(baseDelCiclo: Ref<BaseDeLaCosecha | null>) {
  const sesion = usarSesion();
  const deLaEmpresa = () =>
    sesion.config<BaseDeLaCosecha>('cultivos.renta_en_especie.base_de_la_cosecha', 'parcela_anotada');
  return () =>
    ayudaSinParcela({
      veContratos: sesion.puede('parcelas.contratos.ver'),
      base: baseDelCiclo.value ?? deLaEmpresa(),
    });
}

/** La parcela de lo último guardado, para el viaje siguiente. */
function usarUltimaParcela() {
  const ultima = ref<UltimaParcela | null>(null);
  const recordar = ({ cicloId, parcelaId }: EdicionDeCosecha) => {
    ultima.value = cicloId && parcelaId ? { cicloId, parcelaId } : null;
  };
  return { ultima, recordar };
}

/** Lo que hay que mostrar de la parcela: entre cuáles elegir o la única, la ayuda y el atajo de la última. */
function campoDeLaParcela({ edicion, lista, pedir, ayuda, ultima }: DatosDelCampo) {
  const { cicloId, parcelaId: elegida } = edicion;
  return {
    /** Hay varias entre las que elegir. */
    opciones: pedir !== 'no_pedir' && lista.length > 1 ? opcionesDeParcelas(lista, pedir) : null,
    /** La única del ciclo, que se muestra sin preguntar. */
    unica: pedir !== 'no_pedir' && lista.length === 1 ? nombreDeParcela(lista[0]!) : '',
    obligatoria: pedir === 'obligatoria',
    ayuda: pedir === 'opcional' && !elegida ? ayuda() : undefined,
    laMisma: laMismaParcela(ultima, { cicloId, parcelas: lista, pedir, elegida }),
  };
}

interface DatosDelCampo {
  edicion: EdicionDeCosecha;
  lista: ParcelaDeCosecha[];
  pedir: PedirParcela;
  ayuda: () => string;
  ultima: UltimaParcela | null;
}

/** El campo de la parcela según la configuración de la empresa y las parcelas del ciclo elegido. */
export function usarParcelaDeCosecha(
  edicion: Ref<EdicionDeCosecha>,
  parcelas: Ref<ParcelaDeCosecha[]>,
  baseDelCiclo: Ref<BaseDeLaCosecha | null>,
) {
  const pedir = usarPedirParcela();
  const ayuda = usarAyudaSinParcela(baseDelCiclo);
  const { ultima, recordar } = usarUltimaParcela();
  const campo = computed(() =>
    campoDeLaParcela({ edicion: edicion.value, lista: parcelas.value, pedir: pedir(), ayuda, ultima: ultima.value }),
  );
  return {
    campoDeParcela: campo,
    faltaLaParcela: () => faltaDeLaParcela(parcelas.value, pedir(), edicion.value.parcelaId),
    conParcela: (): EdicionDeCosecha => ({
      ...edicion.value,
      parcelaId: parcelaPorMandar(parcelas.value, pedir(), edicion.value.parcelaId),
    }),
    recordar,
  };
}
