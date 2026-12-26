import { createPinia, setActivePinia } from 'pinia';
import { beforeEach, describe, expect, it } from 'vitest';
import type { Recibo } from '../../servicios/planillas.api';
import type { LineaDeRecibo } from '../../servicios/planillas.tipos';
import { esAvisoDeEmbargo } from './avisos-de-embargos';
import { agruparAvisos, gravedadDeAviso, recibosPorRevisar, textoDeAvisoDeRecibo } from './avisos-de-recibo';

const recibo = (id: string, nombre: string, codigos: string[]): Recibo =>
  ({
    id,
    nombreDelTrabajador: nombre,
    lineas: [],
    avisos: codigos.map((codigo) => ({ codigo, detalle: null })),
  }) as unknown as Recibo;

describe('avisos de los descuentos del finiquito', () => {
  it('cada código nuevo tiene texto propio y pide revisar', () => {
    for (const codigo of [
      'embargo_activo_en_terminacion',
      'saldo_de_deuda_sin_cubrir',
      'limite_de_voluntarios_sobre_el_tope',
      'indemnizacion_no_embargable',
    ]) {
      expect(textoDeAvisoDeRecibo(codigo)).not.toBe(codigo.replaceAll('_', ' '));
      expect(gravedadDeAviso(codigo)).toBe('revisar');
    }
  });

  it('lo ajustado a mano no presenta como ley el orden que usa la planilla', () => {
    const texto = textoDeAvisoDeRecibo('embargo_fijado_desplaza_prelacion');
    expect(texto).not.toMatch(/\bley\b/);
    expect(texto).toContain('otro de la misma clase');
    expect(texto).toContain('la que se registró primero');
    expect(texto).toContain('consulte al juzgado');
  });

  it('dos embargos de una misma persona la nombran una sola vez', () => {
    const grupos = agruparAvisos([
      recibo('1', 'Ana', ['embargo_activo_en_terminacion', 'embargo_activo_en_terminacion']),
    ]);
    expect(grupos[0]?.personas).toHaveLength(1);
  });
});

describe('agruparAvisos', () => {
  const recibos = [
    recibo('1', 'Ana', ['inscripcion_en_tramite', 'salario_bajo_el_minimo']),
    recibo('2', 'Beto', ['salario_bajo_el_minimo']),
    recibo('3', 'Carla', []),
  ];

  it('junta por código a las personas alcanzadas', () => {
    const grupos = agruparAvisos(recibos);
    const bajo = grupos.find((g) => g.codigo === 'salario_bajo_el_minimo');
    expect(bajo?.personas.map((p) => p.nombre)).toEqual(['Ana', 'Beto']);
  });

  it('pone primero lo que hay que revisar y después lo informativo', () => {
    expect(agruparAvisos(recibos).map((g) => g.codigo)).toEqual(['salario_bajo_el_minimo', 'inscripcion_en_tramite']);
  });

  it('sin avisos no hay grupos', () => {
    expect(agruparAvisos([recibo('3', 'Carla', [])])).toEqual([]);
  });
});

describe('textos', () => {
  it('un código desconocido se muestra legible y cuenta como por revisar', () => {
    expect(textoDeAvisoDeRecibo('algo_nuevo')).toBe('algo nuevo');
    const otros = [recibo('1', 'Ana', ['algo_nuevo']), recibo('2', 'Beto', ['inscripcion_en_tramite'])];
    expect(recibosPorRevisar(otros)).toBe(1);
  });

  it('la suspensión sin cobertura del IGSS dice que se paga, no que se descuenta', () => {
    const texto = textoDeAvisoDeRecibo('suspension_sin_cobertura_igss');
    expect(texto).toContain('debe pagar');
    expect(texto).not.toContain('descuenta');
  });

  it('los avisos de mínimo y de DPI no mandan escribir el motivo si la empresa no lo exige', () => {
    for (const codigo of ['salario_bajo_el_minimo', 'dias_sin_dpi_excedidos']) {
      expect(textoDeAvisoDeRecibo(codigo)).toContain('solo si la empresa lo exige');
    }
  });
});

describe('avisos del IGSS', () => {
  it('quien va sin afiliar pide revisar', () => {
    expect(gravedadDeAviso('sin_igss')).toBe('revisar');
  });
});

