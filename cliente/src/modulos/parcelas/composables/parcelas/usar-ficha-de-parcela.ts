import { computed, ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiParcelas, type FichaDeParcela, type NodoDeParcela, type Parcela } from '../../servicios/parcelas.api';
import { usarDibujosDeParcela } from '../dibujos/usar-dibujos-de-parcela';
import { usarContratosDeLaParcela } from '../contratos/usar-contratos-de-la-parcela';
import { usarMedicionesDeParcela } from '../mediciones/usar-mediciones-de-parcela';
import { usarUsosDeParcela } from '../usos/usar-usos-de-parcela';
import { usarAjustesDeSuperficie } from '../superficie/usar-ajustes-de-superficie';
import { sumasDeSubparcelas } from './arbol-de-parcelas';
import { usarBajaDeParcela } from './usar-baja-de-parcela';

/** Las pestañas de la ficha: los datos, las mediciones, el dibujo, los usos, los inmuebles que abarca y los contratos que la cubren. */
export const PESTANAS_DE_PARCELA = [
  { clave: 'datos', texto: 'Datos' },
  { clave: 'mediciones', texto: 'Mediciones' },
  { clave: 'dibujo', texto: 'Dibujo' },
  { clave: 'usos', texto: 'Usos' },
  { clave: 'inmuebles', texto: 'Inmuebles' },
  { clave: 'contratos', texto: 'Contratos' },
] as const;
export type PestanaDeParcela = (typeof PESTANAS_DE_PARCELA)[number]['clave'];

/** Las pestañas que ve el usuario: «Contratos» solo con el permiso de ver contratos. */
export const pestanasVisibles = (puedeVerContratos: boolean) =>
  PESTANAS_DE_PARCELA.filter(({ clave }) => clave !== 'contratos' || puedeVerContratos);

/** La pestaña que pide la dirección (al volver de caminar), o «Datos». */
export const pestanaPedida = (pedida: unknown): PestanaDeParcela =>
  PESTANAS_DE_PARCELA.find(({ clave }) => clave === pedida)?.clave ?? 'datos';

/** Los datos de la ficha y sus subparcelas, que se vuelven a leer juntos. */
function usarDatosDeLaFicha(parcelaId: string) {
  const ficha = usarCarga(
    () => apiParcelas.obtener(parcelaId),
    null as FichaDeParcela | null,
    'No se pudo cargar la parcela.',
  );
  const hijas = usarCarga(
    () => apiParcelas.listar({ parcelaMadreId: parcelaId }),
    [] as Parcela[],
    'No se pudieron cargar las subparcelas.',
  );
  // El árbol activo de su localidad, completo: de ahí salen las sumas de las subparcelas a toda profundidad.
  const arbol = usarCarga(
    async () => {
      const localidadId = ficha.datos.value?.localidadId ?? (await apiParcelas.obtener(parcelaId)).localidadId;
      return apiParcelas.arbol({ localidadId, texto: '', soloActivas: true });
    },
    [] as NodoDeParcela[],
    'No se pudo calcular la superficie de las subparcelas.',
  );
  const recargar = async () => {
    await Promise.all([ficha.cargar(), hijas.cargar(), arbol.cargar()]);
  };
  const sumas = computed(() => sumasDeSubparcelas(arbol.datos.value));
  return { registro: ficha.datos, cargando: ficha.cargando, subparcelas: hijas.datos, sumas, recargar };
}

/** Las acciones que llevan a otra pantalla: editar la parcela, agregarle una subparcela o registrarle un contrato. */
function usarNavegacionDeLaFicha(parcelaId: string, localidadId: () => string | undefined) {
  const router = useRouter();
  return {
    editar: () => router.push({ name: 'parcelas.parcelas.editar', params: { parcelaId } }),
    nuevaSubparcela: () =>
      router.push({ name: 'parcelas.parcelas.nueva', query: { localidad: localidadId(), madre: parcelaId } }),
    nuevoContrato: () =>
      router.push({ name: 'parcelas.contratos.nuevo', query: { localidad: localidadId(), parcela: parcelaId } }),
  };
}

/** La ficha de la parcela: sus datos, sus subparcelas, lo que se hace con ella y sus mediciones. */
export function usarFichaDeParcela(parcelaId: string) {
  const { mostrar } = usarAjustesDeSuperficie();
  const datos = usarDatosDeLaFicha(parcelaId);
  const puedeVerContratos = usarSesion().puede('parcelas.contratos.ver');
  return {
    ...datos,
    pestanas: pestanasVisibles(puedeVerContratos),
    contratos: usarContratosDeLaParcela(parcelaId, puedeVerContratos),
    mostrar,
    pestana: ref<PestanaDeParcela>(pestanaPedida(useRoute().query.pestana)),
    dibujos: usarDibujosDeParcela(parcelaId, () => datos.registro.value, datos.recargar),
    ...usarNavegacionDeLaFicha(parcelaId, () => datos.registro.value?.localidadId),
    mediciones: usarMedicionesDeParcela(parcelaId, datos.recargar),
    usos: usarUsosDeParcela(parcelaId, datos.recargar),
    ...usarBajaDeParcela(datos.registro, datos.recargar),
  };
}
