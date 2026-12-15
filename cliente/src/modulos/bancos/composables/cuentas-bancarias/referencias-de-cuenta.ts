import { computed } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { apiCuentasBancarias, type CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { opcionesDeCuentasConMoneda, textoDeCuentaConMoneda } from '../comunes/moneda-de-la-cuenta';

const textoDeLaCuenta = (cuenta: CuentaBancaria): string => textoDeCuentaConMoneda(cuenta.nombre, cuenta.moneda);

/**
 * Las cuentas bancarias para elegir: en un formulario (`campos`, obligatoria) y
 * en el filtro de una lista (`filtroDeCuenta`, con "Todas"), a partir de la
 * misma carga. Con `habilitado` en falso (sin permiso para ver cuentas) no se consulta y quedan vacías. La usan notas, transferencias, cheques, chequeras y el reporte.
 */
export function usarReferenciasDeCuenta(habilitado = true) {
  const { datos: cuentasBancarias } = usarCarga(
    () => (habilitado ? apiCuentasBancarias.listar() : Promise.resolve([] as CuentaBancaria[])),
    [] as CuentaBancaria[],
    'No se pudieron cargar las cuentas bancarias.',
  );
  const porNombre = computed(() => [...cuentasBancarias.value].sort((a, b) => a.nombre.localeCompare(b.nombre, 'es')));
  const campos = computed(() => ({ cuentaBancariaId: opcionesDeCuentasConMoneda(porNombre.value) }));
  const filtroDeCuenta = computed(() => [
    { valor: null, texto: 'Todas' },
    ...porNombre.value.map((cuenta) => ({ valor: cuenta.id, texto: textoDeLaCuenta(cuenta) })),
  ]);
  return { campos, filtroDeCuenta, cuentasBancarias };
}
