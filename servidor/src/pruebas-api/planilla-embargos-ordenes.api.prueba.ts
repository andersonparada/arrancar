/**
 * PL-EMB-1, paso 2 (§43.4 y §43.10): las fechas de una orden anterior, los atrasos con segunda persona, el relleno de las
 * órdenes que ya existían y lo que queda en la auditoría.
 */
import { createHash } from 'node:crypto';
import { describe, expect, it } from 'vitest';
import { comoPropietario } from './soporte/consultas-de-propietario.js';
import { usarEntornoApi } from './soporte/entorno-api.js';
import {
  alimentosDe,
  codigosDe as codigos,
  crearEmbargoEn as crear,
  dejarComoRellenada,
  empresasDeOficio,
  filaDeLaOrden,
} from './planilla-embargos-oficio.soporte.js';

const entorno = usarEntornoApi();
const nuevaEmpresa = empresasDeOficio(entorno, 'Ordenes');

describe('las fechas de una orden anterior', () => {
  it('anular A, registrar B con fecha anterior y volver a registrar A: B pide la segunda persona', async () => {
    const propia = await nuevaEmpresa();
    const primera = await propia.registrar({ fechaDeNotificacion: '2026-02-20' });
    await propia.pedir(primera.id, 'anular');
    const segunda = await crear(propia, { fechaDeNotificacion: '2026-02-10', expediente: '9' });

    expect(codigos(segunda.cuerpo)).toContain('queda_por_autorizar');
    expect((await propia.pendientes(segunda.cuerpo.id)).map((s) => s.tipo)).toContain('alta_anterior');
  });

  it('corregir los atrasos habiendo otra orden deja los de antes hasta que otra persona autoriza', async () => {
    const propia = await nuevaEmpresa();
    const otra = await propia.registrar(alimentosDe({ expediente: '8' }));
    const { id } = await propia.registrar(alimentosDe());
    expect(otra.id).toBeDefined();

    await propia.corregir(id, alimentosDe({ alimentosAtrasadosDesde: '2026-01-01', montoDeAtrasos: '500' }));
    const antes = await propia.ficha(id);
    const pendiente = (await propia.pendientes(id)).find((s) => s.tipo === 'corregir_alimentos_atrasados');
    const resuelta = await propia.autorizar(pendiente!.id);
    const despues = await propia.ficha(id);

    expect(antes.orden).toMatchObject({ traeAtrasos: 'no_los_ordena', montoDeAtrasos: null });
    expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
    expect(despues).toMatchObject({ alimentosAtrasadosDesde: '2026-01-01' });
    expect(despues.orden).toMatchObject({ traeAtrasos: 'si', montoDeAtrasos: '500.00', porCompletar: false });
  });
});

describe('las órdenes que ya existían', () => {
  it('se rellenan sin inventar datos, con la referencia que Contabilidad ya vio, y se completan al corregirlas', async () => {
    const propia = await nuevaEmpresa();
    const { id } = await propia.registrar();

    await dejarComoRellenada(id);
    const rellenada = await filaDeLaOrden(id);
    const huella = createHash('sha256').update(`embargo:${id}`).digest('hex').slice(0, 8).toUpperCase();

    expect(rellenada).toMatchObject({
      referencia: `EMB-${huella}`,
      por_completar: true,
      oficio_fecha: null,
      entrega_ordenada: null,
    });
    expect(rellenada.receptor_fijado_por).toBe(rellenada.creado_por);
    await propia.corregir(id, {});
    expect(await filaDeLaOrden(id)).toMatchObject({ por_completar: false, referencia: `EMB-${huella}` });
  });

  it('completarla con atrasos habiendo otra orden deja una solicitud que sí se puede autorizar', async () => {
    const propia = await nuevaEmpresa();
    await propia.registrar(alimentosDe({ expediente: '8' }));
    const { id } = await propia.registrar(alimentosDe());
    await dejarComoRellenada(id);

    await propia.corregir(id, alimentosDe({ alimentosAtrasadosDesde: '2026-01-01', montoDeAtrasos: '500' }));
    const antes = await propia.ficha(id);
    const pendiente = (await propia.pendientes(id)).find((s) => s.tipo === 'corregir_alimentos_atrasados');
    const resuelta = await propia.autorizar(pendiente!.id);
    const despues = await propia.ficha(id);

    // Lo que dice de los atrasos espera a otra persona: hasta entonces sigue por completar, sin inventar nada.
    expect(antes.orden).toMatchObject({ traeAtrasos: null, montoDeAtrasos: null, porCompletar: true });
    expect(resuelta.estado, JSON.stringify(resuelta.cuerpo)).toBe(200);
    expect(despues).toMatchObject({ alimentosAtrasadosDesde: '2026-01-01' });
    expect(despues.orden).toMatchObject({ traeAtrasos: 'si', montoDeAtrasos: '500.00' });
  });
});

describe('la auditoría', () => {
  it('guarda la orden con la cuenta de entrega enmascarada', async () => {
    const propia = await nuevaEmpresa();
    const { id } = await propia.registrar({
      entregaOrdenada: 'a_una_cuenta',
      receptorOrdenado: 'Juana López',
      cuentaDeEntrega: '1234567890',
    });

    const [entrada] = await comoPropietario<{ cuenta: string }>(
      `select anterior -> 'orden' ->> 'cuentaDeEntrega' as cuenta from core.auditoria
        where recurso = 'planilla.descuentos' and registro_id = $1`,
      [id],
    );

    expect(entrada!.cuenta).toBe('••••7890');
  });
});
