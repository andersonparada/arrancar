import { beforeEach, describe, expect, it } from 'vitest';
import type { PagoEnEfectivoAnulado } from '../../../../core/contratos/planilla-dinero-guardado.contratos.js';
import { operadorDePrueba } from '../../../../core/compartido/pruebas/dobles-compartidos.js';
import { EscenarioDeSalidas, HOY_DE_LA_SALIDA } from '../../../pruebas/dobles-de-salidas.js';
import { AnularSalidaDePlanilla } from './anular-salida-de-planilla.js';
import { SacarParaPlanilla } from './sacar-para-planilla.js';

const operador = operadorDePrueba();
let e: EscenarioDeSalidas;
let puedeSacar: boolean;

beforeEach(() => {
  e = new EscenarioDeSalidas();
  puedeSacar = true;
});

const dependencias = () => ({
  ...e.dependencias(),
  permisosDeUsuario: {
    enCuenta: async () => ({
      roles: [],
      directos: puedeSacar ? ['cuentas-por-cobrar.salidas-de-valores.crear'] : [],
    }),
  },
});
const sacar = (cambios: { entregadoA?: string; montoCentavos?: number; fecha?: string } = {}) =>
  new SacarParaPlanilla(dependencias()).ejecutar(operador, {
    ...{ anticipoDePlanillaId: 'mal', fecha: HOY_DE_LA_SALIDA, montoCentavos: 50000, entregadoA: 'Ana' },
    ...cambios,
  });
const anular = (cambios: Partial<PagoEnEfectivoAnulado> = {}) =>
  new AnularSalidaDePlanilla(dependencias()).ejecutar(operador, {
    ...{ anticipoDePlanillaId: 'mal', fecha: HOY_DE_LA_SALIDA, motivo: 'Persona equivocada' },
    ...cambios,
  });
const corregido = (montoCentavos: number) => ({
  anticipoDePlanillaId: 'bien',
  entregadoA: 'Beto',
  montoCentavos,
});
const guardadas = () => [...e.salidas.salidas.values()];

describe('sacar del dinero guardado para Planilla', () => {
  it('crea la salida de ese anticipo, la audita y la publica', async () => {
    const { salidaId } = await sacar();

    expect(e.salidas.salidas.get(salidaId)).toMatchObject({ destino: 'planilla', anticipoDePlanillaId: 'mal' });
    expect(e.auditoria.acciones()).toEqual(['cuentas-por-cobrar.salidas-de-valores:crear']);
    expect(e.publicador.publicados.map(({ nombre }) => nombre)).toEqual([
      'cuentas-por-cobrar.salida_de_valores_registrada',
    ]);
  });

  it('pide el permiso de registrar salidas', async () => {
    puedeSacar = false;

    await expect(sacar()).rejects.toMatchObject({ codigo: 'sin_permiso' });
    expect(guardadas()).toEqual([]);
  });

  it('si el dinero ya se contó, el rechazo habla del anticipo y no de la salida', async () => {
    e.ultimoConteo = '2027-01-09';

    await expect(sacar({ fecha: '2027-01-08' })).rejects.toThrow(
      'Ese dinero ya se contó el 09/01/2027. Pague el anticipo con fecha de hoy',
    );
  });

  it('un texto que la base no guarda responde igual quepa o no el monto', async () => {
    const entregadoA = 'Ana\u0000';
    e.saldo = 0;

    await expect(sacar({ entregadoA })).rejects.toMatchObject({ detalles: { campo: 'entregadoA' } });
    await expect(sacar()).rejects.toMatchObject({ codigo: 'efectivo_guardado_insuficiente' });
  });
});

describe('anular lo que Planilla pagó de lo guardado', () => {
  it('sin salida de ese pago no hace nada', async () => {
    await anular();

    expect(e.auditoria.acciones()).toEqual([]);
  });

  it('lo que no salió se anula, y solo con fecha de hoy', async () => {
    await sacar();

    await expect(anular({ fecha: '2027-01-09' })).rejects.toMatchObject({
      codigo: 'salida_de_planilla_se_anula_hoy',
    });
    await anular();

    expect(guardadas()).toEqual([expect.objectContaining({ estado: 'anulado' })]);
  });

  it('un motivo de 300 letras cabe: va sin el rótulo', async () => {
    await sacar();
    const motivo = 'x'.repeat(300);

    await anular({ motivo });

    expect(e.auditoria.entradas.at(-1)).toMatchObject({ accion: 'anular', motivo });
  });

  it('a otra persona por lo mismo queda vigente, ligada al correcto', async () => {
    await sacar();

    await anular({ corregido: corregido(50000) });

    expect(guardadas()).toEqual([
      expect.objectContaining({ estado: 'vigente', anticipoDePlanillaId: 'bien', entregadoA: 'Beto' }),
    ]);
    expect(e.auditoria.acciones()).toContain('cuentas-por-cobrar.salidas-de-valores:corregir');
  });

  it('por otro monto se anula y se saca el correcto', async () => {
    await sacar();

    await anular({ corregido: corregido(30000) });

    expect(guardadas().map(({ estado, efectivoCentavos }) => [estado, efectivoCentavos])).toEqual([
      ['anulado', 50000],
      ['vigente', 30000],
    ]);
  });
});
