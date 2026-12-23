import { beforeEach, describe, expect, it } from 'vitest';
import { DocumentoInvalido } from '../../../dominio/errores-de-kardex.js';
import { DocumentoDeOtroModulo, EntradasDeOrigenInvalidas } from '../../../dominio/errores-de-venta.js';
import {
  dependenciasDeProduccionEnMemoria,
  type ConsultasDeProduccionEnMemoria,
} from '../../../pruebas/dobles-de-produccion.js';
import { dependenciasDeVentasEnMemoria } from '../../../pruebas/dobles-de-ventas.js';
import { ARTICULO, BODEGA, EscenarioDelKardex } from '../../../pruebas/escenario-del-kardex.js';
import { AnularDocumento } from '../movimientos/anular-documento.js';
import { AnularDocumentoDeOrigen } from '../ventas/anular-documento-de-origen.js';
import { AjustarCostoDeOrigen } from './ajustar-costo-de-origen.js';
import { RegistrarEntradaDeProduccion } from './registrar-entrada-de-produccion.js';
import { RegistrarSalidaAProduccion } from './registrar-salida-a-produccion.js';

const MODULO = 'cultivos';

let e: EscenarioDelKardex;
let consultas: ConsultasDeProduccionEnMemoria;
let entrada: RegistrarEntradaDeProduccion;
let salida: RegistrarSalidaAProduccion;
let ajuste: AjustarCostoDeOrigen;
let anularDeOrigen: AnularDocumentoDeOrigen;

beforeEach(() => {
  moduloDeLaCosecha = MODULO;
  e = new EscenarioDelKardex();
  const dependencias = dependenciasDeProduccionEnMemoria(e.dependencias, e.kardex);
  consultas = dependencias.produccion;
  entrada = new RegistrarEntradaDeProduccion(dependencias);
  salida = new RegistrarSalidaAProduccion(dependencias);
  ajuste = new AjustarCostoDeOrigen(dependencias);
  anularDeOrigen = new AnularDocumentoDeOrigen(dependenciasDeVentasEnMemoria(e.dependencias, e.kardex));
});

/** Una cosecha: entra `libras` al costo fijo dado; devuelve el id de su documento. */
async function cosechar(origenId: string, libras: string, costoCentavos: number) {
  const respuesta = await entrada.ejecutar(e.operador, {
    origen: { modulo: moduloDeLaCosecha, documentoId: origenId },
    bodegaId: BODEGA,
    fecha: '2026-09-01',
    renglones: [{ articuloId: ARTICULO, cantidad: libras, costoCentavos }],
  });
  return respuesta.documentoId;
}

let moduloDeLaCosecha = MODULO;

/** Una cosecha que ordenó otro módulo (Producción), para probar que no se mezcla con las de Cultivos. */
async function cosecharDeOtroModulo() {
  moduloDeLaCosecha = 'produccion';
  const id = await cosechar('cosecha-2', '100', 10_000);
  moduloDeLaCosecha = MODULO;
  return id;
}

const consumir = (libras: string) =>
  salida.ejecutar(e.operador, {
    origen: { modulo: MODULO, documentoId: 'aplicacion-1' },
    bodegaId: BODEGA,
    fecha: '2026-09-02',
    renglones: [{ articuloId: ARTICULO, cantidad: libras }],
  });

const cerrar = (
  entradas: string[],
  montoCentavos: number,
  cambios: Partial<Parameters<typeof ajuste.ejecutar>[1]> = {},
) =>
  ajuste.ejecutar(e.operador, {
    modulo: MODULO,
    documentoDeOrigenId: 'cierre-1',
    origenDeLasEntradas: ['cosecha-1', 'cosecha-2'],
    fecha: '2026-09-21',
    entradas,
    montoCentavos,
    base: 'valor',
    ...cambios,
  });

const documentoDe = (id: string) => e.kardex.documentosGuardados.get(id)!;

