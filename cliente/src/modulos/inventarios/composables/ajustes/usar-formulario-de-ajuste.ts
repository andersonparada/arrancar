import { REVISE_LOS_CAMPOS } from '../compartido/avisos-del-formulario';
import { computed, ref, type Ref } from 'vue';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiAjustes, type Ajuste } from '../../servicios/ajustes.api';
import { usarAvisoDeReferencias } from '../compartido/referencias-que-faltan';
import { usarCatalogoDeRenglones } from '../documentos/usar-catalogo-de-renglones';
import { usarBodegasDeDocumento } from '../documentos/usar-referencias-de-documento';
import { ajusteNuevo, datosDeAjuste, erroresDeAjuste, type EdicionDeAjuste } from './edicion-de-ajuste';
import { usarReferenciasDeCosto } from './referencia-de-costo';
import { resumenDeAjuste } from './textos-de-ajuste';
import { usarDebitoFiscal } from './usar-debito-fiscal';
import { usarLineasDeAjuste } from './usar-lineas-de-ajuste';
import { usarSalidasCorregibles } from './usar-salidas-corregibles';

/** Lo que se dice al guardar, según el ajuste haya quedado esperando o ya aprobado. */
export function avisoDeAjusteRegistrado(ajuste: Pick<Ajuste, 'numero' | 'estado'>): string {
  return ajuste.estado === 'aprobado'
    ? `Ajuste n.º ${ajuste.numero} registrado y aprobado: el inventario ya cambió.`
    : `Ajuste n.º ${ajuste.numero} registrado. Falta su aprobación: el inventario no cambia hasta entonces.`;
}

/** Revisar lo escrito, confirmar con el resumen, enviar y llevar a la ficha del ajuste. */
function usarRegistroDeAjuste(edicion: Ref<EdicionDeAjuste>, nombreDeLaBodega: () => string) {
  const router = useRouter();
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();

  async function guardar(): Promise<void> {
    errores.value = erroresDeAjuste(edicion.value);
    if (Object.keys(errores.value).length) return avisos.error(REVISE_LOS_CAMPOS);
    const mensaje = resumenDeAjuste(edicion.value, nombreDeLaBodega());
    if (!(await avisos.confirmar({ titulo: 'Registrar ajuste', mensaje, textoConfirmar: 'Registrar' }))) return;
    let registrado: Ajuste | null = null;
    if (!(await enviar(async () => (registrado = await apiAjustes.registrar(datosDeAjuste(edicion.value)))))) return;
    const ajuste = registrado as Ajuste | null;
    if (!ajuste) return;
    avisos.exito(avisoDeAjusteRegistrado(ajuste));
    ajuste.avisos.forEach((aviso) => avisos.info(aviso));
    await router.push({ name: 'inventarios.ajustes.ficha', params: { ajusteId: ajuste.id } });
  }

  return { enviando, errores, guardar };
}

/** El formulario de un ajuste: bodega (con una sola, se elige sola), líneas con su causa y confirmación con resumen. */
export function usarFormularioDeAjuste() {
  const edicion = ref(ajusteNuevo());
  const opcionesDeBodegas = usarBodegasDeDocumento((unica) => {
    if (unica && !edicion.value.bodegaId) edicion.value.bodegaId = unica;
  });
  const nombre = computed(() => opcionesDeBodegas.value.find((o) => o.valor === edicion.value.bodegaId)?.texto ?? '');
  const catalogo = usarCatalogoDeRenglones();
  const salidas = usarSalidasCorregibles();
  const verCostos = usarSesion().puede('inventarios.costos.ver');
  if (verCostos)
    usarReferenciasDeCosto(edicion, (articuloId, fecha) => apiAjustes.referenciaDeCosto(articuloId, fecha));
  return {
    edicion,
    catalogo,
    salidas,
    lineas: usarLineasDeAjuste(edicion, catalogo, salidas),
    verCostos,
    opcionesDeBodegas,
    avisoDeReferencias: usarAvisoDeReferencias(),
    debito: usarDebitoFiscal(() => edicion.value.fecha),
    ...usarRegistroDeAjuste(edicion, () => nombre.value),
  };
}
