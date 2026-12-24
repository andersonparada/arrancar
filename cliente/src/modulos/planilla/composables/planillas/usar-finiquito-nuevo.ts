import { numeroConAnio } from '@/modulos/core/utilidades/numero-con-anio';
import { useRouter } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { fechaDeHoy } from '../cifras/fecha-de-hoy';
import type { GrupoDePago } from '../../servicios/grupos-de-pago.api';
import { apiPlanillas } from '../../servicios/planillas.api';
import {
  datosDeFiniquitoNuevo,
  finiquitoNuevoAbierto,
  finiquitoNuevoCerrado,
  problemasDeFiniquitoNuevo,
  resumenDeFiniquitoNuevo,
} from './edicion-de-finiquito';
import { usarAccionConVentana } from './usar-accion-con-ventana';

/** Con un solo grupo activo no hay nada que elegir: queda puesto. */
const grupoUnicoDe = (grupos: GrupoDePago[]): string | null => {
  const activos = grupos.filter((g) => g.activo);
  return activos.length === 1 ? (activos[0]?.id ?? null) : null;
};

/**
 * La ventana «Nueva planilla de finiquito»: el grupo y el rango de fechas de fin de quienes se liquidan. Antes de crear
 * resume lo que va a pasar; al crear abre la ficha. Los embargos ya los retiene el cálculo y salen como avisos del
 * recibo: la advertencia fija de «retener a mano» que manda el servidor ya no se muestra.
 */
export function usarFiniquitoNuevo(grupos: () => GrupoDePago[]) {
  const router = useRouter();
  const avisos = usarAvisos();
  const nombreDelGrupo = (id: string | null): string => grupos().find((g) => g.id === id)?.nombre ?? 'el grupo';
  const accion = usarAccionConVentana({
    cerrada: finiquitoNuevoCerrado,
    validar: problemasDeFiniquitoNuevo,
    confirmar: (edicion) =>
      avisos.confirmar({
        titulo: 'Crear planilla de finiquito',
        mensaje: resumenDeFiniquitoNuevo(edicion, nombreDelGrupo(edicion.grupoDePagoId)),
        textoConfirmar: 'Crear planilla',
      }),
    enviar: (edicion) => apiPlanillas.crearFiniquito(datosDeFiniquitoNuevo(edicion)),
    exito: (planilla) => `Planilla de finiquito ${numeroConAnio(planilla.numero, planilla.anio)} creada.`,
    alTerminar: (planilla) => {
      void router.push({ name: 'planilla.planillas.ficha', params: { planillaId: planilla.id } });
    },
  });

  return { ...accion, abrir: () => accion.abrir(finiquitoNuevoAbierto(fechaDeHoy(), grupoUnicoDe(grupos()))) };
}
