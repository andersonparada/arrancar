import { beforeEach, describe, expect, it } from 'vitest';
import { InicioInvalido } from '../../../dominio/errores.js';
import {
  armarEscenarioDeHechos,
  datosDeFactura,
  eventoRegistrado,
} from '../../../pruebas/escenario-de-hechos.soporte.js';

type Escenario = Awaited<ReturnType<typeof armarEscenarioDeHechos>>;
let e: Escenario;

const factura = () => eventoRegistrado('libro-de-compras.documento_registrado', datosDeFactura(), 2);

beforeEach(async () => {
  e = await armarEscenarioDeHechos();
});

describe('mientras la fecha de la empresa y la contable no concuerden (CT-FI-a)', () => {
  beforeEach(() => {
    e.carga.estado = { fechaDeInicio: '2026-02-01', cerrada: true };
  });

  it('el aviso no anota ningún hecho ni hace partida', async () => {
    const evento = factura();

    await e.avisar(evento);

    expect(e.hechos.de(evento.id)).toBeUndefined();
    expect(e.partidasAutomaticas()).toHaveLength(0);
  });

  it('el reproceso lo rechaza y dice qué corregir', async () => {
    e.pendientesDelRegistro(factura());

    await expect(e.reprocesar()).rejects.toThrow(InicioInvalido);
  });
});

describe('con las dos fechas en orden', () => {
  it('sin fecha de inicio en la empresa también contabiliza', async () => {
    e.carga.estado = { fechaDeInicio: null, cerrada: false };

    await e.avisar(factura());

    expect(e.partidasAutomaticas()).toHaveLength(1);
  });

  it('la carga inicial se pide antes que el candado de contabilizar', async () => {
    const orden: string[] = [];
    const { dependencias, hechos } = e;
    const obtener = dependencias.cargaInicial.obtener.bind(dependencias.cargaInicial);
    dependencias.cargaInicial = { obtener: (op) => (orden.push('carga'), obtener(op)) };
    hechos.bloquearContabilizacion = async () => void orden.push('candado');

    await e.avisar(factura());
    await e.reprocesar();

    expect(orden.filter((paso, i) => paso !== orden[i - 1]).slice(0, 4)).toEqual([
      'carga',
      'candado',
      'carga',
      'candado',
    ]);
  });
});

describe('reabrir lo que quedó sin partida (CT-FI-a)', () => {
  it('deja en paz lo resuelto a mano y lo contabilizado', async () => {
    const [manual, fuera] = [factura(), factura()];
    const base = { nombre: manual.nombre, fechaDelHecho: '2026-01-01' };
    await e.hechos.anotar({ ...base, eventoId: manual.id, estado: 'sin_partida', errorDetalle: 'Resuelto a mano: ya' });
    await e.hechos.anotar({ ...base, eventoId: fuera.id, estado: 'anterior_al_inicio' });

    await e.hechos.reabrirLosSinPartida();

    expect(e.hechos.de(manual.id)?.estado).toBe('sin_partida');
    expect(e.hechos.de(fuera.id)?.estado).toBe('pendiente');
  });
});
