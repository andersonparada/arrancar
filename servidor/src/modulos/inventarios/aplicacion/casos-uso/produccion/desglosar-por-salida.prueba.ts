import { beforeEach, describe, expect, it } from 'vitest';
import { EntradasDeOrigenInvalidas } from '../../../dominio/errores-de-venta.js';
import { dependenciasDeProduccionEnMemoria } from '../../../pruebas/dobles-de-produccion.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { AjustarCostoDeOrigen } from './ajustar-costo-de-origen.js';
import { DesglosarPorSalida } from './desglosar-por-salida.js';
import { RepartosDeDocumentos } from './repartos-de-documentos.js';
import { RegistrarEntradaDeProduccion } from './registrar-entrada-de-produccion.js';
import { RegistrarSalidaAProduccion } from './registrar-salida-a-produccion.js';

const ORIGEN = { modulo: 'cultivos', origenDeLasEntradas: ['cosecha-1'] };

let e: EscenarioDelKardex;
let desglose: DesglosarPorSalida;
let ajuste: AjustarCostoDeOrigen;
let entradaId: string;
let movimientoId: string;

beforeEach(async () => {
  e = new EscenarioDelKardex();
  const dependencias = dependenciasDeProduccionEnMemoria(e.dependencias, e.kardex);
  desglose = new DesglosarPorSalida(dependencias);
  ajuste = new AjustarCostoDeOrigen(dependencias);
  const entrada = await new RegistrarEntradaDeProduccion(dependencias).ejecutar(e.operador, {
    origen: { modulo: 'cultivos', documentoId: 'cosecha-1' },
    bodegaId: BODEGA,
    fecha: '2026-09-01',
    renglones: [{ articuloId: ARTICULO, cantidad: '100', costoCentavos: 20_000 }],
  });
  entradaId = entrada.documentoId;
  movimientoId = e.kardex.movimientos[0]!.id;
  await new RegistrarSalidaAProduccion(dependencias).ejecutar(e.operador, {
    origen: { modulo: 'cultivos', documentoId: 'aplicacion-1' },
    bodegaId: BODEGA,
    fecha: '2026-09-02',
    renglones: [{ articuloId: ARTICULO, cantidad: '40' }],
  });
});

const desglosar = (montoCentavos: number) =>
  desglose.ejecutar(e.operador, {
    ...ORIGEN,
    fecha: '2026-09-21',
    entradas: [entradaId],
    partes: [{ movimientoDeEntradaId: movimientoId, montoCentavos }],
  });

describe('inventarios.desglosar_por_salida', () => {
  it('dice lo que sigue en bodega y lo de cada salida sin registrar ni publicar nada', async () => {
    const movimientos = e.kardex.movimientos.length;
    const eventos = e.publicador.publicados.length;

    const { repartos } = await desglosar(3_000);

    expect(repartos).toMatchObject([{ absorbidoCentavos: 1_800, aResultadosCentavos: 1_200, sinSalidaCentavos: 0 }]);
    expect(repartos[0]!.porSalida).toMatchObject([{ montoCentavos: 1_200 }]);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
    expect(e.publicador.publicados).toHaveLength(eventos);
  });

  it('da el mismo reparto que el ajuste, también en negativo', async () => {
    const previsto = await desglosar(-3_000);

    const hecho = await ajuste.ejecutar(e.operador, {
      ...ORIGEN,
      documentoDeOrigenId: 'cierre-1',
      fecha: '2026-09-21',
      entradas: [entradaId],
      montoCentavos: -3_000,
      base: 'valor',
    });

    expect(previsto.repartos).toEqual(hecho.repartos);
  });

  it('falla cerrada con una entrada que no es de ese origen', async () => {
    const ajena = desglose.ejecutar(e.operador, {
      modulo: 'cultivos',
      origenDeLasEntradas: ['otra'],
      fecha: '2026-09-21',
      entradas: [entradaId],
      partes: [{ movimientoDeEntradaId: movimientoId, montoCentavos: 1 }],
    });

    await expect(ajena).rejects.toThrow(EntradasDeOrigenInvalidas);
  });
});

describe('inventarios.repartos_de_documentos', () => {
  it('lee después lo mismo que respondió el ajuste, con su documento', async () => {
    const dependencias = dependenciasDeProduccionEnMemoria(e.dependencias, e.kardex);
    const hecho = await ajuste.ejecutar(e.operador, {
      ...ORIGEN,
      documentoDeOrigenId: 'cierre-1',
      fecha: '2026-09-21',
      entradas: [entradaId],
      montoCentavos: 3_000,
      base: 'valor',
    });

    const leido = await new RepartosDeDocumentos(dependencias).ejecutar(e.operador, {
      documentoIds: [hecho.documentoId],
    });

    expect(leido.repartos).toEqual(hecho.repartos.map((r) => ({ ...r, documentoId: hecho.documentoId })));
  });
});
