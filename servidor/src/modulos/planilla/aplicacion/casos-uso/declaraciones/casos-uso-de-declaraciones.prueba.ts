import { describe, expect, it } from 'vitest';
import { PrepararDeclaracion } from './preparar-declaracion.js';
import { MarcarPresentada } from './marcar-presentada.js';
import { PagarDeclaracion } from './pagar-declaracion.js';
import { AnularDeclaracion } from './anular-declaracion.js';
import { ConsultarAvisosDeDeclaraciones } from './consultas-de-declaraciones.js';
import { ConsultarIsrDelMes } from './consultas-de-isr.js';
import { PagarIsrRetenido } from './isr-retenido.js';
import type { DeclaracionDto } from '../../dto/declaracion.dto.js';
import { entornoDeDeclaraciones, operador, vista, type OpcionesDelEntorno } from './dobles-de-declaraciones.soporte.js';

const MES = '2026-03-01';
/** Los casos de uso revisan permisos y datos antes de abrir la transacción: sus errores salen al llamarlos. */
const rechazo = async (llamada: () => Promise<unknown>) => llamada();
const cuenta = { cuentaBancariaId: 'cuenta-1' };

async function preparada(opciones: OpcionesDelEntorno = {}) {
  const entorno = entornoDeDeclaraciones(opciones);
  const ficha = (await new PrepararDeclaracion(entorno.dependencias).ejecutar(operador, {
    mes: MES,
    vista,
  })) as DeclaracionDto;
  return { ...entorno, ficha };
}

async function presentada(opciones: OpcionesDelEntorno = {}) {
  const hecho = await preparada(opciones);
  const ficha = await new MarcarPresentada(hecho.dependencias).ejecutar(operador, {
    declaracionId: hecho.ficha.id,
    solicitud: { numeroDePlanillaIgss: 'PL-0326', totalDeLaBoleta: '1400.00' },
    vista,
  });
  return { ...hecho, ficha };
}

describe('preparar la declaración', () => {
  it('suma lo de las planillas aprobadas, calcula el total y deja rastro', async () => {
    const { ficha, anotaciones } = await preparada();

    expect(ficha).toMatchObject({ mes: MES, estado: 'preparada', trabajadores: 2, base: '8000.00', total: '1400.00' });
    expect(ficha).toMatchObject({ laboral: '386.40', patronal: '853.60', irtra: '80.00', intecap: '80.00', altas: 1 });
    expect(anotaciones.auditoria).toEqual([
      expect.objectContaining({ accion: 'crear', recurso: 'planilla.declaraciones' }),
    ]);
  });

  it('no prepara el mismo mes dos veces, un mes futuro ni un mes sin recibos', async () => {
    const { dependencias } = await preparada();
    const preparar = new PrepararDeclaracion(dependencias);
    await expect(preparar.ejecutar(operador, { mes: MES, vista })).rejects.toMatchObject({
      codigo: 'declaracion_ya_existe',
    });
    await expect(preparar.ejecutar(operador, { mes: '2026-05-01', vista })).rejects.toMatchObject({
      codigo: 'mes_de_declaracion_futuro',
    });
    const vacio = entornoDeDeclaraciones({ resumen: { trabajadores: 0 } });
    await expect(
      new PrepararDeclaracion(vacio.dependencias).ejecutar(operador, { mes: MES, vista }),
    ).rejects.toMatchObject({
      codigo: 'declaracion_sin_recibos',
    });
  });

  it('exige ver montos', async () => {
    const { dependencias } = entornoDeDeclaraciones();
    await expect(
      rechazo(() =>
        new PrepararDeclaracion(dependencias).ejecutar(operador, { mes: MES, vista: { verMontos: false } }),
      ),
    ).rejects.toMatchObject({ codigo: 'montos_sin_permiso' });
  });
});

describe('presentar la declaración', () => {
  it('queda presentada con el número del IGSS y avisa de lo pendiente', async () => {
    const { ficha, anotaciones } = await presentada({ resumen: { afiliadosSinNumero: 1 } });

    expect(ficha).toMatchObject({ estado: 'presentada', numeroDePlanillaIgss: 'PL-0326' });
    expect(ficha.avisos).toEqual([{ codigo: 'afiliacion_sin_numero', detalle: '1' }]);
    expect(anotaciones.auditoria.map(({ accion }) => accion)).toEqual(['crear', 'autorizar']);
  });

  it('rechaza si las planillas del mes cambiaron desde que se preparó', async () => {
    const { dependencias, ficha, resumen } = await preparada();
    resumen.patronalCentavos += 100;

    await expect(
      new MarcarPresentada(dependencias).ejecutar(operador, {
        declaracionId: ficha.id,
        solicitud: { numeroDePlanillaIgss: 'PL-0326', totalDeLaBoleta: '1400.00' },
        vista,
      }),
    ).rejects.toMatchObject({ codigo: 'declaracion_desactualizada' });
  });

  it('no se presenta dos veces', async () => {
    const { dependencias, ficha } = await presentada();
    await expect(
      new MarcarPresentada(dependencias).ejecutar(operador, {
        declaracionId: ficha.id,
        solicitud: { numeroDePlanillaIgss: 'PL-0327', totalDeLaBoleta: '1400.00' },
        vista,
      }),
    ).rejects.toMatchObject({ codigo: 'declaracion_en_otro_estado' });
  });
});