describe('inventarios.ajustar_costo_de_origen', () => {
  it('un monto positivo crea un costo adicional con origen: lo que queda en bodega se absorbe y lo consumido va a resultados', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    await consumir('40');

    const respuesta = await cerrar([c1], 3_000);

    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'costo_adicional',
      bodegaId: null,
      moduloDeOrigen: MODULO,
      documentoDeOrigenId: 'cierre-1',
    });
    expect(respuesta.repartos).toMatchObject([{ absorbidoCentavos: 1_800, aResultadosCentavos: 1_200 }]);
    expect(respuesta.repartos[0]!.porSalida).toMatchObject([{ montoCentavos: 1_200 }]);
    expect(respuesta.repartos[0]!.sinSalidaCentavos).toBe(0);
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ cantidad: 60_0000n, valor: 13_800n });
  });

  it('un monto negativo crea una rebaja de costo con origen, con los repartos en negativo', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    await consumir('40');

    const respuesta = await cerrar([c1], -3_000);

    expect(documentoDe(respuesta.documentoId)).toMatchObject({
      clase: 'rebaja_de_costo',
      documentoDeCompraId: null,
      moduloDeOrigen: MODULO,
    });
    expect(respuesta.repartos[0]).toMatchObject({ absorbidoCentavos: -1_800, aResultadosCentavos: -1_200 });
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ valor: 10_200n });
  });

  it('reparte por el valor entre varias entradas y la suma de los repartos es exacta', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const c2 = await cosechar('cosecha-2', '100', 10_000);

    const respuesta = await cerrar([c1, c2], 3_001);

    const partes = respuesta.repartos.map((r) => r.absorbidoCentavos + r.aResultadosCentavos);
    expect(partes).toEqual([2_001, 1_000]);
    expect(partes.reduce((a, b) => a + b, 0)).toBe(3_001);
  });

  it('es idempotente por origen: repetir la orden no mueve el kardex ni publica de nuevo', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const primera = await cerrar([c1], 3_000);
    const movimientos = e.kardex.movimientos.length;
    const eventos = e.publicador.publicados.length;

    expect(await cerrar([c1], 3_000)).toEqual(primera);
    expect(e.kardex.movimientos).toHaveLength(movimientos);
    expect(e.publicador.publicados).toHaveLength(eventos);
  });

  it('publica costo_ajustado con el módulo de origen para que lo contabilice el origen', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);

    await cerrar([c1], 3_000);

    expect(e.publicador.publicados.at(-1)).toMatchObject({
      nombre: 'inventarios.costo_ajustado',
      datos: { moduloDeOrigen: MODULO, documentoDeCompraId: null, soporte: null },
    });
  });

  it('rechaza un monto cero, no entero o una base distinta del valor', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);

    await expect(cerrar([c1], 0)).rejects.toThrow(DocumentoInvalido);
    await expect(cerrar([c1], 10.5)).rejects.toThrow(DocumentoInvalido);
    await expect(cerrar([c1], 100, { base: 'cantidad' as 'valor' })).rejects.toThrow(DocumentoInvalido);
    expect(e.kardex.movimientos).toHaveLength(1);
  });
});

