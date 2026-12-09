import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { opcionesDeRegistros, type OpcionDeRegistro } from '@/modulos/core/utilidades/edicion';
import { apiCuentasBancarias, type CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { textoDeCuentaConMoneda } from '../comunes/moneda-de-la-cuenta';

const textoDeLaCuenta = (cuenta: CuentaBancaria): string => textoDeCuentaConMoneda(cuenta.nombre, cuenta.moneda);

/** Las cuentas para elegir; cada una lleva su moneda (las extranjeras también en el texto). */
function opcionesDeCuentas(cuentas: CuentaBancaria[]): OpcionDeRegistro[] {
  const [vacia, ...opciones] = opcionesDeRegistros(cuentas, textoDeLaCuenta, true);
  return [vacia!, ...opciones.map((opcion, indice) => ({ ...opcion, moneda: cuentas[indice]!.moneda }))];
}

/**
 * Las cuentas bancarias para elegir: en un formulario (`campos`, obligatoria) y
 * en el filtro de una lista (`filtroDeCuenta`, con "Todas"), a partir de la
 * misma carga. La usan notas, transferencias, cheques, chequeras y el reporte.
 */
export function usarReferenciasDeCuenta() {
  const { datos: cuentasBancarias } = usarCarga(
    () => apiCuentasBancarias.listar(),
    [] as CuentaBancaria[],
    'No se pudieron cargar las cuentas bancarias.',
  );
  const porNombre = computed(() => [...cuentasBancarias.value].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  const campos = computed(() => ({ cuentaBancariaId: opcionesDeCuentas(porNombre.value) }));
  const filtroDeCuenta = computed(() => [
    { valor: null, texto: 'Todas' },
    ...porNombre.value.map((cuenta) => ({ valor: cuenta.id, texto: textoDeLaCuenta(cuenta) })),
  ]);
  return { campos, filtroDeCuenta, cuentasBancarias };
}
