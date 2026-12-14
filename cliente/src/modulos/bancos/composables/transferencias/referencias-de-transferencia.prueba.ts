import { createPinia, setActivePinia } from 'pinia';
import { ref } from 'vue';
import { beforeEach, describe, expect, it } from 'vitest';
import { monedaDeLaCuenta } from '../comunes/moneda-de-la-cuenta';
import type { CuentaBancaria } from '../../servicios/cuentas-bancarias.api';
import { edicionDe } from './edicion-de-transferencia';
import { usarReferenciasDeTransferencia } from './referencias-de-transferencia';

const cuenta = (id: string, nombre: string, moneda: string) => ({ id, nombre, moneda }) as CuentaBancaria;

describe('opciones de cuenta de una transferencia', () => {
  beforeEach(() => setActivePinia(createPinia()));
  it('llevan la moneda y el texto con ella, y el destino no ofrece el origen', () => {
    const cuentas = ref([cuenta('q', 'Caja', 'GTQ'), cuenta('d', 'Ahorro', 'USD')]);
    const edicion = ref({ ...edicionDe(), cuentaOrigenId: 'q' });
    const { referencias } = usarReferenciasDeTransferencia(cuentas, edicion);
    const origen = referencias.value.cuentaOrigenId;
    expect(origen.map((o) => o.texto)).toEqual(['Elija una opción', 'Ahorro (USD)', 'Caja']);
    expect(monedaDeLaCuenta(origen, 'd')).toBe('USD');
    expect(referencias.value.cuentaDestinoId.map((o) => o.valor)).toEqual([null, 'd']);
  });
});
