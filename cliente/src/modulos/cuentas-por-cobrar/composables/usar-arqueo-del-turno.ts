import { ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { formatearMonto } from '@/modulos/core/utilidades/formato';
import { apiCaja } from '../servicios/caja.api';
import type { Arqueo } from '../servicios/tipos-de-caja';
import { cuerpoDelArqueo, edicionDeArqueo, faltantesDelArqueo, type EdicionDeArqueo } from './edicion-de-arqueo';
import { traerCatalogosConAviso } from './catalogos-con-aviso';
import type { DatosDeLaCaja } from './usar-datos-de-la-caja';
import { usarVentanaDeAccion } from './usar-ventana-de-accion';

type Clase = 'parcial' | 'de_cierre';

/** Qué se le dice a quien va a cerrar: lo contado y lo que pasa después; la diferencia solo si puede verla. */
function resumenDelCierre(datos: DatosDeLaCaja, arqueo: Arqueo): string {
  const turno = datos.turno.value;
  const diferencia = arqueo.diferencia === null ? '' : ` La diferencia es de ${formatearMonto(arqueo.diferencia)}.`;
  return (
    `Se cierra el turno ${turno?.numero ?? ''} de la caja «${turno?.cajaNombre ?? ''}» con ` +
    `${formatearMonto(arqueo.efectivoContado)} en efectivo contado.${diferencia} ` +
    'Después del cierre el turno no recibe ventas ni movimientos; solo se puede reabrir con permiso y motivo.'
  );
}

/** Pide confirmar con el resumen y cierra el turno; si el servidor dice cómo corregir, lo muestra. */
function crearCierre(datos: DatosDeLaCaja) {
  const avisos = usarAvisos();
  const cerrando = ref(false);

  async function cerrarTurno(arqueo: Arqueo): Promise<void> {
    const turno = datos.turno.value;
    if (!turno || cerrando.value) return;
    const mensaje = resumenDelCierre(datos, arqueo);
    if (!(await avisos.confirmar({ titulo: 'Cerrar el turno', mensaje, textoConfirmar: 'Cerrar turno' }))) return;
    cerrando.value = true;
    try {
      await apiCaja.cerrar(turno.id);
      avisos.exito('Turno cerrado.');
    } catch (error) {
      avisos.error(error instanceof Error ? error.message : 'No se pudo cerrar el turno. Intente de nuevo.');
    } finally {
      cerrando.value = false;
      await datos.recargar();
    }
  }

  return { cerrando, cerrarTurno };
}

/** El conteo de efectivo y de cheques no necesita el catálogo: sin él solo falta la sección de otros medios. */
const traerOtrosMedios = (datos: DatosDeLaCaja): Promise<boolean> =>
  traerCatalogosConAviso(datos, 'No se pudieron traer los otros medios de pago; puede contar efectivo y cheques.');

/** El arqueo (parcial o de cierre) y el cierre del turno. El cierre exige un arqueo de cierre vigente. */
export function usarArqueoDelTurno(datos: DatosDeLaCaja) {
  const clase = ref<Clase>('parcial');
  const cierre = crearCierre(datos);
  const ventana = usarVentanaDeAccion<EdicionDeArqueo, Arqueo>({
    inicial: edicionDeArqueo,
    validar: faltantesDelArqueo,
    enviar: (edicion) => {
      if (!datos.turno.value) throw new Error('No hay un turno abierto en esta caja.');
      return apiCaja.registrarArqueo(datos.turno.value.id, cuerpoDelArqueo(edicion, clase.value));
    },
    exito: () => (clase.value === 'de_cierre' ? 'Conteo de cierre registrado.' : 'Arqueo registrado.'),
    alTerminar: async (arqueo) => {
      await datos.recargar();
      if (clase.value === 'de_cierre') await cierre.cerrarTurno(arqueo);
    },
  });

  async function abrir(nueva: Clase): Promise<void> {
    clase.value = nueva;
    await traerOtrosMedios(datos);
    ventana.abrir();
  }

  return { ...ventana, ...cierre, clase, abrir };
}
