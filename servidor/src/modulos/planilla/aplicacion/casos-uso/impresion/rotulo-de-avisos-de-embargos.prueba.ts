/** El rótulo de los avisos del recibo (PL-8f, décima revisión): sin `planilla.embargos.ver` no se sabe la clase del embargo. */
import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS } from '../../../dominio/calculo/avisos-de-descuentos-por-rotulo.js';
import { reciboDePrueba } from '../../../pruebas/dobles-de-impresion.js';
import { proyectarMontosDeRecibo } from '../../dto/recibo.dto.js';
import { notaDelAvisoV2 } from '../../impresion/texto-v2-de-la-constancia.js';

const POR_REVISAR = ['indemnizacion_no_embargable', 'embargo_sin_minimo_conocido', 'jornada_supuesta_en_el_piso'];
const NEUTRO = { codigo: 'embargo_por_revisar', detalle: null };

const reciboCon = (...codigos: string[]) =>
  reciboDePrueba({
    avisos: codigos.map((codigo) => ({
      codigo,
      detalle: 'descuento-1',
      clase: 'embargo_comun',
      causa: 'limite_legal',
    })),
  });

const sinPermiso = (...codigos: string[]) => proyectarMontosDeRecibo(reciboCon(...codigos), { verMontos: true }).avisos;

describe('sin planilla.embargos.ver', () => {
  it.each(POR_REVISAR)('cambia %s por el aviso neutro, sin su código, su detalle, su clase ni su causa', (codigo) => {
    const avisos = sinPermiso(codigo);

    expect(avisos).toEqual([NEUTRO]);
    expect(JSON.stringify(avisos)).not.toMatch(/alimentos|común|comun|descuento-1/);
  });

  it('el neutro sale una sola vez', () => {
    expect(sinPermiso(...POR_REVISAR)).toEqual([NEUTRO]);
  });

  it('el resto de los de embargo conserva el código, sin datos', () => {
    expect(sinPermiso('embargo_sin_margen')).toEqual([{ codigo: 'embargo_sin_margen', detalle: null }]);
    expect(sinPermiso('neto_bajo_minimo_por_embargo')).toEqual([
      { codigo: 'neto_bajo_minimo_por_embargo', detalle: null },
    ]);
  });

  it('los de la cuota del mes salen sin cifra, clase ni causa; y sin montos, sin la cifra', () => {
    const faltante = { codigo: 'cuota_del_mes_con_faltante', detalle: 'descuento-1', monto: '400.00' };
    const recibo = reciboDePrueba({ avisos: [faltante] });

    expect(proyectarMontosDeRecibo(recibo, { verMontos: true }).avisos).toEqual([
      { codigo: 'cuota_del_mes_con_faltante', detalle: null },
    ]);
    expect(sinPermiso('cuota_del_mes_ya_cubierta')).toEqual([{ codigo: 'cuota_del_mes_ya_cubierta', detalle: null }]);
    expect(proyectarMontosDeRecibo(recibo, { verMontos: false, verEmbargos: true }).avisos).toEqual([
      { codigo: 'cuota_del_mes_con_faltante', detalle: 'descuento-1' },
    ]);
  });

  it('lo que no es de embargos sale igual', () => {
    for (const codigo of ['saldo_de_deuda_sin_cubrir', 'ajuste_reducido_al_limite_legal', 'salario_bajo_el_minimo']) {
      expect(sinPermiso(codigo)).toEqual(reciboCon(codigo).avisos);
    }
  });

  it('el neutro no se imprime en la constancia', () => {
    expect(notaDelAvisoV2(NEUTRO, reciboCon() as never)).toBeNull();
  });
});

describe('con planilla.embargos.ver', () => {
  it('sale el aviso completo', () => {
    const recibo = reciboCon(...POR_REVISAR);

    const { avisos } = proyectarMontosDeRecibo(recibo, { verMontos: true, verEmbargos: true });

    expect(avisos).toEqual(recibo.avisos.map((aviso) => expect.objectContaining(aviso)));
  });
});

describe('la clasificación de los códigos', () => {
  const EMISORES = [
    'avisos-de-embargos.ts',
    'avisos-de-lo-fijado.ts',
    'finiquito/avisos-de-descuentos.ts',
    'finiquito/avisos-de-la-cuota-del-mes.ts',
  ];

  it.each(EMISORES)('todo código que emite %s está clasificado', (archivo) => {
    const fuente = readFileSync(new URL(`../../../dominio/calculo/${archivo}`, import.meta.url), 'utf8');
    const emitidos = [...fuente.matchAll(/avisoDeDescuentos\([^;]*?'([a-z_0-9]+)'/g)].map(([, codigo]) => codigo!);

    expect(emitidos.length).toBeGreaterThan(0);
    for (const codigo of emitidos) expect(Object.keys(TRATAMIENTO_DE_AVISOS_DE_DESCUENTOS)).toContain(codigo);
  });
});
