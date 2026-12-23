import { beforeEach, describe, expect, it } from 'vitest';
import {
  activoNuevo,
  armarCostos,
  asignacion,
  lineaDePrueba,
  operador,
  type EscenarioDeCostos,
} from '../../../pruebas/escenario-de-costos.soporte.js';

/** CT-ORI-g, C-8: una nota sin marca no se aplica a un activo antes de su fecha de efecto. Hoy es el 18/11/2026. */
let e: EscenarioDeCostos;

beforeEach(async () => {
  e = await armarCostos();
  empiezaEl('2026-01-01');
});

const empiezaEl = (fechaDeInicio: string | null) =>
  Object.assign(e.dependencias.cargaInicial.estado, { fechaDeInicio });

const sembrar = (cambios: Parameters<typeof lineaDePrueba>[0] = {}) => {
  const linea = lineaDePrueba(cambios);
  e.lineas.sembrar(linea);
  return linea.lineaId;
};

const nota = (cambios: Parameters<typeof lineaDePrueba>[0] = {}) =>
  sembrar({
    tipoDeDocumento: 'nota_de_credito',
    esActivoFijo: false,
    facturaCapitalizada: true,
    costoCentavos: 10_000,
    documento: 'N-7',
    ...cambios,
  });

/** Un activo que ya existía (como una obra cargada como saldo inicial), creado antes de mover el inicio. */
const activoExistente = async (tipoDeRegistro: 'activo' | 'bien_de_control' = 'activo') => {
  const destino = { activoNuevo: activoNuevo(e.claseId, { tipoDeRegistro }) };
  const { activos } = await e.capitalizar.ejecutar(operador, {
    asignaciones: [asignacion(sembrar(), 100_000, destino)],
  });
  e.publicador.publicados.length = 0;
  return activos[0]!.id;
};

/** Aplica las notas al activo y, con `conCompra`, también otra factura en la misma operación. */
const aplicar = (activoId: string, notas: string[], { conCompra = false } = {}) => {
  const factura = conCompra ? [asignacion(sembrar(), 100_000, { activoId })] : [];
  const deLasNotas = notas.map((id) => asignacion(id, -10_000, { activoId }));
  return e.capitalizar.ejecutar(operador, { asignaciones: [...factura, ...deLasNotas] });
};

const mensaje = (fecha: string) =>
  `La nota de crédito N-7 cuenta desde el ${fecha}. Aplíquela al activo a partir de ese día; mientras tanto queda en ` +
  '«Por capitalizar».';

describe('aplicar una nota sin marca antes de que la empresa empiece', () => {
  let activoId: string;

  beforeEach(async () => {
    activoId = await activoExistente();
  });

  it('se rechaza el día anterior, con el inicio de la empresa en el mensaje', async () => {
    empiezaEl('2026-11-19');

    await expect(aplicar(activoId, [nota()])).rejects.toMatchObject({
      codigo: 'nota_antes_de_su_fecha',
      message: mensaje('19/11/2026, el inicio de la empresa'),
    });
  });

  it('se acepta el mismo día', async () => {
    empiezaEl('2026-11-18');

    await expect(aplicar(activoId, [nota()])).resolves.toMatchObject({ costos: 1 });
  });

  it('sin fecha de inicio rige la emisión: la que ya llegó se acepta y la futura se rechaza', async () => {
    empiezaEl(null);
    await expect(aplicar(activoId, [nota()])).resolves.toMatchObject({ costos: 1 });

    await expect(aplicar(activoId, [nota({ fechaEmision: '2026-12-01' })])).rejects.toMatchObject({
      message: mensaje('01/12/2026'),
    });
  });

  it('junto con la compra no se guarda nada y dice que lo demás sí puede', async () => {
    empiezaEl('2026-12-01');
    const antes = e.costos.registros.size;

    await expect(aplicar(activoId, [nota()], { conCompra: true })).rejects.toMatchObject({
      message: `${mensaje('01/12/2026, el inicio de la empresa')} Lo demás puede capitalizarlo ahora.`,
    });

    expect(e.publicador.publicados).toEqual([]);
    expect(e.costos.registros.size).toBe(antes);
  });

  it('con varias notas nombra la de fecha de efecto más reciente', async () => {
    empiezaEl(null);
    const vieja = nota({ fechaEmision: '2026-12-01', documento: 'N-1' });
    const reciente = nota({ fechaEmision: '2026-12-09', documento: 'N-2' });

    await expect(aplicar(activoId, [reciente, vieja])).rejects.toMatchObject({
      message: expect.stringContaining('La nota de crédito N-2 cuenta desde el 09/12/2026'),
    });
  });

  it('no alcanza a la nota con marca ni a la que va a un bien de control', async () => {
    const control = await activoExistente('bien_de_control');
    empiezaEl('2026-12-01');

    await expect(aplicar(activoId, [nota({ esActivoFijo: true })])).resolves.toBeDefined();
    await expect(aplicar(control, [nota()])).resolves.toBeDefined();
  });
});
