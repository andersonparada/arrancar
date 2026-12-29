import { computed, reactive } from 'vue';
import { useRouter } from 'vue-router';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { usarAvisoAlSalir } from '@/modulos/core/composables/usar-aviso-al-salir';
import { usarIntercambio } from '@/modulos/core/composables/intercambio/usar-intercambio';
import { apiPresupuestos } from '../../servicios/presupuestos.api';
import { usarVentanaDeRubro } from '../rubros/usar-ventana-de-rubro';
import { hayCapturaAMedias } from './captura';
import { usarAccionesDePresupuesto } from './usar-acciones-de-presupuesto';
import { usarCambios } from './usar-cambios';
import { usarCaptura } from './usar-captura';
import { usarCeldas } from './usar-celdas';
import { usarCopia } from './usar-copia';
import { usarFichaDePresupuesto } from './usar-ficha-de-presupuesto';
import { usarNoPrevisto } from './usar-no-previsto';
import { usarGuardados } from './usar-guardados';
import { usarPrincipal } from './usar-principal';
import type { Fila } from './filas';

type Ficha = ReturnType<typeof usarFichaDePresupuesto>;

/** «Nuevo rubro» sin salir del presupuesto: al guardarlo queda elegido. */
function usarRubroAlVuelo(ficha: Ficha, elegir: (id: string) => void) {
  return usarVentanaDeRubro(async (rubro) => {
    await ficha.recargarRubros();
    elegir(rubro.id);
  });
}

/** Lo que se puede hacer con lo anotado, según el estado y los permisos. */
function usarLoAnotado(id: string, ficha: Ficha) {
  const { meses, renglones, recargar, alDia } = ficha;
  const guardados = usarGuardados();
  const guardando = computed(() => guardados.pendientes.value > 0);
  usarAvisoAlSalir(() => guardando.value);
  const captura = usarCaptura({ presupuestoId: id, meses, renglones, guardados, recargar, alDia });
  const celdas = usarCeldas({ presupuestoId: id, renglones, recargar, alDia, guardados });
  const acciones = usarAccionesDePresupuesto({
    ...ficha,
    esperarGuardados: guardados.esperar,
    hayAMedias: () => hayCapturaAMedias(captura.captura.value),
  });
  const rubro = usarRubroAlVuelo(ficha, (rubroId) => (captura.captura.value.rubroId = rubroId));

  function cambiarFila(fila: Fila): void {
    if (captura.cambiar(fila)) window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return {
    ...{ captura: reactive(captura), celdas: reactive(celdas), rubro: reactive(rubro) },
    ...{ acciones: reactive(acciones), cambiarFila, guardando },
  };
}

/** Todo lo de la ficha de un presupuesto, para que la página solo arme. */
export function usarPantallaDeFicha(presupuestoId: string) {
  const router = useRouter();
  const sesion = usarSesion();
  const ficha = usarFichaDePresupuesto(presupuestoId);
  const intercambio = usarIntercambio(apiPresupuestos.intercambioDeRenglones(presupuestoId), ficha.recargar);
  const puedeEditar = computed(() => ficha.editable.value && sesion.puede('presupuestos.presupuestos.editar'));
  const cambiable = computed(
    () => ficha.presupuesto.value?.estado === 'aprobado' && sesion.puede('presupuestos.presupuestos.aprobar'),
  );
  const editarDatos = () => router.push({ name: 'presupuestos.presupuestos.editar', params: { presupuestoId } });

  const verComoVa = () => router.push({ name: 'presupuestos.como-va', query: { presupuesto: presupuestoId } });

  return {
    ...ficha,
    ...usarLoAnotado(presupuestoId, ficha),
    ...{ intercambio, puedeEditar, cambiable, editarDatos, verComoVa },
    cambio: reactive(usarCambios(presupuestoId, ficha.recargar)),
    noPrevisto: reactive(usarNoPrevisto({ presupuestoId, meses: ficha.meses, recargar: ficha.recargar })),
    principal: reactive(usarPrincipal(presupuestoId, ficha.recargar)),
    copia: reactive(usarCopia()),
  };
}
