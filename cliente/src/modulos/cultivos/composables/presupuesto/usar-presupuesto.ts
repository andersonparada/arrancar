import { computed, ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiPresupuesto, type RenglonDePresupuesto } from '../../servicios/presupuesto.api';
import { apiRubros, type Rubro } from '../../servicios/rubros.api';
import { apiTiposDeLabor, type TipoDeLabor } from '../../servicios/tipos-de-labor.api';
import {
  datosDeRenglon,
  edicionDeRenglon,
  renglonDePresupuestoNuevo,
  tablaDePresupuesto,
  type EdicionDeRenglon,
} from './edicion-de-presupuesto';
import { usarCopiaDePresupuesto } from './usar-copia-de-presupuesto';

const SIN_RENGLONES: RenglonDePresupuesto[] = [];

/** Lo que dice la confirmación antes de quitar un renglón: qué se va y que queda en la auditoría. */
const resumenDeQuitar = (renglon: RenglonDePresupuesto): string =>
  `¿Quitar «${renglon.concepto}» (${formatearMonto(renglon.monto)}) del presupuesto? Queda registrado en la auditoría.`;

/** La ventana de un renglón: abrirla y guardar lo escrito, avisando y recargando la tabla. */
function usarVentanaDeRenglon(cicloId: string, cargar: () => Promise<void>) {
  const avisos = usarAvisos();
  const { enviando, errores, enviar } = usarFormulario();
  const edicion = ref<EdicionDeRenglon>({ ...renglonDePresupuestoNuevo(), abierta: false });

  function abrir(renglon?: RenglonDePresupuesto, mesInicial = ''): void {
    edicion.value = renglon ? edicionDeRenglon(renglon) : renglonDePresupuestoNuevo(mesInicial);
    errores.value = {};
  }

  async function guardar(): Promise<void> {
    const { id } = edicion.value;
    const datos = datosDeRenglon(edicion.value);
    const accion = () => (id ? apiPresupuesto.actualizar(cicloId, id, datos) : apiPresupuesto.crear(cicloId, datos));
    if (!(await enviar(accion))) return;
    avisos.exito(id ? 'Renglón actualizado.' : 'Renglón agregado al presupuesto.');
    edicion.value.abierta = false;
    await cargar();
  }

  return { edicion, enviando, errores, abrir, guardar };
}

/** Quitar un renglón: confirma con el resumen de lo que se va, avisa si el servidor no deja y recarga la tabla. */
function usarQuitarRenglon(cicloId: string, cargar: () => Promise<void>) {
  const avisos = usarAvisos();

  return async function quitar(renglon: RenglonDePresupuesto): Promise<void> {
    const aceptado = await avisos.confirmar({
      titulo: 'Quitar del presupuesto',
      mensaje: resumenDeQuitar(renglon),
      textoConfirmar: 'Quitar',
      peligroso: true,
    });
    if (!aceptado) return;
    try {
      await apiPresupuesto.eliminar(cicloId, renglon.id);
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo quitar el renglón.');
      return;
    }
    avisos.exito('Renglón quitado del presupuesto.');
    await cargar();
  };
}

/** Los rubros y los tipos de labor que se ofrecen al anotar un renglón. */
function usarCatalogosDelPresupuesto() {
  const { datos: rubros } = usarCarga(() => apiRubros.listar(), [] as Rubro[], 'No se pudieron cargar los rubros.');
  const { datos: tiposDeLabor } = usarCarga(
    () => apiTiposDeLabor.listar(),
    [] as TipoDeLabor[],
    'No se pudieron cargar los tipos de labor.',
  );
  return { rubros, tiposDeLabor };
}

/** El presupuesto de un ciclo: su tabla por rubro y mes, y agregar, editar, quitar, copiar y el Excel. */
export function usarPresupuesto(cicloId: string) {
  const {
    datos: renglones,
    cargando,
    cargar,
  } = usarCarga(() => apiPresupuesto.listar(cicloId), SIN_RENGLONES, 'No se pudo cargar el presupuesto.');

  return {
    renglones,
    cargando,
    tabla: computed(() => tablaDePresupuesto(renglones.value)),
    ...usarCatalogosDelPresupuesto(),
    quitar: usarQuitarRenglon(cicloId, cargar),
    ventana: usarVentanaDeRenglon(cicloId, cargar),
    copia: usarCopiaDePresupuesto(cicloId, cargar),
    intercambio: usarIntercambio(apiPresupuesto.intercambioDe(cicloId), cargar),
  };
}