describe('pagar y anular la declaración', () => {
  it('paga el total con una nota de Bancos con su concepto y publica el evento', async () => {
    const { dependencias, ficha, anotaciones } = await presentada();

    const pagada = await new PagarDeclaracion(dependencias).ejecutar(operador, {
      declaracionId: ficha.id,
      solicitud: cuenta,
      vista,
    });

    expect(pagada).toMatchObject({ estado: 'pagada', pagoMovimientoId: 'm1', total: '1400.00' });
    expect(anotaciones.bancos).toEqual(['nota:pago_de_cuotas_igss']);
    expect(anotaciones.eventos).toEqual(['planilla.declaracion_pagada']);
    expect(anotaciones.auditoria.at(-1)).toMatchObject({ accion: 'pagar' });
  });

  it('con recargos distintos de los presentados, dice lo que de verdad se pagó, también anulada', async () => {
    const { dependencias, ficha } = await presentada();

    const pagada = await new PagarDeclaracion(dependencias).ejecutar(operador, {
      declaracionId: ficha.id,
      solicitud: { ...cuenta, recargos: '80.00', motivoDeLosRecargos: 'Mora al pagar' },
      vista,
    });

    expect(pagada).toMatchObject({ recargosPagados: '80.00', totalPagado: '1480.00', redondeoAFavor: null });
  });

  it('no paga una declaración que solo está preparada, ni sin Bancos', async () => {
    const { dependencias, ficha } = await preparada();
    const pagar = new PagarDeclaracion(dependencias);
    await expect(pagar.ejecutar(operador, { declaracionId: ficha.id, solicitud: cuenta, vista })).rejects.toMatchObject(
      {
        codigo: 'declaracion_en_otro_estado',
      },
    );
    const sinBancos = entornoDeDeclaraciones({ bancosActivo: false });
    await expect(
      new PagarDeclaracion(sinBancos.dependencias).ejecutar(operador, {
        declaracionId: 'd1',
        solicitud: cuenta,
        vista,
      }),
    ).rejects.toMatchObject({ codigo: 'requiere_bancos' });
  });

  it('anular una pagada anula la nota en Bancos y publica la reversa; el mes queda libre', async () => {
    const { dependencias, ficha, anotaciones } = await presentada();
    await new PagarDeclaracion(dependencias).ejecutar(operador, { declaracionId: ficha.id, solicitud: cuenta, vista });

    const anulada = await new AnularDeclaracion(dependencias).ejecutar(operador, {
      declaracionId: ficha.id,
      solicitud: { motivo: 'Se pagó con otra cuenta' },
      vista,
    });

    expect(anulada).toMatchObject({ estado: 'anulada', altas: null, avisos: [] });
    expect(anotaciones.bancos).toEqual(['nota:pago_de_cuotas_igss', 'anular:m1']);
    expect(anotaciones.eventos).toEqual(['planilla.declaracion_pagada', 'planilla.pago_de_declaracion_anulado']);
    expect(await dependencias.declaraciones.delMes(MES)).toBeNull();
  });

  it('anular una preparada no toca Bancos y pide motivo', async () => {
    const { dependencias, ficha, anotaciones } = await preparada();
    const anular = new AnularDeclaracion(dependencias);
    await expect(
      rechazo(() => anular.ejecutar(operador, { declaracionId: ficha.id, solicitud: { motivo: ' ' }, vista })),
    ).rejects.toMatchObject({ codigo: 'motivo_de_pago_invalido' });

    await anular.ejecutar(operador, { declaracionId: ficha.id, solicitud: { motivo: 'Faltó una planilla' }, vista });

    expect(anotaciones.bancos).toEqual([]);
    expect(anotaciones.eventos).toEqual([]);
    expect(anotaciones.auditoria.at(-1)).toMatchObject({ accion: 'anular', motivo: 'Faltó una planilla' });
  });
});

