import { beforeEach, describe, expect, it } from 'vitest';
import type { EventoRegistrado } from '../../../../core/contratos/core.contratos.js';
import {
  armarEscenarioDeCostoAsignado,
  asignado,
  delMovimiento,
  factura,
  movimiento,
} from '../../../pruebas/escenario-de-costo-asignado.soporte.js';
import { eventoRegistrado, operador } from '../../../pruebas/escenario-de-hechos.soporte.js';

/** CT-ORI, segunda defensa: la cancelación de un origen con un costo vigente no se deshace a medias. */
type Escenario = Awaited<ReturnType<typeof armarEscenarioDeCostoAsignado>>['e'];
let e: Escenario;

beforeEach(async () => {
  ({ e } = await armarEscenarioDeCostoAsignado());
  e.enlaces.enlazar('gasto_de_depreciacion', e.cuentasDeHechos.gasto.id, 'clase-1');
  const acumulada = await e.crearDetalle({ codigo: '1.2', nombre: 'Depreciación acumulada' });
  e.enlaces.enlazar('depreciacion_acumulada', acumulada.id, 'clase-1');
  (await e.inicios.obtener())!.marcarIniciada({ en: new Date('2000-01-01'), por: 'u', modulos: [] });
});

/** Deja los eventos en el registro, numerados en su orden de llegada, y los reprocesa. */
let numero = 0;
const reprocesar = async (...eventos: EventoRegistrado[]) => {
  e.pendientesDelRegistro(...eventos.map((evento) => Object.assign(evento, { numero: ++numero })));
  await e.reprocesar();
};

const vigentesDe = (modulo: string) =>
  e.partidasAutomaticas().filter((p) => {
    const datos = p.instantanea();
    const reversada = e.partidasAutomaticas().some((q) => q.instantanea().reversaDeId?.valor === datos.id.valor);
    return datos.origenModulo === modulo && datos.estado === 'contabilizada' && !datos.reversaDeId && !reversada;
  });

const documentoAnulado = () =>
  eventoRegistrado(
    'libro-de-compras.documento_anulado',
    { documentoId: 'doc-1', causa: 'error_de_captura', fecha: '2026-05-20', periodoDeclarado: false },
    2,
  );
const documentoEliminado = () =>
  eventoRegistrado('libro-de-compras.documento_eliminado', { documentoId: 'doc-1', fecha: '2026-03-10' }, 2);
const movimientoAnulado = () =>
  eventoRegistrado('bancos.movimiento_anulado', { movimientoId: 'mov-1', forma: 'sin_inverso', fecha: '2026-05-20' });
const movimientoEliminado = () =>
  eventoRegistrado('bancos.movimiento_eliminado', {
    ...{ movimientoId: 'mov-1', causa: 'eliminado', transferenciaId: null, fechaOriginal: '2026-03-10' },
  });

const CASOS = [
  ['documento anulado', factura, asignado, documentoAnulado, 'libro-de-compras.documentos'],
  ['documento eliminado', factura, asignado, documentoEliminado, 'libro-de-compras.documentos'],
  ['movimiento anulado', movimiento, delMovimiento, movimientoAnulado, 'bancos.movimientos'],
  ['movimiento eliminado', movimiento, delMovimiento, movimientoEliminado, 'bancos.movimientos'],
] as const;

describe('la cancelación de un origen con costo asignado', () => {
  it.each(CASOS)('%s: queda con error y su partida sigue; anulada la asignación, se contabiliza', async (...caso) => {
    const [, alta, asignacion, cancelacion, modulo] = caso;
    const costo = asignacion();
    await e.avisar(alta(), costo);
    const baja = cancelacion();

    await reprocesar(baja);

    expect(e.hechos.de(baja.id)).toMatchObject({ estado: 'con_error', errorCodigo: 'origen_con_costo_asignado' });
    expect(vigentesDe(modulo)).toHaveLength(1);

    await e.avisar(eventoRegistrado('cultivos.asignacion_anulada', { ...costo.datos, fecha: '2026-05-21' }));
    await e.reprocesar();

    expect(e.hechos.de(baja.id)!.estado).toBe('contabilizado');
    expect(vigentesDe(modulo)).toHaveLength(0);
  });
});

const cuota = { activoId: 'activo-1', claseId: 'clase-1', libro: 'contable', montoCentavos: 50_000, ocioso: false };
const cierre = () =>
  eventoRegistrado('activos-fijos.depreciacion_cerrada', {
    empresaId: operador.empresaId,
    periodo: '2026-03-01',
    cuotas: [{ ...cuota, incisoFiscal: 'a', localidadId: 'loc-1', departamentoId: null }],
  });
const reapertura = () =>
  eventoRegistrado('activos-fijos.depreciacion_reabierta', { empresaId: operador.empresaId, periodo: '2026-03-01' });
const datosDeCargo = (cargoId: string) => ({
  ...{ empresaId: operador.empresaId, localidadId: 'loc-1', cicloId: 'ciclo-1', cultivoId: 'maiz' },
  ...{ claseDeCiclo: 'anual', fecha: '2026-03-31', mes: '2026-03-01', cargoId, activoFijoId: 'activo-1' },
  ...{ claseDeActivoId: 'clase-1', aBolsa: false, montoCentavos: 30_000 },
});
const cargado = (cargoId: string) => eventoRegistrado('cultivos.depreciacion_cargada', datosDeCargo(cargoId));
const cargoAnulado = (cargoId: string) =>
  eventoRegistrado('cultivos.cargo_de_depreciacion_anulado', datosDeCargo(cargoId));

describe('la reapertura de un mes de depreciación con cargos', () => {
  it('por reproceso, con el cargo vigente, queda con error y la partida del cierre sigue', async () => {
    await e.avisar(cierre(), cargado('cargo-1'));
    const reabierta = reapertura();

    await reprocesar(reabierta);

    expect(e.hechos.de(reabierta.id)!.errorCodigo).toBe('origen_con_costo_asignado');
    expect(vigentesDe('activos-fijos.cierres')).toHaveLength(1);
  });

  it('todo registrado sin contabilidad y reprocesado después: un cierre y un cargo vigentes, sin error', async () => {
    const eventos = [cierre(), cargado('cargo-1'), reapertura(), cargoAnulado('cargo-1'), cierre(), cargado('cargo-2')];

    await reprocesar(...eventos);

    expect(eventos.map(({ id }) => e.hechos.de(id)!.errorCodigo).filter(Boolean)).toEqual([]);
    expect(vigentesDe('activos-fijos.cierres')).toHaveLength(1);
    expect(vigentesDe('cultivos.cargos-por-depreciacion')).toHaveLength(1);
  });

  it('en línea no hay error: Cultivos anula los cargos después de la reapertura', async () => {
    await e.avisar(cierre(), cargado('cargo-1'));
    const reabierta = reapertura();

    await e.avisar(reabierta, cargoAnulado('cargo-1'));

    expect(e.hechos.de(reabierta.id)!.estado).toBe('contabilizado');
    expect(vigentesDe('activos-fijos.cierres')).toHaveLength(0);
  });
});