describe('inventarios.ajustar_costo_de_origen falla cerrada (S-7)', () => {
  const sinAjuste = () => expect(e.kardex.movimientos.filter((m) => m.tipo === 'valor')).toHaveLength(0);

  it('una entrada de otro módulo anula todo el ajuste', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const ajena = await cosecharDeOtroModulo();

    await expect(cerrar([c1, ajena], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    sinAjuste();
  });

  it('una entrada de otro ciclo (su cosecha no está en origenDeLasEntradas) anula todo el ajuste', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const deOtroCiclo = await cosechar('cosecha-9', '100', 10_000);

    await expect(cerrar([c1, deOtroCiclo], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    sinAjuste();
  });

  it('una entrada que el operador no ve (bodega fuera de su alcance) anula todo el ajuste', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const oculta = await cosechar('cosecha-2', '100', 10_000);
    consultas.ocultos.add(oculta);

    await expect(cerrar([c1, oculta], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    sinAjuste();
  });

  it('un documento que no existe, que no es una entrada de producción o que está anulado no sirve', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const manual = (await e.registrarEntrada()).id;
    await cosechar('cosecha-2', '100', 10_000);
    await anularDeOrigen.ejecutar(e.operador, {
      origen: { modulo: MODULO, documentoId: 'cosecha-2' },
      clase: 'entrada_de_produccion',
      motivo: 'Error',
    });
    const anulada = [...e.kardex.documentosGuardados.values()].find((d) => d.documentoDeOrigenId === 'cosecha-2')!.id;

    await expect(cerrar([c1, 'no-existe'], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    await expect(cerrar([c1, manual], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    await expect(cerrar([c1, anulada], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    await expect(cerrar([], 3_000)).rejects.toThrow(EntradasDeOrigenInvalidas);
    sinAjuste();
  });
});

describe('anular el ajuste desde el origen', () => {
  const anular = (clase: 'costo_adicional' | 'rebaja_de_costo') =>
    anularDeOrigen.ejecutar(e.operador, {
      origen: { modulo: MODULO, documentoId: 'cierre-1' },
      clase,
      motivo: 'Cierre reabierto',
    });

  it('anula el costo adicional y la existencia vuelve a su valor, con rastro en la auditoría', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const { documentoId } = await cerrar([c1], 3_000);

    await anular('costo_adicional');

    expect(documentoDe(documentoId).estado).toBe('anulado');
    expect(e.kardex.saldos.get(ARTICULO)).toMatchObject({ valor: 20_000n });
    expect(e.auditoria.acciones()).toContain('inventarios.costos-adicionales:anular');
  });

  it('anula la rebaja y deja volver a ajustar con el mismo origen', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const primera = await cerrar([c1], -3_000);

    await anular('rebaja_de_costo');

    expect(e.auditoria.acciones()).toContain('inventarios.rebajas-de-costo:anular');
    expect((await cerrar([c1], -3_000)).documentoId).not.toBe(primera.documentoId);
  });

  it('desde Inventarios no se anula: lo dice el módulo de origen', async () => {
    const c1 = await cosechar('cosecha-1', '100', 20_000);
    const { documentoId } = await cerrar([c1], 3_000);

    await expect(
      new AnularDocumento(e.dependencias, 'costo_adicional').ejecutar(
        e.operador,
        { documentoId, motivo: 'Error' },
        e.vista,
      ),
    ).rejects.toThrow(DocumentoDeOtroModulo);
    expect(documentoDe(documentoId).estado).toBe('vigente');
  });

  describe('con las partes que manda el origen', () => {
    const movimientosDe = (documentoId: string) =>
      e.kardex.movimientos.filter((m) => m.documentoId === documentoId).map((m) => m.id);

    it('reparte como el origen manda y no por el costo con que entró cada entrada', async () => {
      const c1 = await cosechar('cosecha-1', '100', 20_000);
      const c2 = await cosechar('cosecha-2', '100', 10_000);
      const [m1] = movimientosDe(c1);
      const [m2] = movimientosDe(c2);

      const respuesta = await cerrar([c1, c2], 3_000, {
        partes: [
          { movimientoDeEntradaId: m1!, montoCentavos: 500 },
          { movimientoDeEntradaId: m2!, montoCentavos: 2_500 },
        ],
      });

      const montos = respuesta.repartos.map((r) => r.absorbidoCentavos + r.aResultadosCentavos);
      expect(montos).toEqual([500, 2_500]);
    });

    it('rechaza partes que no suman el monto o que no son de las entradas', async () => {
      const c1 = await cosechar('cosecha-1', '100', 20_000);
      const [m1] = movimientosDe(c1);

      await expect(
        cerrar([c1], 3_000, { partes: [{ movimientoDeEntradaId: m1!, montoCentavos: 2_000 }] }),
      ).rejects.toThrow(DocumentoInvalido);
      await expect(
        cerrar([c1], 3_000, { partes: [{ movimientoDeEntradaId: 'otro', montoCentavos: 3_000 }] }),
      ).rejects.toThrow(DocumentoInvalido);
      await expect(
        cerrar([c1], 3_000, { partes: [{ movimientoDeEntradaId: m1!, montoCentavos: -3_000 }] }),
      ).rejects.toThrow(DocumentoInvalido);
    });
  });
});