describe('los avisos de lo pendiente', () => {
  const avisos = (opciones: OpcionesDelEntorno) =>
    new ConsultarAvisosDeDeclaraciones(entornoDeDeclaraciones(opciones).dependencias).ejecutar(operador);

  it('desde el día configurado avisa el IGSS y el ISR del mes anterior sin pagar', async () => {
    expect((await avisos({ hoy: '2026-04-20' })).map(({ codigo }) => codigo)).toEqual([
      'declaracion_igss_pendiente',
      'isr_retenido_pendiente',
    ]);
  });

  it('antes del día no avisa y sin retención ni trabajadores tampoco', async () => {
    expect(await avisos({ hoy: '2026-04-03' })).toEqual([]);
    expect(await avisos({ hoy: '2026-04-20', isrCentavos: 0, resumen: { trabajadores: 0 } })).toEqual([]);
  });
});

describe('el ISR retenido según el mes de retención de la empresa', () => {
  const delMes = (opciones: OpcionesDelEntorno) =>
    new ConsultarIsrDelMes(entornoDeDeclaraciones(opciones).dependencias).ejecutar(operador, { mes: MES, vista });

  it('cuenta por devengo o por pago, según la configuración', async () => {
    const montos = { isrCentavos: 40000, isrPorPagoCentavos: 25000 };

    expect((await delMes({ ...montos, mesDeRetencionDelIsr: 'devengo' })).retenido).toBe('400.00');
    expect((await delMes({ ...montos, mesDeRetencionDelIsr: 'pago' })).retenido).toBe('250.00');
  });

  it('del mes sin terminar avisa que todavía no se paga, solo si la empresa lo bloquea', async () => {
    const codigos = async (opciones: OpcionesDelEntorno) => (await delMes(opciones)).avisos.map((a) => a.codigo);
    const enCurso = { isrCentavos: 40000, hoy: '2026-03-26' };

    expect(await codigos(enCurso)).toContain('isr_mes_sin_terminar');
    expect(await codigos({ ...enCurso, hoy: '2026-04-01' })).not.toContain('isr_mes_sin_terminar');
  });

  it('paga el monto del criterio configurado', async () => {
    const { dependencias } = entornoDeDeclaraciones({
      isrCentavos: 40000,
      isrPorPagoCentavos: 25000,
      mesDeRetencionDelIsr: 'pago',
    });
    const pago = await new PagarIsrRetenido(dependencias).ejecutar(operador, {
      solicitud: { mes: MES, ...cuenta },
      vista,
    });

    expect(pago.monto).toBe('250.00');
  });
});

describe('el ISR pagado que cambió después', () => {
  it('avisa en el mes y en los avisos generales cuando lo retenido ya no es lo pagado', async () => {
    const opciones: OpcionesDelEntorno = { hoy: '2026-04-03' };
    const { dependencias } = entornoDeDeclaraciones(opciones);
    await new PagarIsrRetenido(dependencias).ejecutar(operador, { solicitud: { mes: MES, ...cuenta }, vista });
    const igual = await new ConsultarIsrDelMes(dependencias).ejecutar(operador, { mes: MES, vista });
    opciones.isrCentavos = 65000;
    const distinto = await new ConsultarIsrDelMes(dependencias).ejecutar(operador, { mes: MES, vista });
    const generales = await new ConsultarAvisosDeDeclaraciones(dependencias).ejecutar(operador);

    expect(igual.avisos).toEqual([]);
    expect(distinto.avisos).toEqual([{ codigo: 'isr_pagado_de_menos', detalle: MES }]);
    expect(generales.map(({ codigo }) => codigo)).toContain('isr_pagado_de_menos');
  });

  it('en un mes sin pago avisa antes de pagar que en otro se pagó de más', async () => {
    const opciones: OpcionesDelEntorno = { hoy: '2026-05-03' };
    const { dependencias } = entornoDeDeclaraciones(opciones);
    await new PagarIsrRetenido(dependencias).ejecutar(operador, { solicitud: { mes: MES, ...cuenta }, vista });
    const delMes = () => new ConsultarIsrDelMes(dependencias).ejecutar(operador, { mes: '2026-04-01', vista });
    const antes = await delMes();
    opciones.isrCentavos = 15000;
    const despues = await delMes();

    expect(antes.avisos).toEqual([]);
    expect(despues.avisos).toEqual([
      {
        codigo: 'isr_pagado_en_otro_mes',
        detalle:
          'Antes de pagar abril de 2026, hable con su contador: por marzo de 2026 se pagó de más y parte de este ' +
          'ISR puede ser el mismo. Hágalo antes de que venza el plazo.',
      },
    ]);
  });
});
