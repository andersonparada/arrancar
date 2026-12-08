import { beforeEach, describe, expect, it } from 'vitest';
import {
  AuditoriaEnMemoria,
  UnidadDeTrabajoEnMemoria,
  operadorDePrueba,
} from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { CondicionesEnMemoria, PlazoFijo } from '../../../pruebas/dobles-de-cartera.js';
import { GuardarCondicionesDeCredito } from './guardar-condiciones-de-credito.js';
import { ObtenerCondicionesDeCredito } from './obtener-condiciones-de-credito.js';
import { guardiaDePrueba } from '../../funciones/dobles-de-funciones.soporte.js';

const CLIENTE = crypto.randomUUID();
const operador = operadorDePrueba();

let condiciones: CondicionesEnMemoria;
let auditoria: AuditoriaEnMemoria;
let guardar: GuardarCondicionesDeCredito;
let obtener: ObtenerCondicionesDeCredito;

beforeEach(() => {
  const unidadDeTrabajo = new UnidadDeTrabajoEnMemoria();
  const plazo = new PlazoFijo(1);
  condiciones = new CondicionesEnMemoria();
  condiciones.clientes.add(CLIENTE);
  auditoria = new AuditoriaEnMemoria();
  guardar = new GuardarCondicionesDeCredito({
    guardia: guardiaDePrueba(unidadDeTrabajo),
    condiciones,
    plazo,
    auditoria,
  });
  obtener = new ObtenerCondicionesDeCredito({ guardia: guardiaDePrueba(unidadDeTrabajo), condiciones, plazo });
});

describe('condiciones de crédito por empresa (VU-P9)', () => {
  it('un cliente sin condiciones usa el plazo por omisión y no tiene límite', async () => {
    expect(await obtener.ejecutar(operador, CLIENTE)).toEqual({
      clienteId: CLIENTE,
      diasDeCredito: null,
      limiteDeCredito: null,
      mesesPorOmision: 1,
    });
  });

  it('guarda los días y el límite (en centavos) y devuelve el límite como texto', async () => {
    const dto = await guardar.ejecutar(operador, {
      clienteId: CLIENTE,
      cambio: { diasDeCredito: 30, limiteCentavos: 500000 },
    });
    expect(dto).toMatchObject({ diasDeCredito: 30, limiteDeCredito: '5000.00' });
    expect(condiciones.guardadas.get(CLIENTE)).toEqual({ diasDeCredito: 30, limiteCentavos: 500000 });
  });

  it('lo que el cambio no trae se queda como estaba y vaciar un campo guarda null', async () => {
    await guardar.ejecutar(operador, { clienteId: CLIENTE, cambio: { diasDeCredito: 30, limiteCentavos: 500000 } });
    await guardar.ejecutar(operador, { clienteId: CLIENTE, cambio: { limiteCentavos: null } });
    expect(condiciones.guardadas.get(CLIENTE)).toEqual({ diasDeCredito: 30, limiteCentavos: null });
  });

  it('audita corregir con las condiciones de antes y de después, solo si algo cambió', async () => {
    await guardar.ejecutar(operador, { clienteId: CLIENTE, cambio: { diasDeCredito: 30 } });
    await guardar.ejecutar(operador, { clienteId: CLIENTE, cambio: { diasDeCredito: 30 } });
    expect(auditoria.entradas).toHaveLength(1);
    expect(auditoria.entradas[0]).toMatchObject({
      recurso: 'cuentas-por-cobrar.condiciones-de-credito',
      accion: 'corregir',
      registroId: CLIENTE,
      anterior: {
        antes: { diasDeCredito: null, limiteCentavos: null },
        despues: { diasDeCredito: 30, limiteCentavos: null },
      },
    });
  });

  it.each([
    [{ diasDeCredito: 366 }],
    [{ diasDeCredito: -1 }],
    [{ diasDeCredito: 1.5 }],
    [{ limiteCentavos: 0 }],
    [{ limiteCentavos: -100 }],
  ])('rechaza %j', async (cambio) => {
    await expect(guardar.ejecutar(operador, { clienteId: CLIENTE, cambio: cambio })).rejects.toMatchObject({
      codigo: 'condiciones_de_credito_invalidas',
    });
  });

  it('rechaza al cliente que no existe', async () => {
    await expect(
      guardar.ejecutar(operador, { clienteId: crypto.randomUUID(), cambio: { diasDeCredito: 5 } }),
    ).rejects.toMatchObject({
      codigo: 'no_encontrado',
    });
    await expect(obtener.ejecutar(operador, crypto.randomUUID())).rejects.toMatchObject({ codigo: 'no_encontrado' });
  });
});