describe('avisos de embargos', () => {
  it('el mínimo desconocido y el embargo fijado sobre el tope salen destacados y antes de lo demás', () => {
    const recibos = [
      recibo('1', 'Ana', ['salario_bajo_el_minimo', 'embargo_sin_minimo_conocido']),
      recibo('2', 'Beto', ['embargo_fijado_excede_limite', 'sin_igss']),
    ];
    expect(agruparAvisos(recibos).map((g) => g.codigo)).toEqual([
      'embargo_sin_minimo_conocido',
      'embargo_fijado_excede_limite',
      'salario_bajo_el_minimo',
      'sin_igss',
    ]);
    expect(gravedadDeAviso('embargo_sin_minimo_conocido')).toBe('destacado');
  });

  it('un aviso destacado cuenta como por revisar y dice qué hacer', () => {
    expect(recibosPorRevisar([recibo('1', 'Ana', ['embargo_sin_minimo_conocido'])])).toBe(1);
    expect(textoDeAvisoDeRecibo('embargo_sin_minimo_conocido')).toContain('Complete la localidad');
  });

  it('reconoce los códigos de embargos y no los demás', () => {
    expect(esAvisoDeEmbargo('embargo_sin_margen')).toBe(true);
    expect(esAvisoDeEmbargo('sin_igss')).toBe(false);
  });
});

describe('avisos de la liquidación', () => {
  it('los tres avisos de §26.6 tienen su texto y piden revisar', () => {
    const codigos = [
      'prestacion_mensualizada_riesgo_salarial',
      'prestacion_por_condicion_por_revisar',
      'posible_contrato_indefinido',
    ];
    for (const codigo of codigos) {
      expect(textoDeAvisoDeRecibo(codigo)).not.toBe(codigo.replaceAll('_', ' '));
      expect(gravedadDeAviso(codigo)).toBe('revisar');
    }
  });

  it('el aviso de que hay prestaciones fuera del documento solo informa', () => {
    expect(gravedadDeAviso('prestaciones_fuera_de_este_documento')).toBe('informativo');
  });
});

describe('cuota laboral a cargo de la empresa', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const codigo = 'cuota_laboral_a_cargo_de_la_empresa';

  it('dice el monto que manda el servidor y, sin él, el texto general', () => {
    expect(textoDeAvisoDeRecibo(codigo, { monto: '12.50' })).toMatch(
      /^La empresa paga la diferencia de la cuota: Q\s12\.50$/,
    );
    expect(textoDeAvisoDeRecibo(codigo, {})).toContain('no se le cobra después');
    expect(textoDeAvisoDeRecibo(codigo, {})).not.toContain('Acuerdo');
  });

  it('pide revisar en el resumen de la planilla', () => {
    const con = recibo('9', 'Dora', [codigo]);
    expect(agruparAvisos([con]).map((g) => g.codigo)).toEqual([codigo]);
    expect(recibosPorRevisar([con])).toBe(1);
  });
});

describe('aviso del saldo que el finiquito no descontó', () => {
  const texto = (clase?: string, causa?: string) => textoDeAvisoDeRecibo('saldo_de_deuda_sin_cubrir', { clase, causa });

  it('dice la clase del saldo y por qué quedó', () => {
    expect(texto('deuda_con_el_patrono', 'limite_legal')).toContain('una deuda con el patrono');
    expect(texto('deuda_con_el_patrono', 'limite_legal')).toContain('la ley limita');
    expect(texto('anticipo', 'sin_disponible')).toContain('No había más disponible');
    expect(texto('anticipo', 'conservado_por_la_empresa')).toContain('en una relación posterior');
  });

  it('dice cuándo no se tocó el aguinaldo ni el Bono 14 y cuándo no se sabe el monto', () => {
    expect(texto('anticipo', 'sin_autorizacion_aguinaldo_bono14')).toContain(
      'No se descontó del aguinaldo ni del Bono 14.',
    );
    expect(texto('prestamo_de_tercero', 'monto_desconocido')).toContain('sin monto total');
  });

  it('en un préstamo de tercero aclara que no es una obligación con el patrono', () => {
    expect(texto('prestamo_de_tercero', 'limite_legal')).toContain('con ese tercero, no con el patrono');
  });

  it('sin clase (un recibo viejo) usa el texto general', () => {
    expect(texto()).toBe(textoDeAvisoDeRecibo('saldo_de_deuda_sin_cubrir'));
  });

  it('el aviso de que no se pudo comparar el salario con el mínimo sigue destacado', () => {
    expect(textoDeAvisoDeRecibo('embargo_sin_minimo_conocido')).toContain('por hora o a destajo');
    expect(gravedadDeAviso('embargo_sin_minimo_conocido')).toBe('destacado');
  });

  it('el piso con jornada supuesta y el ajuste reducido al límite legal tienen su texto', () => {
    expect(textoDeAvisoDeRecibo('jornada_supuesta_en_el_piso')).toContain('8 horas');
    expect(textoDeAvisoDeRecibo('ajuste_reducido_al_limite_legal')).toContain('se redujo al límite');
    expect(gravedadDeAviso('ajuste_reducido_al_limite_legal')).toBe('revisar');
  });
});

