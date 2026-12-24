/** CT-ORI-m: lo que quita algo recogido usa la cuenta que usó la apertura, aunque el enlace haya cambiado. */
import { describe, expect, it } from 'vitest';
import type { RolDeCuenta } from '../../../../core/contratos/contabilidad.contratos.js';
import { partidaDeApertura } from '../../../dominio/partida-de-apertura.js';
import {
  armarEscenarioDeInventarios,
  compra,
  COMPRA,
} from '../../../pruebas/escenario-de-hechos-de-inventarios.soporte.js';
import { eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';
import { saldoDe } from '../../../pruebas/saldos-de-partidas.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeInventarios>>;

const linea = (rol: RolDeCuenta, cuentaId: string, montos: { debe?: number; haber?: number; terceroId?: string }) => ({
  ...{ rol, llave: null, cuentaId, debe: 0, haber: 0, terceroId: null, descripcion: null },
  ...{ localidadId: null, departamentoId: null, cuentaBancariaId: null, activoId: null, documentoId: null },
  ...{ permisoDeLectura: null, referenciaReservada: null },
  ...montos,
});

/** Lo que la apertura trajo de la compra: la mercadería en la puente y la deuda con el proveedor. */
async function abrir(e: Escenario, { puente, proveedores }: { puente: string; proveedores: string }) {
  const apertura = (modulo: string, lineas: ReturnType<typeof linea>[]) =>
    partidaDeApertura({ empresaId: operador.empresaId, fecha: '2026-01-01', modulo, glosa: 'Apertura', lineas });
  const contraPuenteDeApertura = e.cuentasDeHechos.rectificar.id;
  for (const partida of [
    apertura('inventarios', [
      linea('puente_compras_de_inventario', puente, { debe: 100_000 }),
      linea('puente_de_apertura', contraPuenteDeApertura, { haber: 100_000 }),
    ]),
    apertura('cuentas-por-pagar', [
      linea('proveedores', proveedores, { haber: 112_000, terceroId: 'tercero-1' }),
      linea('puente_de_apertura', contraPuenteDeApertura, { debe: 112_000 }),
    ]),
  ]) {
    partida.contabilizar({ numero: 900, anio: 2026 });
    await e.partidas.agregar(partida);
  }
}

describe('anular una compra recogida con los enlaces cambiados después de armar', () => {
  it('quita la deuda y la mercadería de las cuentas que usó la apertura', async () => {
    const e = await armarEscenarioDeInventarios();
    const puente = (await e.enlaces.cuentaDe('puente_compras_de_inventario', null))!;
    const proveedores = e.cuentasDeHechos.proveedores.id;
    await e.avisar(compra([{ enPuente: true }], { fechaEmision: '2025-12-01', fechaDeEfecto: '2025-12-01' }));
    await abrir(e, { puente, proveedores });
    (await e.inicios.obtener())!.marcarIniciada({
      ...{ en: new Date('2026-01-20'), por: 'u' },
      modulos: ['inventarios', 'cuentas-por-pagar'],
    });
    const nueva = async (codigo: string) => (await e.crearDetalle({ codigo, nombre: `Otra ${codigo}` })).id;
    const [otraPuente, otrosProveedores] = [await nueva('1.8'), await nueva('1.9')];
    e.enlaces.enlazar('puente_compras_de_inventario', otraPuente);
    e.enlaces.enlazar('proveedores', otrosProveedores);

    await e.avisar(
      eventoRegistrado(
        'libro-de-compras.documento_anulado',
        { documentoId: COMPRA, fecha: '2026-04-05', causa: 'error_de_captura', periodoDeclarado: false },
        2,
      ),
    );

    // Solo las automáticas: lo contrario de lo que trajo la apertura, en sus mismas cuentas.
    expect([saldoDe(e, puente), saldoDe(e, proveedores)]).toEqual([-100_000, 112_000]);
    expect([saldoDe(e, otraPuente), saldoDe(e, otrosProveedores)]).toEqual([0, 0]);
  });
});
