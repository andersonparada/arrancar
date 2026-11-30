import { reactive, ref, watch, type Ref } from 'vue';
import { usarAvisos } from '@/modulos/core/almacenes/avisos';
import { usarFormulario } from '@/modulos/core/composables/usar-formulario';
import { apiCortesDeTarjeta, type CorteDeTarjeta, type DatosDeCorte } from '../../servicios/cortes-de-tarjeta.api';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import {
  datosDeCorte,
  edicionDeCorte,
  fechaDeCortePropuesta,
  fechaLimiteAlCambiarElCorte,
  type EdicionDeCorte,
} from './edicion-de-corte';

const SIN_EDICION: EdicionDeCorte = { ...edicionDeCorte(), abierta: false };

const enviarCorte = (cuentaId: string, id: string | null, datos: DatosDeCorte) =>
  id ? apiCortesDeTarjeta.corregir(id, datos) : apiCortesDeTarjeta.registrar(cuentaId, datos);

/** Al cambiar la fecha de corte de un corte nuevo, la fecha límite se vuelve a proponer si el usuario no la tocó. */
function usarFechaLimiteSugerida(edicion: Ref<EdicionDeCorte>, diasParaPagar: () => number | null | undefined): void {
  watch(
    () => edicion.value.fechaDeCorte,
    (nueva, anterior) => {
      if (!edicion.value.abierta || edicion.value.id) return;
      const actual = { fechaDeCorte: nueva, fechaLimiteDePago: edicion.value.fechaLimiteDePago };
      edicion.value.fechaLimiteDePago = fechaLimiteAlCambiarElCorte(actual, anterior, diasParaPagar());
    },
  );
}

/**
 * La ventana de registrar o corregir un corte. Un corte nuevo trae la fecha de corte del mes siguiente al último y la
 * fecha límite con los días para pagar de la tarjeta; ambas se pueden cambiar.
 */
export function usarEdicionDeCorte(
  cuenta: Ref<CuentaBancaria | null>,
  ultimaFechaDeCorte: () => string | null,
  alGuardar: () => Promise<void>,
) {
  const avisos = usarAvisos();
  const edicion = ref<EdicionDeCorte>({ ...SIN_EDICION });
  const { enviando, errores, enviar } = usarFormulario();

  function abrir(corte?: CorteDeTarjeta): void {
    const fechaDeCorte = fechaDeCortePropuesta(ultimaFechaDeCorte(), cuenta.value?.diaDeCorte);
    edicion.value = edicionDeCorte(corte, { fechaDeCorte, diasParaPagar: cuenta.value?.diasParaPagar });
    errores.value = {};
  }

  usarFechaLimiteSugerida(edicion, () => cuenta.value?.diasParaPagar);

  const cerrar = (): void => void (edicion.value = { ...SIN_EDICION });

  async function guardar(): Promise<void> {
    const cuentaId = cuenta.value?.id;
    const { id } = edicion.value;
    if (!cuentaId || !(await enviar(() => enviarCorte(cuentaId, id, datosDeCorte(edicion.value))))) return;
    avisos.exito(id ? 'Corte corregido.' : 'Corte registrado: ya se puede conciliar.');
    cerrar();
    await alGuardar();
  }

  return reactive({ edicion, enviando, errores, abrir, cerrar, guardar });
}