describe('avisos del saldo de una línea ajustada a mano (PL-8f)', () => {
  beforeEach(() => setActivePinia(createPinia()));

  const linea = (cambios: Partial<LineaDeRecibo> = {}): LineaDeRecibo =>
    ({
      id: 'l1',
      descuentoProgramadoId: 'a1',
      monto: '1000.00',
      montoAjustado: '5000.00',
      pendienteNoDescontado: '7000.00',
      ...cambios,
    }) as LineaDeRecibo;
  const texto = (codigo: string, aviso: { clase: string; causa: string }, lineas: LineaDeRecibo[]) =>
    textoDeAvisoDeRecibo(codigo, { ...aviso, detalle: 'a1' }, lineas).replace(/\s/g, ' ');

  it('un anticipo reducido dice lo ajustado, lo aplicado, lo que la ley permite y el saldo vigente', () => {
    const dicho = texto('ajuste_reducido_al_limite_legal', { clase: 'anticipo', causa: 'sin_disponible' }, [linea()]);

    expect(dicho).toContain('El anticipo de salario ajustado a Q 5,000.00 se redujo a Q 1,000.00');
    expect(dicho).toContain('nunca la indemnización');
    expect(dicho).toContain('El saldo de Q 7,000.00 sigue vigente como cuenta por cobrar al trabajador');
    expect(dicho).toContain('no se condona');
  });

  it('un préstamo de tercero reducido deja el saldo con el tercero, no con el patrono', () => {
    const dicho = texto('ajuste_reducido_al_limite_legal', { clase: 'prestamo_de_tercero', causa: 'limite_legal' }, [
      linea(),
    ]);

    expect(dicho).toContain('por el límite legal de los descuentos');
    expect(dicho).toContain(
      'El saldo de Q 7,000.00 queda con el tercero; es una obligación con ese tercero, no con el patrono.',
    );
  });

  it('con «conservar» el saldo se conserva para una relación posterior', () => {
    const dicho = texto('ajuste_reducido_al_limite_legal', { clase: 'anticipo', causa: 'conservado_por_la_empresa' }, [
      linea(),
    ]);

    expect(dicho).toContain('se conserva para descontarse, en su caso, en una relación posterior');
  });

  it('lo ajustado por la empresa, aunque cupo entero, avisa del saldo vigente sin condonarlo', () => {
    const dicho = texto('saldo_de_deuda_sin_cubrir', { clase: 'anticipo', causa: 'ajustado_por_la_empresa' }, [
      linea({ monto: '600.00', montoAjustado: '600.00', pendienteNoDescontado: '7400.00' }),
    ]);

    expect(dicho).toBe(
      'Se descontaron Q 600.00 del anticipo de salario por decisión de la empresa; el saldo de Q 7,400.00 sigue vigente y no se condona.',
    );
  });

  it('sin la línea (sin permiso de montos) usa el texto general, que ya nombra al anticipo', () => {
    const general = textoDeAvisoDeRecibo('ajuste_reducido_al_limite_legal');

    expect(texto('ajuste_reducido_al_limite_legal', { clase: 'anticipo', causa: 'sin_disponible' }, [])).toBe(general);
    expect(general).toContain('Un anticipo');
    expect(general).toContain('no se condona');
  });
});

describe('el aviso neutro del embargo', () => {
  it('pide revisarlo sin decir de qué clase es y se destaca', () => {
    const texto = textoDeAvisoDeRecibo('embargo_por_revisar');
    expect(esAvisoDeEmbargo('embargo_por_revisar')).toBe(true);

    expect(texto).toContain('Hay un embargo judicial por revisar');
    expect(texto).not.toMatch(/alimentos|común/);
    expect(gravedadDeAviso('embargo_por_revisar')).toBe('destacado');
  });
});

describe('avisos de la cuota del mes en el finiquito', () => {
  it('dice el faltante con su cifra a quien ve embargos y montos', () => {
    const texto = textoDeAvisoDeRecibo('cuota_del_mes_con_faltante', { detalle: 'd1', monto: '400.00' });
    expect(texto).toContain('400.00');
    expect(texto).toContain('planilla ordinaria');
  });

  it('sin ver embargos dice solo que falta una parte', () => {
    expect(textoDeAvisoDeRecibo('cuota_del_mes_con_faltante', { detalle: null })).toBe(
      'Falta una parte de la cuota de este mes.',
    );
  });

  it('los dos son avisos informativos de embargos', () => {
    for (const codigo of ['cuota_del_mes_ya_cubierta', 'cuota_del_mes_con_faltante']) {
      expect(esAvisoDeEmbargo(codigo)).toBe(true);
      expect(gravedadDeAviso(codigo)).toBe('informativo');
    }
  });
});

describe('el aviso de la cuota del IGSS recortada', () => {
  it('dice la cifra solo cuando el servidor la manda', () => {
    const aviso = { detalle: null };
    expect(textoDeAvisoDeRecibo('cuota_del_igss_recortada', { ...aviso, monto: '48.30' })).toContain('48.30');
    expect(textoDeAvisoDeRecibo('cuota_del_igss_recortada', aviso)).toBe(
      'La cuota del IGSS bajó porque cambió el salario',
    );
  });
});
