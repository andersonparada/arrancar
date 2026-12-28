import { useRouter, type Router } from 'vue-router';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarSesion } from '@/modulos/core/almacenes/sesion';
import { apiNovedades } from '../../servicios/novedades.api';
import { apiPlanillas } from '../../servicios/planillas.api';
import type { GoceRegistrado } from '../../servicios/vacaciones.api';

/** Crear y calcular la planilla pide ver montos y los dos permisos. */
export function puedePrepararElPago(puede: (permiso: string) => boolean): boolean {
  return ['planilla.montos.ver', 'planilla.planillas.crear', 'planilla.planillas.calcular'].every(puede);
}

/** Crea y calcula la planilla de vacaciones del día en que sale, y abre su ficha para revisarla y aprobarla. */
async function preparar(router: Router, trabajadorId: string, goce: GoceRegistrado): Promise<void> {
  const { primerDia: desde, novedadId } = goce;
  const delDia = await apiNovedades.listar({ trabajadorId, desde, hasta: desde });
  const grupoDePagoId = delDia.find((novedad) => novedad.id === novedadId)!.grupoDePagoId;
  const fechas = { desde, hasta: desde, fechaDePago: null, mesDeSeguridadSocial: null };
  const planilla = await apiPlanillas.crear({ grupoDePagoId, tipo: 'vacaciones', ...fechas });
  await apiPlanillas.calcular(planilla.id).catch((error: unknown) => {
    usarAvisos().error(error instanceof Error ? error.message : 'La planilla se creó, pero no se pudo calcular.');
  });
  await router.push({ name: 'planilla.planillas.ficha', params: { planillaId: planilla.id } });
}

/** Si algo falla, las vacaciones ya quedaron guardadas y el aviso lo dice. */
export function usarPagoDelGoce() {
  const avisos = usarAvisos();
  const sesion = usarSesion();
  const router = useRouter();

  /** @returns `false` si no se pudo preparar. */
  async function prepararElPago(trabajadorId: string, goce: GoceRegistrado): Promise<boolean> {
    try {
      await preparar(router, trabajadorId, goce);
      return true;
    } catch (error) {
      const motivo = error instanceof Error ? error.message : '';
      avisos.error(`Las vacaciones se guardaron, pero no se preparó el pago. ${motivo}`);
      return false;
    }
  }

  return { puedePagar: puedePrepararElPago((permiso) => sesion.puede(permiso)), prepararElPago };
}
