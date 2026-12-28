import { computed, type Ref } from 'vue';
import { usarCarga } from '@/modulos/core/composables/usar-carga';
import { opcionesDeRegistros, textoSinOpciones } from '@/modulos/core/utilidades/edicion';
import { apiBancos, type Banco } from '../../servicios/bancos.api';
import { apiCuentasBancarias, type CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import type { EdicionDeCuentaBancaria } from './edicion-de-cuenta-bancaria';
import { tarjetasPrincipalesPosibles } from './tarjeta-de-credito';

/** Lo que se puede elegir en los selectores de la ventana de la cuenta bancaria: bancos (por nombre) y tarjeta principal. */
export function usarReferenciasDeCuentaBancaria(edicion: Ref<EdicionDeCuentaBancaria>) {
  const {
    datos: bancos,
    cargando: cargandoBancos,
    fallo: falloBancos,
  } = usarCarga(() => apiBancos.listar(), [] as Banco[], 'No se pudieron cargar los bancos.');
  const { datos: cuentas } = usarCarga(
    () => apiCuentasBancarias.listar(),
    [] as CuentaBancaria[],
    'No se pudieron cargar las cuentas bancarias.',
  );
  return computed(() => ({
    sinBancos: textoSinOpciones(cargandoBancos.value || falloBancos.value, bancos.value.length, 'Cree antes el banco'),
    bancoId: opcionesDeRegistros(
      [...bancos.value].sort((a, b) => String(a.nombre).localeCompare(String(b.nombre), 'es')),
      (banco) => String(banco.nombre),
      true,
    ),
    tarjetaPrincipalId: opcionesDeRegistros(
      tarjetasPrincipalesPosibles(cuentas.value, edicion.value),
      (cuenta) => cuenta.nombre,
      false,
    ),
  }));
}
